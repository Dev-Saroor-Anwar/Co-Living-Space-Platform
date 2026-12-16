import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../db/pool.js";
import { authenticate, signToken } from "../middleware/auth.js";
import { touchActivity } from "../utils/activity.js";

const router = Router();

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, role = "tenant", phone, gender, occupation } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }

    if (!["tenant", "owner"].includes(role)) {
      return res.status(400).json({ message: "Role must be tenant or owner" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, gender, occupation)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, email, role, phone, gender, occupation, bio, verification_status, is_active, created_at`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        role,
        phone || null,
        gender || null,
        occupation || null
      ]
    );

    const user = result.rows[0];
    if (role === "tenant") {
      await pool.query(
        "INSERT INTO roommate_preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
        [user.id]
      );
    }

    const token = signToken(user);
    touchActivity(user.id);
    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, phone, gender, occupation, bio, verification_status, is_active
       FROM users
       WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.is_active) {
      return res.status(403).json({ message: "Account is deactivated. Contact support." });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    delete user.password_hash;
    const token = signToken(user);
    touchActivity(user.id);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, phone, gender, occupation, bio, verification_status, id_document_url, is_active, created_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;
