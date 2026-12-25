// routes/story.ts
import { Router, Response } from "express";
import db from "../utils/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { authenticate, AuthRequest } from "../middleware/auth";
import multer from "multer";
import path from "path";
import fs from "fs";   // ✅ for directory creation

const router = Router();
const pool = db.promise();

const ensureStoryColumns = async () => {
  try {
    const [visibilityColumns] = await pool.query<RowDataPacket[]>(
      "SHOW COLUMNS FROM stories LIKE 'visibility'"
    );
    if (visibilityColumns.length === 0) {
      await pool.query(
        "ALTER TABLE stories ADD COLUMN visibility ENUM('public','contacts') NOT NULL DEFAULT 'public'"
      );
    }

    const [targetColumns] = await pool.query<RowDataPacket[]>(
      "SHOW COLUMNS FROM stories LIKE 'target_user_ids'"
    );
    if (targetColumns.length === 0) {
      await pool.query(
        "ALTER TABLE stories ADD COLUMN target_user_ids TEXT NULL DEFAULT NULL"
      );
    }

    const [mediaColumns] = await pool.query<RowDataPacket[]>(
      "SHOW COLUMNS FROM stories LIKE 'media_url'"
    );
    if (mediaColumns.length === 0) {
      await pool.query(
        "ALTER TABLE stories ADD COLUMN media_url TEXT NULL DEFAULT NULL"
      );
    }
  } catch (err) {
    console.error("Story column ensure error:", err);
  }
};

const ensureStoryRelationships = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS story_targets (
        story_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (story_id, user_id),
        INDEX idx_story_targets_user (user_id),
        CONSTRAINT fk_story_targets_story FOREIGN KEY (story_id)
          REFERENCES stories (id) ON DELETE CASCADE,
        CONSTRAINT fk_story_targets_user FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [legacyStories] = await pool.query<RowDataPacket[]>(
      `SELECT id, target_user_ids
       FROM stories
       WHERE visibility = 'contacts'
         AND (target_user_ids IS NOT NULL AND TRIM(target_user_ids) <> '')
         AND NOT EXISTS (
           SELECT 1 FROM story_targets st WHERE st.story_id = stories.id
         )`
    );

    for (const story of legacyStories) {
      const ids = String(story.target_user_ids)
        .split(",")
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isFinite(value) && value > 0);

      if (ids.length === 0) continue;

      const values = ids.map((userId) => [story.id, userId]);
      await pool.query(
        `INSERT IGNORE INTO story_targets (story_id, user_id) VALUES ?`,
        [values]
      );
    }
  } catch (err) {
    console.error("Story relationship ensure error:", err);
  }
};

const ensureStorySchema = async () => {
  await ensureStoryColumns();
  await ensureStoryRelationships();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS story_likes (
      story_id BIGINT NOT NULL,
      user_id BIGINT NOT NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (story_id, user_id),
      INDEX idx_story_likes_user (user_id),
      CONSTRAINT fk_story_likes_story FOREIGN KEY (story_id)
        REFERENCES stories (id) ON DELETE CASCADE,
      CONSTRAINT fk_story_likes_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS story_comments (
      id BIGINT NOT NULL AUTO_INCREMENT,
      story_id BIGINT NOT NULL,
      user_id BIGINT NOT NULL,
      comment TEXT NOT NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      INDEX idx_story_comments_story (story_id),
      INDEX idx_story_comments_user (user_id),
      CONSTRAINT fk_story_comments_story FOREIGN KEY (story_id)
        REFERENCES stories (id) ON DELETE CASCADE,
      CONSTRAINT fk_story_comments_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS story_shares (
      story_id BIGINT NOT NULL,
      user_id BIGINT NOT NULL,
      shared_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (story_id, user_id),
      INDEX idx_story_shares_user (user_id),
      CONSTRAINT fk_story_shares_story FOREIGN KEY (story_id)
        REFERENCES stories (id) ON DELETE CASCADE,
      CONSTRAINT fk_story_shares_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
};

void ensureStorySchema();

// ✅ Ensure the upload directory exists
const uploadDir = "public/uploads/stories";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer setup with auto‑created destination
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);   // uploadDir already defined earlier
  },
  filename: (req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase();
    const uniqueName = Date.now() + safeExt;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    const isImage = /\.(jpe?g|png|gif|webp)$/i.test(file.originalname) || mime.startsWith("image/");
    const isVideo = /\.(mp4|mov|avi|m4v|webm)$/i.test(file.originalname) || mime.startsWith("video/");

    if (isImage || isVideo) {
      cb(null, true);
    } else {
      cb(new Error("Only image and video files are allowed"));
    }
  },
});

router.use(authenticate);

// ──────────────────────────────────────────────
// 1. Create a story
// ──────────────────────────────────────────────
router.post(
  "/",
  upload.single("media"),
  async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;
    const { type = "text", content, backgroundColor, visibility = "public", targetUserIds } = req.body;

    if (!content && !req.file) {
      return res.status(400).json({ msg: "Story must have content or media" });
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const normalizedVisibility = visibility === "contacts" ? "contacts" : "public";
    const parsedTargetUserIds = typeof targetUserIds === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(targetUserIds);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return targetUserIds.split(",").map((id) => id.trim()).filter(Boolean);
          }
        })()
      : Array.isArray(targetUserIds)
        ? targetUserIds
        : [];
    const normalizedTargetIds = parsedTargetUserIds.length > 0
      ? parsedTargetUserIds.join(",")
      : null;

    try {
      await ensureStorySchema();

      let mediaUrl = null;
      let caption = content?.trim() || "";
      const resolvedType = req.file
        ? (/\.(mp4|mov|avi|m4v|webm)$/i.test(req.file.originalname) ? "video" : "image")
        : type;
      if (req.file) {
        mediaUrl = "/uploads/stories/" + req.file.filename;
      }

      const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO stories (user_id, type, content, background_color, expires_at, visibility, target_user_ids, media_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, resolvedType, caption, backgroundColor || null, expiresAt, normalizedVisibility, normalizedTargetIds, mediaUrl]
      );

      const storyId = result.insertId;
      await pool.query(`DELETE FROM story_targets WHERE story_id = ?`, [storyId]);

      if (normalizedVisibility === "contacts") {
        const targetIds = parsedTargetUserIds
          .map((value: string | number) => Number(value))
          .filter((value: number) => Number.isFinite(value) && value > 0);

        if (targetIds.length > 0) {
          const values = targetIds.map((targetUserId: number) => [storyId, targetUserId]);
          await pool.query(
            `INSERT INTO story_targets (story_id, user_id) VALUES ?`,
            [values]
          );
        }
      }

      return res.status(201).json({
        storyId: result.insertId,
        msg: "Story created",
      });
    } catch (err: any) {
      console.error("Create story error:", err);
      return res.status(500).json({ msg: "Server error" });
    }
  }
);

// ──────────────────────────────────────────────
// 2. Get story feed
// ──────────────────────────────────────────────
router.get("/feed", async (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const offset = (page - 1) * limit;

  try {
      await ensureStorySchema();

      const [stories] = await pool.query<RowDataPacket[]>(
        `SELECT s.id, s.user_id, s.type, s.content, s.background_color, s.visibility, s.target_user_ids, s.media_url,
                s.created_at, s.expires_at,
                u.first_name, u.profile_image_url, u.avatar_emoji, u.initials
         FROM stories s
         JOIN users u ON s.user_id = u.id
         WHERE s.expires_at > NOW()
           AND (
             s.user_id = ?
             OR s.visibility = 'public'
             OR EXISTS (SELECT 1 FROM story_targets st WHERE st.story_id = s.id AND st.user_id = ?)
             OR (s.visibility = 'contacts' AND s.target_user_ids IS NOT NULL AND TRIM(s.target_user_ids) <> '' AND FIND_IN_SET(?, s.target_user_ids))
           )
         ORDER BY s.created_at DESC
         LIMIT ? OFFSET ?`,
        [req.userId, req.userId, req.userId, limit, offset]
      );

      const storyIds: number[] = stories.map((s: any) => s.id);
      let likes: any[] = [];
      let comments: any[] = [];
      let userLikes: number[] = [];
      let storyTargets: Record<number, number[]> = {};
      let shares: any[] = [];
      let userShares: number[] = [];
    if (storyIds.length > 0) {
      const [targetRows] = await pool.query<RowDataPacket[]>(
        `SELECT story_id, user_id FROM story_targets WHERE story_id IN (?)`,
        [storyIds]
      );
      storyTargets = targetRows.reduce((acc: Record<number, number[]>, row: any) => {
        if (!acc[row.story_id]) acc[row.story_id] = [];
        acc[row.story_id].push(Number(row.user_id));
        return acc;
      }, {});

      // Like counts
      const [likesData] = await pool.query<RowDataPacket[]>(
        `SELECT story_id, COUNT(*) AS like_count
         FROM story_likes
         WHERE story_id IN (?)
         GROUP BY story_id`,
        [storyIds]
      );
      likes = likesData;

      // Current user's likes
      const [userLikesData] = await pool.query<RowDataPacket[]>(
        `SELECT story_id FROM story_likes
         WHERE story_id IN (?) AND user_id = ?`,
        [storyIds, req.userId]
      );
      userLikes = userLikesData.map((l: any) => l.story_id);

      // Comment counts
      const [commentData] = await pool.query<RowDataPacket[]>(
        `SELECT story_id, COUNT(*) AS comment_count
         FROM story_comments
         WHERE story_id IN (?)
         GROUP BY story_id`,
        [storyIds]
      );
      comments = commentData;

      const [shareData] = await pool.query<RowDataPacket[]>(
        `SELECT story_id, COUNT(*) AS share_count
         FROM story_shares
         WHERE story_id IN (?)
         GROUP BY story_id`,
        [storyIds]
      );
      shares = shareData;

      const [userShareData] = await pool.query<RowDataPacket[]>(
        `SELECT story_id FROM story_shares
         WHERE story_id IN (?) AND user_id = ?`,
        [storyIds, req.userId]
      );
      userShares = userShareData.map((share: any) => share.story_id);
    }

    const feed = stories.map((story: any) => {
      const likeInfo = likes.find((l: any) => l.story_id === story.id);
      const commentInfo = comments.find((c: any) => c.story_id === story.id);
      const shareInfo = shares.find((s: any) => s.story_id === story.id);
      return {
        id: story.id,
        user: {
          id: story.user_id,
          firstName: story.first_name,
          lastName: story.last_name,
          profileImage: story.profile_image_url,
          avatarEmoji: story.avatar_emoji,
          initials: story.initials,
        },
        type: story.type,
        content: story.content,
        mediaUrl: story.media_url,
        backgroundColor: story.background_color,
        visibility: story.visibility,
        targetUserIds: storyTargets[story.id] || [],
        createdAt: story.created_at,
        expiresAt: story.expires_at,
        likeCount: likeInfo?.like_count || 0,
        commentCount: commentInfo?.comment_count || 0,
        shareCount: shareInfo?.share_count || 0,
        isLiked: userLikes.includes(story.id),
        isShared: userShares.includes(story.id),
      };
    });

    return res.status(200).json({ stories: feed, page, limit });
  } catch (err: any) {
    console.error("Get feed error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 3. Like / Unlike a story
// ──────────────────────────────────────────────
router.post("/:storyId/like", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const storyId = parseInt(req.params.storyId as string);

  try {
    const [story] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM stories WHERE id = ? AND expires_at > NOW()`,
      [storyId]
    );
    if (story.length === 0)
      return res.status(404).json({ msg: "Story not found or expired" });

    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM story_likes WHERE story_id = ? AND user_id = ?`,
      [storyId, userId]
    );

    if (existing.length > 0) {
      await pool.query(
        `DELETE FROM story_likes WHERE story_id = ? AND user_id = ?`,
        [storyId, userId]
      );
      return res.status(200).json({ msg: "Story unliked", isLiked: false });
    } else {
      await pool.query(
        `INSERT INTO story_likes (story_id, user_id) VALUES (?, ?)`,
        [storyId, userId]
      );
      return res.status(201).json({ msg: "Story liked", isLiked: true });
    }
  } catch (err: any) {
    console.error("Like error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 4. Add a comment to a story
// ──────────────────────────────────────────────
router.post(
  "/:storyId/comment",
  async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;
    const storyId = parseInt(req.params.storyId as string);
    const { comment } = req.body;

    if (!comment || comment.trim().length === 0) {
      return res.status(400).json({ msg: "Comment cannot be empty" });
    }

    try {
      const [story] = await pool.query<RowDataPacket[]>(
        `SELECT id FROM stories WHERE id = ? AND expires_at > NOW()`,
        [storyId]
      );
      if (story.length === 0)
        return res.status(404).json({ msg: "Story not found or expired" });

      await pool.query(
        `INSERT INTO story_comments (story_id, user_id, comment) VALUES (?, ?, ?)`,
        [storyId, userId, comment.trim()]
      );
      return res.status(201).json({ msg: "Comment added" });
    } catch (err: any) {
      console.error("Comment error:", err);
      return res.status(500).json({ msg: "Server error" });
    }
  }
);

// ──────────────────────────────────────────────
// 5. Get comments for a story
// ──────────────────────────────────────────────
router.get("/:storyId/comments", async (req: AuthRequest, res: Response) => {
  const storyId = parseInt(req.params.storyId as string);
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;

  try {
    const [story] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM stories WHERE id = ? AND expires_at > NOW()`,
      [storyId]
    );
    if (story.length === 0)
      return res.status(404).json({ msg: "Story not found or expired" });

    const [comments] = await pool.query<RowDataPacket[]>(
      `SELECT sc.id, sc.user_id, sc.comment, sc.created_at,
              u.first_name, u.profile_image_url, u.avatar_emoji, u.initials
       FROM story_comments sc
       JOIN users u ON sc.user_id = u.id
       WHERE sc.story_id = ?
       ORDER BY sc.created_at ASC
       LIMIT ? OFFSET ?`,
      [storyId, limit, offset]
    );

    return res.status(200).json({ comments, page, limit });
  } catch (err: any) {
    console.error("Get comments error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 6. Delete a story
// ──────────────────────────────────────────────
router.delete("/:storyId", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const storyId = parseInt(req.params.storyId as string);

  try {
    const [storyRows] = await pool.query<RowDataPacket[]>(
      `SELECT id, media_url FROM stories WHERE id = ? AND user_id = ?`,
      [storyId, userId]
    );

    if (storyRows.length === 0) {
      return res.status(404).json({ msg: "Story not found" });
    }

    const story = storyRows[0];
    if (story.media_url) {
      const relativePath = String(story.media_url).replace(/^\/+/, "");
      const filePath = path.resolve(process.cwd(), "public", relativePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await pool.query(`DELETE FROM story_targets WHERE story_id = ?`, [storyId]);
    await pool.query(`DELETE FROM stories WHERE id = ? AND user_id = ?`, [storyId, userId]);
    await pool.query(`DELETE FROM story_likes WHERE story_id = ?`, [storyId]);
    await pool.query(`DELETE FROM story_comments WHERE story_id = ?`, [storyId]);
    await pool.query(`DELETE FROM story_shares WHERE story_id = ?`, [storyId]);

    return res.status(200).json({ msg: "Story deleted" });
  } catch (err: any) {
    console.error("Delete story error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 7. Share a story
// ──────────────────────────────────────────────
router.post("/:storyId/share", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const storyId = parseInt(req.params.storyId as string);

  try {
    const [story] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM stories WHERE id = ? AND expires_at > NOW()`,
      [storyId]
    );
    if (story.length === 0)
      return res.status(404).json({ msg: "Story not found or expired" });

    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM story_shares WHERE story_id = ? AND user_id = ?`,
      [storyId, userId]
    );

    if (existing.length > 0) {
      const [countRows] = await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS share_count FROM story_shares WHERE story_id = ?`,
        [storyId]
      );
      return res.status(200).json({ msg: "Story already shared", isShared: true, shareCount: Number(countRows[0].share_count || 0) });
    }

    await pool.query(
      `INSERT INTO story_shares (story_id, user_id) VALUES (?, ?)`,
      [storyId, userId]
    );

    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS share_count FROM story_shares WHERE story_id = ?`,
      [storyId]
    );

    return res.status(200).json({ msg: "Story shared", isShared: true, shareCount: Number(countRows[0].share_count || 0) });
  } catch (err: any) {
    console.error("Share error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 7. Get share count for a story
// ──────────────────────────────────────────────
router.get("/:storyId/shares", async (req: AuthRequest, res: Response) => {
  const storyId = parseInt(req.params.storyId as string);

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS share_count FROM story_shares WHERE story_id = ?`,
      [storyId]
    );
    const count = rows[0]?.share_count || 0;
    return res.status(200).json({ shareCount: count });
  } catch (err: any) {
    console.error("Get shares error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

export default router;