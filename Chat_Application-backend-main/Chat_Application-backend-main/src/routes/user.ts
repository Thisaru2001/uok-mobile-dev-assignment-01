// routes/user.ts
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { Router, Request, Response } from "express";
import db from "../utils/db";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import nodemailer from "nodemailer";
import { authenticate, AuthRequest } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimiter";

const router = Router();
const saltRounds = 10;
if (!process.env.JWT_SECRET) {
  throw new Error("FATAL ERROR: JWT_SECRET environment variable is not defined.");
}
const JWT_SECRET = process.env.JWT_SECRET;

// ---------- Multer setup ----------
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/uploads");
  },
  filename: (req, file, cb) => {
    // Sanitize: keep only the extension, generate a unique name
    const safeExt = path.extname(file.originalname).toLowerCase();
    const uniqueName = Date.now() + safeExt;
    cb(null, uniqueName);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

const pool = db.promise();

const hashPasskey = async (plain: string): Promise<string> => {
  return bcrypt.hash(plain, saltRounds);
};

const hashBiometricTemplate = async (template: string): Promise<string> => {
  return bcrypt.hash(template, saltRounds);
};

const compareBiometricTemplate = async (template: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(template, hash);
};

const normalizeBiometricType = (value?: string): "face" | "fingerprint" | null => {
  const normalized = (value || "").toLowerCase().trim();
  if (normalized === "face" || normalized === "facial") return "face";
  if (normalized === "fingerprint" || normalized === "finger") return "fingerprint";
  return null;
};

const getBiometricTemplateFromBody = (body: any, type: "face" | "fingerprint") => {
  const direct = body?.[type === "face" ? "faceTemplate" : "fingerprintTemplate"];
  const snake = body?.[type === "face" ? "face_template" : "fingerprint_template"];
  const legacy = body?.[type === "face" ? "face" : "fingerprint"];
  const data = body?.[type === "face" ? "faceData" : "fingerprintData"];
  return direct || snake || legacy || data || null;
};

const ensureOtpTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS otps (
      id BIGINT NOT NULL AUTO_INCREMENT,
      mobile VARCHAR(20) NOT NULL,
      code VARCHAR(10) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL,
      PRIMARY KEY (id),
      INDEX idx_otps_mobile (mobile),
      INDEX idx_otps_expires_at (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
};

const ensurePasswordResetColumns = async () => {
  const [columns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM users LIKE 'password_reset_code_hash'"
  );
  if (columns.length === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN password_reset_code_hash VARCHAR(255) NULL DEFAULT NULL"
    );
  }

  const [expiryColumns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM users LIKE 'password_reset_expires_at'"
  );
  if (expiryColumns.length === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN password_reset_expires_at DATETIME NULL DEFAULT NULL"
    );
  }
};

const ensureBiometricColumns = async () => {
  const [faceColumns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM users LIKE 'face_template_hash'"
  );
  if (faceColumns.length === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN face_template_hash VARCHAR(255) NULL DEFAULT NULL"
    );
  }

  const [fingerprintColumns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM users LIKE 'fingerprint_template_hash'"
  );
  if (fingerprintColumns.length === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN fingerprint_template_hash VARCHAR(255) NULL DEFAULT NULL"
    );
  }

  const [enabledColumns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM users LIKE 'biometric_enabled'"
  );
  if (enabledColumns.length === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN biometric_enabled TINYINT(1) NOT NULL DEFAULT 0"
    );
  }
};

const normalizeMobile = (value: string): string => {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length > 9) {
    return digits.slice(2);
  }
  if (digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
};

// ---------- POST /login ----------
router.post("/login", authLimiter, async (req: Request, res: Response) => {
  const { mobile, passkey, biometricType, biometricTemplate } = req.body;
  const normalizedBiometricType = normalizeBiometricType(biometricType || req.body.biometric_type);
  const biometricValue = biometricTemplate || req.body.biometric_template || null;

  if (!mobile || (!passkey && !biometricValue)) {
    return res.status(400).json({ msg: "Mobile and either password or biometric data are required" });
  }

  try {
    await ensureBiometricColumns();
    const normalizedMobile = normalizeMobile(mobile);
    const [rows] = await pool.query<any[]>(
      `SELECT id, mobile, first_name, email, 
              profile_image_url, avatar_emoji, 
              created_at, updated_at, passkey_hash,
              face_template_hash, fingerprint_template_hash,
              biometric_enabled
       FROM users WHERE mobile = ?`,
      [normalizedMobile]
    );
    if (rows.length === 0) {
      return res.status(401).json({ msg: "Invalid credentials" });
    }
    const user = rows[0];
    let authMethod: "password" | "biometric" = "password";

    if (biometricValue && normalizedBiometricType) {
      const storedHash = normalizedBiometricType === "face"
        ? user.face_template_hash
        : user.fingerprint_template_hash;

      if (!storedHash || !user.biometric_enabled) {
        return res.status(401).json({ msg: "Biometric authentication is not enabled for this user" });
      }

      const isBiometricMatch = await compareBiometricTemplate(biometricValue, storedHash);
      if (!isBiometricMatch) {
        return res.status(401).json({ msg: "Biometric verification failed" });
      }
      authMethod = "biometric";
    } else {
      const isMatch = await bcrypt.compare(passkey, user.passkey_hash);
      if (!isMatch) {
        return res.status(401).json({ msg: "Invalid credentials" });
      }
    }

    delete user.passkey_hash;
    delete user.face_template_hash;
    delete user.fingerprint_template_hash;
    const token = jwt.sign(
      { userId: user.id, mobile: user.mobile },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    return res.status(200).json({ user, token, authMethod });
  } catch (err: any) {
    console.error("Login error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- POST /send-otp (development only) ----------
router.post("/send-otp", authLimiter, async (req: Request, res: Response) => {
  const { mobile } = req.body;
  if (!mobile) {
    return res.status(400).json({ msg: "Mobile number is required" });
  }

  const normalizedMobile = normalizeMobile(mobile);
  if (!normalizedMobile || normalizedMobile.length !== 9) {
    return res.status(400).json({ msg: "Invalid mobile number" });
  }

  try {
    await ensureOtpTable();
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await pool.query(
      "DELETE FROM otps WHERE mobile = ?",
      [normalizedMobile]
    );
    await pool.query(
      "INSERT INTO otps (mobile, code, expires_at) VALUES (?, ?, ?)",
      [normalizedMobile, otp, expiresAt]
    );

    console.log(`[DEV OTP] Mobile: +94${normalizedMobile} | Code: ${otp}`);
    return res.status(200).json({ msg: "OTP generated for development", otp });
  } catch (err: any) {
    console.error("Send OTP error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- POST /signup ----------
router.post("/signup", authLimiter, async (req: Request, res: Response) => {
  const { firstName, email, mobile, passkey, code } = req.body;
  const faceTemplate = getBiometricTemplateFromBody(req.body, "face");
  const fingerprintTemplate = getBiometricTemplateFromBody(req.body, "fingerprint");
  const hasBiometricData = Boolean(faceTemplate || fingerprintTemplate);

  if (!firstName || !mobile || !code) {
    return res.status(400).json({ msg: "First name, mobile, and verification code are required" });
  }

  if (!passkey && !hasBiometricData) {
    return res.status(400).json({ msg: "A password or biometric template is required" });
  }

  const normalizedMobile = normalizeMobile(mobile);
  if (!normalizedMobile || normalizedMobile.length !== 9) {
    return res.status(400).json({ msg: "Invalid mobile number" });
  }

  if (passkey) {
    const strongPass = /^(?=.*[a-zA-Z])(?=.*\d).{8,}$/;
    if (!strongPass.test(passkey)) {
      return res.status(400).json({
        msg: "Password must be at least 8 characters and contain both letters and numbers",
      });
    }
  }

  try {
    await ensureOtpTable();

    const [otpRows] = await pool.query<RowDataPacket[]>(
      "SELECT code, expires_at FROM otps WHERE mobile = ? ORDER BY created_at DESC LIMIT 1",
      [normalizedMobile]
    );

    if (otpRows.length === 0) {
      return res.status(400).json({ msg: "Verification code not found" });
    }

    const otp = otpRows[0] as any;
    if (new Date(otp.expires_at) < new Date()) {
      await pool.query("DELETE FROM otps WHERE mobile = ?", [normalizedMobile]);
      return res.status(400).json({ msg: "Verification code has expired" });
    }

    if (otp.code !== code) {
      return res.status(400).json({ msg: "Invalid verification code" });
    }

    await pool.query("DELETE FROM otps WHERE mobile = ?", [normalizedMobile]);

    const [existing] = await pool.query<any[]>(
      "SELECT id FROM users WHERE mobile = ?",
      [normalizedMobile]
    );
    if (existing.length > 0) {
      return res.status(409).json({ msg: "Mobile number already registered" });
    }

    const hashed = passkey
      ? await hashPasskey(passkey)
      : await hashPasskey(`${Date.now()}-${normalizedMobile}`);
    const calculatedInitials = firstName.trim().slice(0, 2).toUpperCase();
    const faceHash = faceTemplate ? await hashBiometricTemplate(faceTemplate) : null;
    const fingerprintHash = fingerprintTemplate ? await hashBiometricTemplate(fingerprintTemplate) : null;

    const columns = ["mobile", "first_name", "email", "passkey_hash", "initials"];
    const placeholders = ["?", "?", "?", "?", "?"];    
    const values: any[] = [normalizedMobile, firstName, email || null, hashed, calculatedInitials];

    if (faceHash) {
      columns.push("face_template_hash");
      placeholders.push("?");
      values.push(faceHash);
    }

    if (fingerprintHash) {
      columns.push("fingerprint_template_hash");
      placeholders.push("?");
      values.push(fingerprintHash);
    }

    columns.push("biometric_enabled");
    placeholders.push("?");
    values.push(hasBiometricData ? 1 : 0);

    await pool.query(
      `INSERT INTO users (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`,
      values
    );

    return res.status(201).json({ msg: "User registered successfully", biometricEnabled: hasBiometricData });
  } catch (err: any) {
    console.error("Signup error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- POST /update-profile ----------
router.post(
  "/update-profile",
  authenticate,                                  // ✅ only logged‑in users
  upload.single("profile_image"),
  async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;                  // ✅ from JWT, not body
    const { avatar, initials, firstName, email } = req.body;

    try {
      const updates: string[] = [];
      const values: any[] = [];

      if (req.file) {
        const imagePath = "/uploads/" + req.file.filename;
        updates.push("profile_image_url = ?");
        values.push(imagePath);
      }
      if (avatar) {
        updates.push("avatar_emoji = ?");
        values.push(avatar);
      }
      if (initials) {
        updates.push("initials = ?");
        values.push(initials.toUpperCase().slice(0, 2));
      }
      if (firstName) {
        updates.push("first_name = ?");
        values.push(firstName.trim());
      }
      if (email) {
        updates.push("email = ?");
        values.push(email.trim());
      }

      if (updates.length === 0) {
        return res.status(400).json({ msg: "No profile data provided" });
      }

      await pool.query(
        `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,   // ✅ update by userId
        [...values, userId]
      );

      return res.status(200).json({ msg: "Profile updated successfully" });
    } catch (err: any) {
      console.error("Update profile error:", err);
      return res.status(500).json({ msg: "Server error" });
    }
  }
);

//  ---------- POST /accept-terms ----------
router.post("/accept-terms", authenticate, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;                    // ✅ from JWT

  try {
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE users SET terms_accepted_at = NOW() WHERE id = ?",
      [userId]                                   // ✅ update by userId
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ msg: "User not found" });
    }
    return res.status(200).json({ msg: "Terms accepted" });
  } catch (err: any) {
    console.error("Accept terms error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- GET /user/list ----------
router.get("/list", authenticate, async (req: AuthRequest, res: Response) => {
  const currentUserId = req.userId!;
  try {
    const [users] = await pool.query<any[]>(
      "SELECT id, mobile, first_name, email, profile_image_url, avatar_emoji, initials FROM users WHERE id != ?",
      [currentUserId]
    );
    return res.status(200).json({ users });
  } catch (err: any) {
    console.error("List users error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- GET /user/me ----------
router.get("/me", authenticate, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const [rows] = await pool.query<any[]>(
      `SELECT id, mobile, first_name, email, profile_image_url, avatar_emoji, initials, created_at
       FROM users WHERE id = ?`,
      [userId]
    );
    if (rows.length === 0) return res.status(404).json({ msg: "User not found" });
    return res.status(200).json({ user: rows[0] });
  } catch (err: any) {
    console.error("Get me error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- POST /user/contacts ----------
router.post("/contacts", authenticate, async (req: AuthRequest, res: Response) => {
  const currentUserId = req.userId!;
  const { numbers } = req.body;

  if (!numbers || !Array.isArray(numbers) || numbers.length === 0) {
    return res.status(400).json({ msg: "Provide an array of phone numbers" });
  }

  const cleanNumbers = [...new Set(
    numbers
      .map((n: string) => n.replace(/\D/g, ''))
      .filter((n: string) => n.length >= 9)
      .map((n: string) => n.slice(-9))
      .filter((n: string) => n.startsWith('7'))
  )];

  if (cleanNumbers.length === 0) {
    return res.status(400).json({ msg: "No valid numbers provided" });
  }

  try {
    const [users] = await pool.query<any[]>(
      `SELECT id, mobile, first_name, email, profile_image_url, avatar_emoji, initials 
       FROM users 
       WHERE mobile IN (?) AND id != ?`,
      [cleanNumbers, currentUserId]
    );
    return res.status(200).json({ users });
  } catch (err: any) {
    console.error("Contacts lookup error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});


// ---------- POST /user/push-token ----------
router.post("/push-token", authenticate, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { token } = req.body;   // Expo push token

  if (!token) {
    return res.status(400).json({ msg: "Push token is required" });
  }

  try {
    await pool.query(
      "UPDATE users SET expo_push_token = ? WHERE id = ?",
      [token, userId]
    );
    return res.status(200).json({ msg: "Push token updated" });
  } catch (err: any) {
    console.error("Push token update error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});

// ---------- POST /user/forgot-password ----------
router.post("/forgot-password", async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ msg: "Email address is required" });
  }

  try {
    await ensurePasswordResetColumns();

    const [rows] = await pool.query<any[]>(
      "SELECT id, email, first_name FROM users WHERE email = ?",
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(200).json({ msg: "If this email is registered, a reset code has been sent." });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetCodeHash = await bcrypt.hash(resetCode, 10);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      "UPDATE users SET password_reset_code_hash = ?, password_reset_expires_at = ? WHERE id = ?",
      [resetCodeHash, expiresAt, rows[0].id]
    );

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const mailOptions = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email.trim(),
      subject: "Password reset code",
      text: `Hello ${rows[0].first_name || "there"},\n\nYour password reset code is ${resetCode}. It expires in 15 minutes.\n\nIf you did not request this, you can ignore this email.`,
    };

    await transporter.sendMail(mailOptions);

    return res.status(200).json({ msg: "If this email is registered, a reset code has been sent." });
  } catch (err: any) {
    console.error("Forgot password error:", err);
    return res.status(500).json({ msg: "Unable to send reset code right now" });
  }
});

// ---------- POST /user/reset-password ----------
router.post("/reset-password", async (req: Request, res: Response) => {
  const { email, code, newPassword } = req.body;

  if (!email || !code || !newPassword) {
    return res.status(400).json({ msg: "Email, reset code, and new password are required" });
  }

  if (newPassword.length < 8 || !/(?=.*[a-zA-Z])(?=.*\d)/.test(newPassword)) {
    return res.status(400).json({
      msg: "Password must be at least 8 characters and contain both letters and numbers",
    });
  }

  try {
    await ensurePasswordResetColumns();

    const [rows] = await pool.query<any[]>(
      "SELECT id, password_reset_code_hash, password_reset_expires_at FROM users WHERE email = ?",
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(404).json({ msg: "User not found" });
    }

    const user = rows[0];
    if (!user.password_reset_code_hash || !user.password_reset_expires_at) {
      return res.status(400).json({ msg: "No reset code was requested" });
    }

    const expiresAt = new Date(user.password_reset_expires_at);
    if (expiresAt < new Date()) {
      return res.status(400).json({ msg: "Reset code has expired" });
    }

    const isMatch = await bcrypt.compare(code.toString(), user.password_reset_code_hash);
    if (!isMatch) {
      return res.status(400).json({ msg: "Invalid reset code" });
    }

    const hashed = await hashPasskey(newPassword);
    await pool.query(
      "UPDATE users SET passkey_hash = ?, password_reset_code_hash = NULL, password_reset_expires_at = NULL WHERE id = ?",
      [hashed, user.id]
    );

    return res.status(200).json({ msg: "Password reset successfully" });
  } catch (err: any) {
    console.error("Reset password error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});
// ---------- GET /user/:mobile ----------
router.get("/:mobile", authenticate, async (req: AuthRequest, res: Response) => {
  const { mobile } = req.params;
  try {
    const [rows] = await pool.query<any[]>(
      "SELECT id, mobile, first_name, email, profile_image_url, avatar_emoji, created_at FROM users WHERE mobile = ?",
      [mobile]
    );
    if (rows.length === 0) {
      return res.status(404).json({ msg: "User not found" });
    }
    return res.status(200).json({ user: rows[0] });
  } catch (err: any) {
    console.error("Get user error:", err);
    return res.status(500).json({ msg: "Server error" });
  }
});
router.post("/logout", authenticate, async (req: AuthRequest, res: Response) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(400).json({ msg: "Token missing" });

  try {
    const payload = jwt.decode(token) as any;
    if (!payload?.exp) return res.status(400).json({ msg: "Invalid token" });

    const expiresAt = new Date(payload.exp * 1000);
    await pool.query("INSERT INTO token_blacklist (token, expires_at) VALUES (?, ?)", [token, expiresAt]);
    res.status(200).json({ msg: "Logged out" });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});

export default router;