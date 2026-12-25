// routes/chat.ts
import { Router, Response } from "express";
import db from "../utils/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { authenticate, AuthRequest } from "../middleware/auth";
import { userSockets, sendJson } from "../utils/socket";
import { Expo } from "expo-server-sdk";   // ✅ added

import multer from "multer";
import path from "path";
import fs from "fs";

// Ensure upload directory exists
const uploadDir = "public/uploads";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const pool = db.promise();

const ensureChatColumns = async () => {
  try {
    const [columns] = await pool.query<RowDataPacket[]>(
      "SHOW COLUMNS FROM chats LIKE 'profile_image_url'"
    );
    if (columns.length === 0) {
      await pool.query(
        "ALTER TABLE chats ADD COLUMN profile_image_url VARCHAR(255) NULL DEFAULT NULL"
      );
    }
  } catch (err) {
    console.error("Chat column ensure error:", err);
  }
};

void ensureChatColumns();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase() || ".bin";
    const uniqueName = Date.now() + safeExt;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB
  fileFilter: (req, file, cb) => {
    // Accept images, videos, and audio
    const allowed = /jpeg|jpg|png|gif|webp|mp4|mov|avi|m4a|mp3|aac|ogg|wav|audio/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext || mime) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

const router = Router();
const expo = new Expo();   // ✅ create Expo SDK instance

const deleteMediaFileIfNeeded = async (message: any) => {
  if (!message?.message || !message.message_type) return;

  const mediaTypes = ["image", "video", "voice", "file"];
  if (!mediaTypes.includes(message.message_type)) return;

  const storedValue = String(message.message);
  if (!storedValue.startsWith("/uploads/") && !storedValue.startsWith("uploads/")) return;

  const fileName = path.basename(storedValue);
  const filePath = path.join(process.cwd(), "public", "uploads", fileName);

  try {
    await fs.promises.unlink(filePath);
  } catch (err: any) {
    if (err?.code !== "ENOENT") {
      console.warn("Unable to delete media file:", err?.message || err);
    }
  }
};

// All routes require authentication
router.use(authenticate);

// ──────────────────────────────────────────────
// 1. Get all chats for the logged-in user
// ──────────────────────────────────────────────
router.get("/", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  try {
    const [chats] = await pool.query<RowDataPacket[]>(
      `SELECT c.id, c.is_group, c.name, c.created_at, c.profile_image_url,
              cp.joined_at, cp.is_favorite
       FROM chats c
       INNER JOIN chat_participants cp ON c.id = cp.chat_id
       WHERE cp.user_id = ?
       ORDER BY c.created_at DESC`,
      [userId]
    );

    const chatList: any[] = [];

    const aiChatEntry = {
      chatId: `ai-${userId}`,
      isGroup: false,
      name: "Hello AI Bot",
      otherUser: null,
      lastMessage: null,
      joinedAt: null,
      isFavorite: false,
      profileImageUrl: null,
      isAiBot: true,
    };

    chatList.push(aiChatEntry);

    for (const chat of chats) {
      // ✅ Include status in the last message query
      const [lastMsg] = await pool.query<RowDataPacket[]>(
        `SELECT id, sender_id, message, message_type, sent_at, status
         FROM messages
         WHERE chat_id = ? AND deleted_at IS NULL
         ORDER BY sent_at DESC
         LIMIT 1`,
        [chat.id]
      );

      let otherUser = null;
      if (!chat.is_group) {
        const [users] = await pool.query<RowDataPacket[]>(
          `SELECT u.id, u.mobile, u.first_name, u.profile_image_url, u.avatar_emoji, u.initials
           FROM users u
           JOIN chat_participants cp ON u.id = cp.user_id
           WHERE cp.chat_id = ? AND u.id != ?`,
          [chat.id, userId]
        );
        otherUser = users[0] || null;
      }

      chatList.push({
        chatId: chat.id,
        isGroup: chat.is_group,
        name: chat.is_group ? chat.name : otherUser?.first_name,
        otherUser: otherUser || undefined,
        lastMessage: lastMsg[0] || null,   // now includes status
        joinedAt: chat.joined_at,
        isFavorite: chat.is_favorite === 1,
        profileImageUrl: chat.profile_image_url || null,
      });
    }

    return res.status(200).json(chatList);
  } catch (err: any) {
    console.error("Get chats error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 2. Create a new chat (1-on-1 or group)
// ──────────────────────────────────────────────
router.post("/", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { isGroup, name, participantIds, profileImageUrl } = req.body;

  if (!isGroup && (!participantIds || participantIds.length !== 1)) {
    return res.status(400).json({ msg: "1-on-1 chat requires exactly one participant" });
  }
  if (isGroup && (!name || !participantIds || participantIds.length < 1)) {
    return res.status(400).json({ msg: "Group chat requires a name and participants" });
  }

  // Check if 1‑on‑1 chat already exists
  if (!isGroup) {
    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT c.id FROM chats c
       JOIN chat_participants cp1 ON c.id = cp1.chat_id AND cp1.user_id = ?
       JOIN chat_participants cp2 ON c.id = cp2.chat_id AND cp2.user_id = ?
       WHERE c.is_group = 0`,
      [userId, participantIds[0]]
    );
    if (existing.length > 0) {
      return res.status(200).json({ chatId: existing[0].id, msg: 'Chat already exists' });
    }
  }

  const allParticipantIds: number[] = [userId, ...participantIds].filter(
    (id, index, self) => self.indexOf(id) === index
  );

  if (allParticipantIds.length < 2) {
    return res.status(400).json({ msg: "Not enough participants" });
  }

  const connection = await pool.getConnection();
  await connection.beginTransaction();

  try {
    await ensureChatColumns();

    const [chatResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO chats (is_group, name, created_by, profile_image_url) VALUES (?, ?, ?, ?)`,
      [isGroup ? 1 : 0, isGroup ? name : null, userId, isGroup ? profileImageUrl || null : null]
    );
    const chatId = chatResult.insertId;

    const values = allParticipantIds.map((pid) => [chatId, pid]);
    await connection.query(
      `INSERT INTO chat_participants (chat_id, user_id) VALUES ?`,
      [values]
    );

    await connection.commit();
    connection.release();

    return res.status(201).json({ chatId, msg: "Chat created" });
  } catch (err: any) {
    await connection.rollback();
    connection.release();
    console.error("Create chat error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 3. Mark all messages as read (must be before /:chatId/messages)
// ──────────────────────────────────────────────
router.put("/:chatId/read", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;

  try {
    // Verify membership
    const [participant] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );
    if (participant.length === 0) {
      return res.status(403).json({ msg: "Not a member" });
    }

    // Mark all messages from other users as 'read'
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE messages 
       SET status = 'read' 
       WHERE chat_id = ? AND sender_id != ? AND status IN ('sent', 'delivered')`,
      [chatId, userId]
    );

    // Notify original senders via WebSocket
    if (result.affectedRows > 0) {
      const [updatedMessages] = await pool.query<RowDataPacket[]>(
        `SELECT id, sender_id FROM messages 
         WHERE chat_id = ? AND sender_id != ? AND status = 'read'`,
        [chatId, userId]
      );
      
      for (const msg of updatedMessages) {
        const senderWs = userSockets.get(msg.sender_id);
        if (senderWs) {
          sendJson(senderWs, {
            type: "message:status",
            data: { messageId: msg.id, status: "read" }
          });
        }
      }
    }

    return res.status(200).json({ msg: "Messages marked as read" });
  } catch (err: any) {
    console.error("Mark read error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 4. Get messages for a chat (paginated) – now includes status
// ──────────────────────────────────────────────
router.get("/:chatId/messages", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;

  try {
    const [participant] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );
    if (participant.length === 0) {
      return res.status(403).json({ msg: "You are not a member of this chat" });
    }

    // ✅ Added m.status to the SELECT
    const [messages] = await pool.query<RowDataPacket[]>(
      `SELECT m.id, m.chat_id, m.sender_id, m.message, m.message_type,
              m.status, m.reply_to, m.sent_at, m.edited_at, m.deleted_at,
              u.first_name AS sender_name
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.chat_id = ? AND m.deleted_at IS NULL
       ORDER BY m.sent_at DESC
       LIMIT ? OFFSET ?`,
      [chatId, limit, offset]
    );

    const messageIds = messages.map((m) => m.id);
    let reactions: any[] = [];
    if (messageIds.length > 0) {
      const [reactionRows] = await pool.query<RowDataPacket[]>(
        `SELECT message_id, user_id, reaction
         FROM message_reactions
         WHERE message_id IN (?)`,
        [messageIds]
      );
      reactions = reactionRows;
    }

    const messagesWithReactions = messages.map((msg) => ({
      ...msg,
      reactions: reactions
        .filter((r) => r.message_id === msg.id)
        .map(({ user_id, reaction }) => ({ userId: user_id, reaction })),
    }));

    return res.status(200).json({ messages: messagesWithReactions, page, limit });
  } catch (err: any) {
    console.error("Get messages error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 5. Send a message (with delivery status broadcast + push notification)
// ──────────────────────────────────────────────
router.post("/:chatId/messages", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;
  const { message, messageType = "text", replyTo, encryptedMessage, encryptionType } = req.body;

  if (!message && messageType === "text") {
    return res.status(400).json({ msg: "Message content is required" });
  }

  try {
    const [participant] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );
    if (participant.length === 0) {
      return res.status(403).json({ msg: "Not a member" });
    }

    // Insert the message
const [result] = await pool.query<ResultSetHeader>(
  `INSERT INTO messages (chat_id, sender_id, message, message_type, reply_to)
   VALUES (?, ?, ?, ?, ?)`,
  [chatId, userId, message || null, messageType, replyTo || null]
);
    // Retrieve the complete message (with sender name and status)
    const [newMsg] = await pool.query<RowDataPacket[]>(
      `SELECT m.*, u.first_name AS sender_name
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.id = ?`,
      [result.insertId]
    );

    const savedMessage = newMsg[0];

    // ✅ Broadcast to all other participants who are online
    const [participants] = await pool.query<RowDataPacket[]>(
      `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
      [chatId, userId]
    );

    let someoneReceived = false;
    for (const { user_id } of participants) {
      const receiverWs = userSockets.get(user_id);
      if (receiverWs && receiverWs.readyState === 1) { // 1 = WebSocket.OPEN
        receiverWs.send(JSON.stringify({
          type: "chat:message",
          data: savedMessage,
        }));
        someoneReceived = true;
      }
    }

    // ✅ After broadcasting, mark as delivered if at least one recipient was online
    if (someoneReceived) {
      const [updateResult] = await pool.query<ResultSetHeader>(
        `UPDATE messages SET status = 'delivered' WHERE id = ? AND status = 'sent'`,
        [savedMessage.id]
      );
      if (updateResult.affectedRows > 0) {
        savedMessage.status = 'delivered';
        // Notify sender that the message was delivered
        const senderWs = userSockets.get(userId);
        if (senderWs) {
          sendJson(senderWs, {
            type: "message:status",
            data: { messageId: savedMessage.id, status: "delivered" }
          });
        }
      }
    }

    // ✅ PUSH NOTIFICATION – send to offline participants who have a push token
    try {
      const [offlineParticipants] = await pool.query<RowDataPacket[]>(
        `SELECT u.expo_push_token
         FROM chat_participants cp
         JOIN users u ON cp.user_id = u.id
         WHERE cp.chat_id = ? AND cp.user_id != ?
           AND u.expo_push_token IS NOT NULL
           AND u.id NOT IN (
             SELECT user_id
             FROM user_presence
             WHERE status = 'online'
               AND last_seen >= DATE_SUB(NOW(), INTERVAL 30 SECOND)
           )`,
        [chatId, userId]
      );

      const pushMessages = [];
      for (const { expo_push_token } of offlineParticipants) {
        if (!Expo.isExpoPushToken(expo_push_token)) {
          console.error(`Invalid Expo push token: ${expo_push_token}`);
          continue;
        }
        pushMessages.push({
          to: expo_push_token,
          sound: 'default',
          body: `${savedMessage.first_name}: ${message}`,
          data: { chatId },
          title: 'New message',
        });
      }

      if (pushMessages.length > 0) {
        const chunks = expo.chunkPushNotifications(pushMessages);
        for (const chunk of chunks) {
          try {
            await expo.sendPushNotificationsAsync(chunk);
          } catch (err) {
            console.error('Push notification error:', err);
          }
        }
      }
    } catch (err) {
      console.error('Push notification query error:', err);
    }

    // Also return the message to the sender
    return res.status(201).json({ message: savedMessage });
  } catch (err: any) {
    console.error("Send message error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 6. Edit a message (only sender can edit)
// ──────────────────────────────────────────────
router.put("/messages/:id", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const messageId = req.params.id;
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ msg: "New message text required" });
  }

  try {
    const [msg] = await pool.query<RowDataPacket[]>(
      `SELECT sender_id FROM messages WHERE id = ? AND deleted_at IS NULL`,
      [messageId]
    );
    if (msg.length === 0) return res.status(404).json({ msg: "Message not found" });
    if (msg[0].sender_id !== userId) return res.status(403).json({ msg: "Not authorized" });

    await pool.query(
      `UPDATE messages SET message = ?, edited_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [message, messageId]
    );

    return res.status(200).json({ msg: "Message edited" });
  } catch (err: any) {
    console.error("Edit message error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 7. Delete a message (soft delete, sender only)
// ──────────────────────────────────────────────
router.delete("/messages/:id", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const messageId = req.params.id;

  try {
    const [msg] = await pool.query<RowDataPacket[]>(
      `SELECT id, chat_id, sender_id, message, message_type FROM messages WHERE id = ? AND deleted_at IS NULL`,
      [messageId]
    );
    if (msg.length === 0) return res.status(404).json({ msg: "Message not found" });
    if (msg[0].sender_id !== userId) return res.status(403).json({ msg: "Not authorized" });

    await pool.query(
      `UPDATE messages SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [messageId]
    );

    await deleteMediaFileIfNeeded(msg[0]);

    const [participants] = await pool.query<RowDataPacket[]>(
      `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
      [msg[0].chat_id, userId]
    );

    for (const { user_id } of participants) {
      const receiverWs = userSockets.get(user_id);
      if (receiverWs && receiverWs.readyState === 1) {
        receiverWs.send(JSON.stringify({
          type: "message:deleted",
          data: { messageId: Number(messageId), chatId: Number(msg[0].chat_id) },
        }));
      }
    }

    return res.status(200).json({ msg: "Message deleted" });
  } catch (err: any) {
    console.error("Delete message error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

router.post("/messages/delete-bulk", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { messageIds } = req.body as { messageIds?: number[] };

  if (!Array.isArray(messageIds) || messageIds.length === 0) {
    return res.status(400).json({ msg: "At least one message id is required" });
  }

  try {
    const ids = messageIds.filter((id) => Number.isFinite(id));
    if (ids.length === 0) {
      return res.status(400).json({ msg: "Invalid message ids" });
    }

    const [messages] = await pool.query<RowDataPacket[]>(
      `SELECT id, chat_id, sender_id, message, message_type FROM messages WHERE id IN (?) AND sender_id = ? AND deleted_at IS NULL`,
      [ids, userId]
    );

    if (messages.length === 0) {
      return res.status(404).json({ msg: "No deletable messages found" });
    }

    const messageIdList = messages.map((msg) => msg.id);
    await pool.query(
      `UPDATE messages SET deleted_at = CURRENT_TIMESTAMP WHERE id IN (?)`,
      [messageIdList]
    );

    for (const message of messages) {
      await deleteMediaFileIfNeeded(message);
    }

    const chats = Array.from(new Set(messages.map((m) => Number(m.chat_id))));
    for (const chatId of chats) {
      const [participants] = await pool.query<RowDataPacket[]>(
        `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
        [chatId, userId]
      );

      for (const { user_id } of participants) {
        const receiverWs = userSockets.get(user_id);
        if (receiverWs && receiverWs.readyState === 1) {
          receiverWs.send(JSON.stringify({
            type: "message:deleted",
            data: { messageIds: messageIdList, chatId },
          }));
        }
      }
    }

    return res.status(200).json({ msg: "Messages deleted", deletedCount: messageIdList.length });
  } catch (err: any) {
    console.error("Bulk delete message error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 7.5. Delete a chat (removes participant from chat)
// ──────────────────────────────────────────────
router.delete("/:chatId", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;

  try {
    // Delete participant row
    const [result] = await pool.query<ResultSetHeader>(
      `DELETE FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ msg: "Chat not found or not a participant" });
    }

    // Check if any participants are left in the chat
    const [remaining] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants WHERE chat_id = ?`,
      [chatId]
    );

    // If no participants left, clean up the chat and messages
    if (remaining.length === 0) {
      await pool.query(`DELETE FROM messages WHERE chat_id = ?`, [chatId]);
      await pool.query(`DELETE FROM chats WHERE id = ?`, [chatId]);
    }

    return res.status(200).json({ msg: "Chat deleted/left successfully" });
  } catch (err: any) {
    console.error("Delete chat error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 8. Toggle reaction on a message (add/remove) with participant check
// ──────────────────────────────────────────────
router.post("/messages/:id/react", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const messageId = req.params.id;
  const { reaction } = req.body;

  if (!reaction || reaction.length > 10) {
    return res.status(400).json({ msg: "Reaction must be a short string" });
  }

  try {
    const [msg] = await pool.query<RowDataPacket[]>(
      `SELECT id, chat_id FROM messages WHERE id = ? AND deleted_at IS NULL`,
      [messageId]
    );
    if (msg.length === 0) return res.status(404).json({ msg: "Message not found" });

    // ✅ Participant check
    const [participant] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants
       WHERE chat_id = ? AND user_id = ?`,
      [msg[0].chat_id, userId]
    );
    if (participant.length === 0) {
      return res.status(403).json({ msg: "You are not a participant of this chat" });
    }

    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?`,
      [messageId, userId, reaction]
    );

    if (existing.length > 0) {
      await pool.query(
        `DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?`,
        [messageId, userId, reaction]
      );

      const [participants] = await pool.query<RowDataPacket[]>(
        `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
        [msg[0].chat_id, userId]
      );

      for (const { user_id } of participants) {
        const receiverWs = userSockets.get(user_id);
        if (receiverWs && receiverWs.readyState === 1) {
          receiverWs.send(JSON.stringify({
            type: "message:reaction",
            data: { messageId: Number(messageId), userId, reaction, removed: true, chatId: Number(msg[0].chat_id) },
          }));
        }
      }

      return res.status(200).json({ msg: "Reaction removed" });
    } else {
      await pool.query(
        `INSERT INTO message_reactions (message_id, user_id, reaction) VALUES (?, ?, ?)`,
        [messageId, userId, reaction]
      );

      const [participants] = await pool.query<RowDataPacket[]>(
        `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
        [msg[0].chat_id, userId]
      );

      for (const { user_id } of participants) {
        const receiverWs = userSockets.get(user_id);
        if (receiverWs && receiverWs.readyState === 1) {
          receiverWs.send(JSON.stringify({
            type: "message:reaction",
            data: { messageId: Number(messageId), userId, reaction, removed: false, chatId: Number(msg[0].chat_id) },
          }));
        }
      }

      return res.status(201).json({ msg: "Reaction added" });
    }
  } catch (err: any) {
    console.error("Reaction error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 9. Toggle favorite status of a chat
// ──────────────────────────────────────────────
router.post("/:chatId/favorite", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;

  try {
    // Verify membership and get current favorite status
    const [participants] = await pool.query<RowDataPacket[]>(
      `SELECT is_favorite FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );

    if (participants.length === 0) {
      return res.status(403).json({ msg: "You are not a participant of this chat" });
    }

    const newFavStatus = participants[0].is_favorite === 1 ? 0 : 1;

    await pool.query(
      `UPDATE chat_participants SET is_favorite = ? WHERE chat_id = ? AND user_id = ?`,
      [newFavStatus, chatId, userId]
    );

    return res.status(200).json({ isFavorite: newFavStatus === 1, msg: newFavStatus === 1 ? "Added to favorites" : "Removed from favorites" });
  } catch (err: any) {
    console.error("Toggle favorite error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 10. Group Management Routes
// ──────────────────────────────────────────────

// Get group info and members
router.get("/:chatId/group-info", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;

  try {
    await ensureChatColumns();

    // Verify it's a group and user is a member
    let chat: RowDataPacket[] = [];
    try {
      [chat] = await pool.query<RowDataPacket[]>(
        `SELECT c.id, c.name, c.created_by, c.is_group, c.profile_image_url
         FROM chats c
         JOIN chat_participants cp ON c.id = cp.chat_id
         WHERE c.id = ? AND cp.user_id = ?`,
        [chatId, userId]
      );
    } catch (err: any) {
      if (err?.code === "ER_BAD_FIELD_ERROR") {
        [chat] = await pool.query<RowDataPacket[]>(
          `SELECT c.id, c.name, c.created_by, c.is_group
           FROM chats c
           JOIN chat_participants cp ON c.id = cp.chat_id
           WHERE c.id = ? AND cp.user_id = ?`,
          [chatId, userId]
        );
      } else {
        throw err;
      }
    }

    if (chat.length === 0 || !chat[0].is_group) {
      return res.status(404).json({ msg: "Group not found or you are not a member" });
    }

    // Get members
    const [members] = await pool.query<RowDataPacket[]>(
      `SELECT u.id, u.first_name, u.mobile, u.profile_image_url, u.avatar_emoji, u.initials, cp.joined_at
       FROM users u
       JOIN chat_participants cp ON u.id = cp.user_id
       WHERE cp.chat_id = ?`,
      [chatId]
    );

    return res.status(200).json({
      groupInfo: {
        ...chat[0],
        profile_image_url: chat[0]?.profile_image_url ?? null,
      },
      members,
    });
  } catch (err: any) {
    console.error("Group info error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// Update group profile image
router.put("/:chatId/profile-image", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;
  const { profileImageUrl } = req.body;

  try {
    const [chat] = await pool.query<RowDataPacket[]>(
      `SELECT created_by FROM chats WHERE id = ? AND is_group = 1`,
      [chatId]
    );
    if (chat.length === 0) return res.status(404).json({ msg: "Group not found" });
    if (chat[0].created_by !== userId) {
      return res.status(403).json({ msg: "Only the group creator can change the group photo" });
    }

    await ensureChatColumns();
    await pool.query(`UPDATE chats SET profile_image_url = ? WHERE id = ? AND is_group = 1`, [profileImageUrl || null, chatId]);
    return res.status(200).json({ msg: "Group photo updated" });
  } catch (err: any) {
    console.error("Update group photo error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// Rename group
router.put("/:chatId/rename", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;
  const { name } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ msg: "Group name is required" });
  }

  try {
    // Only creator can rename (optional rule) or any member. Let's say any member for now
    const [participant] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );
    if (participant.length === 0) return res.status(403).json({ msg: "Not a member" });

    await pool.query(`UPDATE chats SET name = ? WHERE id = ? AND is_group = 1`, [name.trim(), chatId]);
    return res.status(200).json({ msg: "Group renamed successfully" });
  } catch (err: any) {
    console.error("Rename group error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// Add member(s)
router.post("/:chatId/members", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId } = req.params;
  const { participantIds } = req.body; // array of user IDs

  if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ msg: "Participant IDs are required" });
  }

  try {
    const [participant] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, userId]
    );
    if (participant.length === 0) return res.status(403).json({ msg: "Not a member" });

    // Ignore those already in the group
    const [existingMembers] = await pool.query<RowDataPacket[]>(
      `SELECT user_id FROM chat_participants WHERE chat_id = ?`,
      [chatId]
    );
    const existingSet = new Set(existingMembers.map(m => m.user_id));
    
    const newMembers = participantIds.filter(id => !existingSet.has(id));
    if (newMembers.length > 0) {
      const values = newMembers.map(id => [chatId, id]);
      await pool.query(`INSERT INTO chat_participants (chat_id, user_id) VALUES ?`, [values]);
    }

    return res.status(200).json({ msg: "Members added successfully" });
  } catch (err: any) {
    console.error("Add members error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// Leave group or Remove member
router.delete("/:chatId/members/:memberId", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { chatId, memberId } = req.params;

  try {
    // If removing someone else, check if current user is creator (optional rule, let's enforce it)
    if (userId !== Number(memberId)) {
      const [chat] = await pool.query<RowDataPacket[]>(
        `SELECT created_by FROM chats WHERE id = ?`, [chatId]
      );
      if (chat.length === 0 || chat[0].created_by !== userId) {
        return res.status(403).json({ msg: "Only the group creator can remove others" });
      }
    }

    await pool.query(
      `DELETE FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
      [chatId, memberId]
    );

    return res.status(200).json({ msg: "Member removed / left group" });
  } catch (err: any) {
    console.error("Remove member error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- POST /upload-media ----------
router.post(
  "/upload-media",
  authenticate,
  (req: AuthRequest, res: Response, next: any) => {
    upload.single("media")(req, res, (err: any) => {
      if (err) {
        console.error("Multer error:", err.message);
        return res.status(400).json({ msg: err.message || "File upload error" });
      }
      next();
    });
  },
  async (req: AuthRequest, res: Response) => {
    console.log("[upload-media] hit, file:", req.file?.originalname, req.file?.mimetype);
    if (!req.file) {
      return res.status(400).json({ msg: "No file uploaded" });
    }
    const fileUrl = `/uploads/${req.file.filename}`;
    console.log("[upload-media] saved:", fileUrl);
    return res.status(201).json({ url: fileUrl });
  }
);

export default router;