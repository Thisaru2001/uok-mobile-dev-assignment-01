// middleware/auth.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import db from "../utils/db";
const pool = db.promise();

// Must match the secret used in user.ts !
if (!process.env.JWT_SECRET) {
  throw new Error("FATAL ERROR: JWT_SECRET environment variable is not defined.");
}
const JWT_SECRET = process.env.JWT_SECRET;

export interface AuthRequest extends Request {
  userId?: number;
  mobile?: string;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ msg: "Missing or invalid token" });
  }

  const token = authHeader.split(" ")[1];   // extract token after "Bearer"

  try {
    // ✅ Check if token is blacklisted (revoked)
    const [blacklisted] = await pool.query<any[]>(
      "SELECT 1 FROM token_blacklist WHERE token = ?",
      [token]
    );
    if (blacklisted.length > 0) {
      return res.status(401).json({ msg: "Token has been revoked" });
    }

    const payload = jwt.verify(token, JWT_SECRET) as {
      userId: number;
      mobile: string;
    };
    req.userId = payload.userId;
    req.mobile = payload.mobile;
    next();
  } catch (err) {
    return res.status(401).json({ msg: "Token expired or invalid" });
  }
};