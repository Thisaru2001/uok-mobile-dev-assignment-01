// routes/presence.ts
import { Router, Response } from "express";
import db from "../utils/db";
import { RowDataPacket } from "mysql2";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();
const pool = db.promise();
const ONLINE_WINDOW_MS = 30_000;

const getEffectivePresenceStatus = (status: string | null | undefined, lastSeen: Date | string | null | undefined) => {
  if (status !== "online") return "offline";
  if (!lastSeen) return "offline";

  const lastSeenTime = new Date(lastSeen).getTime();
  if (Number.isNaN(lastSeenTime)) return "offline";

  return Date.now() - lastSeenTime <= ONLINE_WINDOW_MS ? "online" : "offline";
};

router.use(authenticate);

// ──────────────────────────────────────────────
// 1. Update own presence status
// ──────────────────────────────────────────────
router.put("/status", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { status } = req.body;

  const validStatuses = ["online", "offline", "away"];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ msg: "Status must be online, offline, or away" });
  }

  try {
    const lastSeenUpdate =
      status !== "online" ? ", last_seen = CURRENT_TIMESTAMP" : "";

    await pool.query(
      `INSERT INTO user_presence (user_id, status, last_seen)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status)${lastSeenUpdate}`,
      [userId, status]
    );

    return res.status(200).json({ msg: "Presence updated" });
  } catch (err: any) {
    console.error("Update presence error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 2. Get presence of a single user
// ──────────────────────────────────────────────
router.get("/:userId", async (req: AuthRequest, res: Response) => {
  const targetUserId = parseInt(req.params.userId as string);  // ✅ cast to string

  if (isNaN(targetUserId)) {
    return res.status(400).json({ msg: "Invalid user ID" });
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT status, last_seen FROM user_presence WHERE user_id = ?`,
      [targetUserId]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        userId: targetUserId,
        status: "offline",
        lastSeen: null,
      });
    }

    const row = rows[0] as RowDataPacket & { status?: string; last_seen?: Date | string | null };
    return res.status(200).json({
      userId: targetUserId,
      status: getEffectivePresenceStatus(row.status, row.last_seen),
      lastSeen: row.last_seen ?? null,
    });
  } catch (err: any) {
    console.error("Get presence error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 3. Get presence for multiple users
// ──────────────────────────────────────────────
router.get("/", async (req: AuthRequest, res: Response) => {
  const userIdsParam = req.query.userIds as string;

  if (!userIdsParam) {
    return res.status(400).json({ msg: "userIds parameter required (comma-separated)" });
  }

  const userIds = userIdsParam
    .split(",")
    .map((id) => parseInt(id.trim()))
    .filter((id) => !isNaN(id));

  if (userIds.length === 0) {
    return res.status(400).json({ msg: "No valid user IDs provided" });
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT user_id, status, last_seen
       FROM user_presence
       WHERE user_id IN (?)`,
      [userIds]
    );

    const presenceMap: Record<number, any> = {};
    userIds.forEach((id) => {
      presenceMap[id] = { userId: id, status: "offline", lastSeen: null };
    });

    rows.forEach((row: any) => {
      presenceMap[row.user_id] = {
        userId: row.user_id,
        status: getEffectivePresenceStatus(row.status, row.last_seen),
        lastSeen: row.last_seen,
      };
    });

    return res.status(200).json(Object.values(presenceMap));
  } catch (err: any) {
    console.error("Get multiple presence error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

export default router;