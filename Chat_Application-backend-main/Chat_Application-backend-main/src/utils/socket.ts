// utils/socket.ts
import { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import jwt from "jsonwebtoken";
import db from "./db";
import { Expo } from "expo-server-sdk";
import { RowDataPacket, ResultSetHeader } from "mysql2";

if (!process.env.JWT_SECRET) {
  throw new Error(
    "FATAL ERROR: JWT_SECRET environment variable is not defined.",
  );
}
const JWT_SECRET = process.env.JWT_SECRET;
const pool = db.promise();
const expo = new Expo();

// Maps userId (number) to WebSocket connection
export const userSockets = new Map<number, WebSocket>();

// Helper to send JSON over a WebSocket
// function sendJson(ws: WebSocket, data: any) {
//   if (ws.readyState === WebSocket.OPEN) {
//     ws.send(JSON.stringify(data));
//   }
// }

export function sendJson(ws: WebSocket, data: any) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

export function startWebSocket(server: HttpServer) {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws, req) => {
    let userId: number | null = null;
    let mobile: string | null = null;
    let isAuthenticated = false;
    let heartbeatInterval: NodeJS.Timeout | null = null;

    // Set a timer – if the client doesn't authenticate within 5 seconds, close
    const authTimer = setTimeout(() => {
      if (!isAuthenticated) {
        ws.close(4001, "Authentication timeout");
      }
    }, 5000);

    ws.on("message", async (data) => {
      try {
        const msg = JSON.parse(data.toString());

        // First message must be the auth token
        if (!isAuthenticated) {
          if (msg.type === "auth" && msg.token) {
            try {
              const payload = jwt.verify(msg.token, JWT_SECRET) as {
                userId: number;
                mobile: string;
              };
              userId = payload.userId;
              mobile = payload.mobile;
              isAuthenticated = true;
              clearTimeout(authTimer);

              userSockets.set(userId, ws);
              console.log(`User ${userId} authenticated via WebSocket`);

              // Mark user as online
              await pool.query(
                `INSERT INTO user_presence (user_id, status, last_seen)
                 VALUES (?, 'online', CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE status = 'online', last_seen = CURRENT_TIMESTAMP`,
                [userId],
              );

              if (heartbeatInterval) clearInterval(heartbeatInterval);
              heartbeatInterval = setInterval(async () => {
                if (!userId || ws.readyState !== WebSocket.OPEN) return;
                try {
                  await pool.query(
                    `INSERT INTO user_presence (user_id, status, last_seen)
                     VALUES (?, 'online', CURRENT_TIMESTAMP)
                     ON DUPLICATE KEY UPDATE status = 'online', last_seen = CURRENT_TIMESTAMP`,
                    [userId],
                  );
                } catch (err) {
                  console.error("Presence heartbeat error:", err);
                }
              }, 20000);
              return; // don't process this message further
            } catch {
              ws.close(4001, "Invalid token");
              return;
            }
          } else {
            ws.close(4001, "Authentication required");
            return;
          }
        }

        // All subsequent messages are handled as before
        await handleMessage(userId!, msg, ws);
      } catch (err) {
        console.error("WebSocket message error:", err);
      }
    });

    ws.on("close", async () => {
      clearTimeout(authTimer);
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
      if (userId) {
        userSockets.delete(userId);
        console.log(`User ${userId} disconnected`);
        await pool.query(
          `UPDATE user_presence SET status = 'offline', last_seen = CURRENT_TIMESTAMP WHERE user_id = ?`,
          [userId],
        );
      }
    });
  });
}

// Process incoming WebSocket messages based on type
async function handleMessage(senderId: number, msg: any, ws: WebSocket) {
  switch (msg.type) {
    case "chat:send": {
      const { chatId, message, messageType = "text", replyTo } = msg;
      if (!chatId || !message) return;

      try {
        const [participant] = await pool.query<any[]>(
          `SELECT 1 FROM chat_participants WHERE chat_id = ? AND user_id = ?`,
          [chatId, senderId],
        );
        if (participant.length === 0) return;

        const [result] = await pool.query<any[]>(
          `INSERT INTO messages (chat_id, sender_id, message, message_type, reply_to)
       VALUES (?, ?, ?, ?, ?)`,
          [chatId, senderId, message, messageType, replyTo || null],
        );
        const messageId = (result as any).insertId;

        const [rows] = await pool.query<any[]>(
          `SELECT m.*, u.first_name AS sender_name
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.id = ?`,
          [messageId],
        );
        const savedMessage = rows[0];

        // Broadcast to other participants
        const [participants] = await pool.query<any[]>(
          `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
          [chatId, senderId],
        );

        let someoneReceived = false;
        for (const { user_id } of participants) {
          const receiverWs = userSockets.get(user_id);
          if (receiverWs) {
            sendJson(receiverWs, {
              type: "chat:message",
              data: savedMessage,
            });
            someoneReceived = true;
          }
        }

        // Mark as delivered if at least one recipient was online
        if (someoneReceived) {
          const [updateResult] = await pool.query<ResultSetHeader>(
            `UPDATE messages SET status = 'delivered' WHERE id = ? AND status = 'sent'`,
            [savedMessage.id],
          );
          if (updateResult.affectedRows > 0) {
            savedMessage.status = "delivered";
            sendJson(ws, {
              type: "message:status",
              data: { messageId: savedMessage.id, status: "delivered" },
            });
          }
        }

        // ✅ PUSH NOTIFICATION – send to offline participants
        try {
          const [offlineParticipants] = await pool.query<RowDataPacket[]>(
            `SELECT u.expo_push_token
         FROM chat_participants cp
         JOIN users u ON cp.user_id = u.id
         WHERE cp.chat_id = ? AND cp.user_id != ?
           AND u.expo_push_token IS NOT NULL
           AND u.id NOT IN (SELECT user_id FROM user_presence WHERE status = 'online')`,
            [chatId, senderId],
          );

          const pushMessages = [];
          for (const { expo_push_token } of offlineParticipants) {
            if (!Expo.isExpoPushToken(expo_push_token)) {
              console.error(`Invalid Expo push token: ${expo_push_token}`);
              continue;
            }
            pushMessages.push({
              to: expo_push_token,
              sound: "default",
              body: `${savedMessage.first_name}: ${message}`,
              data: { chatId },
              title: "New message",
            });
          }

          if (pushMessages.length > 0) {
            const chunks = expo.chunkPushNotifications(pushMessages);
            for (const chunk of chunks) {
              try {
                await expo.sendPushNotificationsAsync(chunk);
              } catch (err) {
                console.error("Push notification error:", err);
              }
            }
          }
        } catch (err) {
          console.error("Push notification query error:", err);
        }

        // Echo back to sender
        sendJson(ws, {
          type: "chat:message",
          data: savedMessage,
          status: "sent",
        });
      } catch (err) {
        console.error("Failed to send message:", err);
      }
      break;
    }

    case "typing:start":
    case "typing:stop": {
      const { chatId } = msg;
      if (!chatId) return;

      try {
        const [participants] = await pool.query<any[]>(
          `SELECT user_id FROM chat_participants WHERE chat_id = ? AND user_id != ?`,
          [chatId, senderId],
        );
        for (const { user_id } of participants) {
          const otherWs = userSockets.get(user_id);
          if (otherWs) {
            sendJson(otherWs, {
              type: msg.type,
              data: { chatId, userId: senderId },
            });
          }
        }
      } catch (err) {
        console.error("Typing event error:", err);
      }
      break;
    }

    case "presence:update": {
      const { status } = msg;
      if (!["online", "offline", "away"].includes(status)) return;
      await pool.query(
        `INSERT INTO user_presence (user_id, status, last_seen)
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE status = VALUES(status),
           last_seen = IF(VALUES(status) != 'online', CURRENT_TIMESTAMP, last_seen)`,
        [senderId, status],
      );
      break;
    }

    default:
      console.warn("Unknown WebSocket message type:", msg.type);
  }
}
