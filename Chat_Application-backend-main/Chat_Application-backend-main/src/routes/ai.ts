import { Router, Response } from "express";
import fetch from "node-fetch";
import db from "../utils/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();
const pool = db.promise();

const ensureAiMessagesTable = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_messages (
        id BIGINT NOT NULL AUTO_INCREMENT,
        user_id BIGINT NOT NULL,
        role ENUM('user','assistant') NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        INDEX idx_ai_messages_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err) {
    console.error("AI messages table ensure error:", err);
  }
};

const getAiHistory = async (userId: number, limit = 200) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, role, message FROM ai_messages WHERE user_id = ? ORDER BY created_at ASC LIMIT ?`,
    [userId, limit],
  );
  return rows.map((row) => ({
    id: String(row.id),
    role: row.role as "user" | "assistant",
    content: row.message,
  }));
};

void ensureAiMessagesTable();

router.use(authenticate);

const GROQ_OPENAI_URL = process.env.GROQ_API_URL || "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = process.env.MODEL || "openai/gpt-oss-20b";

router.get("/history", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  try {
    const messages = await getAiHistory(userId, 200);
    return res.status(200).json({ messages });
  } catch (err: any) {
    console.error("AI history error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

router.post("/chat", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { message, systemPrompt, conversation } = req.body;

  if (!message || typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ msg: "Message is required" });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ msg: "Groq API key is not configured" });
    }

    const trimmedMessage = message.trim();
    await pool.query<ResultSetHeader>(
      `INSERT INTO ai_messages (user_id, role, message) VALUES (?, 'user', ?)`,
      [userId, trimmedMessage],
    );

    const recentConversation = Array.isArray(conversation) && conversation.length > 0
      ? conversation
      : await getAiHistory(userId, 8);

    const messages: Array<{ role: string; content: string }> = [
      {
        role: "system",
        content:
          systemPrompt ||
          "You are a helpful AI assistant for this chat app. You can browse the web and use Wikipedia when needed. Answer concisely, clearly, and in a friendly tone. Format helpful replies with short sections, bullet points, or numbered steps when useful. For programming questions, put code in fenced code blocks and keep explanations brief. For general information, use a structured layout with headings and bullets instead of long plain paragraphs. If you do not know something, say so plainly.",
      },
      ...recentConversation.map((entry: any) => ({
        role: entry.role,
        content: String(entry.content),
      })),
      { role: "user", content: trimmedMessage },
    ];

    const response = await fetch(GROQ_OPENAI_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 700,
      }),
    });

    const data = (await response.json()) as any;
    if (!response.ok) {
      console.error("Groq upstream error:", response.status, data);
      const upstreamRaw = data?.error?.message || data?.error?.metadata?.raw || data?.message;
      const isRateLimited = response.status === 429 || data?.error?.code === 429;
      const clientMessage = isRateLimited
        ? "AI service temporarily rate-limited. Please try again in a few moments."
        : upstreamRaw || "AI request failed.";
      return res.status(isRateLimited ? 429 : 502).json({
        msg: clientMessage,
        upstream: upstreamRaw,
      });
    }

    const reply = data?.choices?.[0]?.message?.content || "No response generated.";
    await pool.query<ResultSetHeader>(
      `INSERT INTO ai_messages (user_id, role, message) VALUES (?, 'assistant', ?)`,
      [userId, reply],
    );

    return res.status(200).json({
      reply,
      model: DEFAULT_MODEL,
      userId,
    });
  } catch (err: any) {
    console.error("AI chat error:", err);
    return res.status(500).json({ msg: err?.message || "AI request failed" });
  }
});

export default router;
