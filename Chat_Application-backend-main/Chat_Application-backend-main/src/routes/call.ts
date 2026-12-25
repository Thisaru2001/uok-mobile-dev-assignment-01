// routes/call.ts
import { Router, Response } from "express";
import db from "../utils/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();
const pool = db.promise();

router.use(authenticate);

// ──────────────────────────────────────────────
// 1. Initiate a call
// ──────────────────────────────────────────────
router.post("/initiate", async (req: AuthRequest, res: Response) => {
  const callerId = req.userId!;
  const { receiverId, type = "audio" } = req.body;

  if (!receiverId) {
    return res.status(400).json({ msg: "Receiver ID is required" });
  }
  if (callerId === receiverId) {
    return res.status(400).json({ msg: "You cannot call yourself" });
  }

  try {
    const [receiver] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ?",
      [receiverId]
    );
    if (receiver.length === 0) {
      return res.status(404).json({ msg: "Receiver not found" });
    }

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO calls (caller_id, receiver_id, type, status)
       VALUES (?, ?, ?, 'outgoing')`,
      [callerId, receiverId, type]
    );

    return res.status(201).json({
      callId: result.insertId,
      msg: "Call initiated",
    });
  } catch (err: any) {
    console.error("Initiate call error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 2. Update call status
// ──────────────────────────────────────────────
router.put("/:id", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const callId = parseInt(req.params.id as string);   // ✅ cast to string
  const { status, duration } = req.body;

  const validStatuses = ["missed", "rejected", "completed", "incoming"];
  if (status && !validStatuses.includes(status)) {
    return res.status(400).json({ msg: "Invalid call status" });
  }

  try {
    const [call] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM calls WHERE id = ?",
      [callId]
    );
    if (call.length === 0) {
      return res.status(404).json({ msg: "Call not found" });
    }

    const { caller_id, receiver_id } = call[0];
    if (userId !== caller_id && userId !== receiver_id) {
      return res.status(403).json({ msg: "You are not part of this call" });
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (status) {
      updates.push("status = ?");
      values.push(status);
    }
    if (duration !== undefined) {
      updates.push("duration = ?");
      values.push(duration);
    }

    if (updates.length > 0) {
      await pool.query(
        `UPDATE calls SET ${updates.join(", ")} WHERE id = ?`,
        [...values, callId]
      );
    }

    return res.status(200).json({ msg: "Call updated" });
  } catch (err: any) {
    console.error("Update call error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ──────────────────────────────────────────────
// 3. Get call history
// ──────────────────────────────────────────────
router.get("/history", async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;

  try {
    const [calls] = await pool.query<RowDataPacket[]>(
      `SELECT c.id, c.caller_id, c.receiver_id, c.type, c.status,
              c.duration, c.created_at,
              caller.first_name AS caller_name,
              caller.mobile AS caller_mobile,
              receiver.first_name AS receiver_name,
              receiver.mobile AS receiver_mobile
       FROM calls c
       JOIN users caller ON c.caller_id = caller.id
       JOIN users receiver ON c.receiver_id = receiver.id
       WHERE c.caller_id = ? OR c.receiver_id = ?
       ORDER BY c.created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, userId, limit, offset]
    );

    // ✅ explicit type for map callback
    const history = calls.map((call: any) => ({
      id: call.id,
      type: call.type,
      status: call.status,
      duration: call.duration,
      createdAt: call.created_at,
      direction: call.caller_id === userId ? "outgoing" : "incoming",
      otherParty: {
        id: call.caller_id === userId ? call.receiver_id : call.caller_id,
        name:
          call.caller_id === userId ? call.receiver_name : call.caller_name,
        mobile:
          call.caller_id === userId ? call.receiver_mobile : call.caller_mobile,
      },
    }));

    const [totalResult] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM calls WHERE caller_id = ? OR receiver_id = ?`,
      [userId, userId]
    );
    const total = totalResult[0].total;

    return res.status(200).json({
      calls: history,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    console.error("Get call history error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

export default router;