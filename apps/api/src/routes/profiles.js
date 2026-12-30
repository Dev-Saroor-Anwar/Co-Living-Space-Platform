import express, { Router } from "express";
import pool from "../db/pool.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";
import { uploadLimiter } from "../middleware/rateLimits.js";
import { calculateCompatibility } from "../utils/compatibility.js";
import { documentType, encryptDocument } from "../utils/documents.js";

const router = Router();

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const userRes = await pool.query(
      `SELECT id, name, email, role, phone, gender, occupation, bio, verification_status, created_at,
              (SELECT uploaded_at FROM id_documents d WHERE d.user_id = users.id) AS id_uploaded_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );
    const prefRes = await pool.query(
      "SELECT * FROM roommate_preferences WHERE user_id = $1",
      [req.user.id]
    );

    return res.json({
      user: userRes.rows[0],
      preferences: prefRes.rows[0] || null
    });
  } catch (err) {
    return next(err);
  }
});

router.put("/me", authenticate, async (req, res, next) => {
  try {
    const { name, phone, gender, occupation, bio } = req.body;
    const result = await pool.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone),
           gender = COALESCE($3, gender),
           occupation = COALESCE($4, occupation),
           bio = COALESCE($5, bio)
       WHERE id = $6
       RETURNING id, name, email, role, phone, gender, occupation, bio, verification_status`,
      [name, phone, gender, occupation, bio, req.user.id]
    );

    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.put("/preferences", authenticate, async (req, res, next) => {
  try {
    const {
      budget_min = 5000,
      budget_max = 20000,
      preferred_city = "",
      preferred_room_type = "any",
      gender_preference = "any",
      sleep_schedule = "flexible",
      cleanliness_level = 3,
      smoking = false,
      pets = false,
      work_from_home = false,
      guests_policy = "occasional"
    } = req.body;

    if (Number(budget_min) > Number(budget_max)) {
      return res.status(400).json({ message: "Min budget can't be higher than max budget" });
    }

    const result = await pool.query(
      `INSERT INTO roommate_preferences
        (user_id, budget_min, budget_max, preferred_city, preferred_room_type, gender_preference, sleep_schedule, cleanliness_level, smoking, pets, work_from_home, guests_policy, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         budget_min = EXCLUDED.budget_min,
         budget_max = EXCLUDED.budget_max,
         preferred_city = EXCLUDED.preferred_city,
         preferred_room_type = EXCLUDED.preferred_room_type,
         gender_preference = EXCLUDED.gender_preference,
         sleep_schedule = EXCLUDED.sleep_schedule,
         cleanliness_level = EXCLUDED.cleanliness_level,
         smoking = EXCLUDED.smoking,
         pets = EXCLUDED.pets,
         work_from_home = EXCLUDED.work_from_home,
         guests_policy = EXCLUDED.guests_policy,
         updated_at = NOW()
       RETURNING *`,
      [
        req.user.id,
        budget_min,
        budget_max,
        preferred_city,
        preferred_room_type,
        gender_preference,
        sleep_schedule,
        cleanliness_level,
        smoking,
        pets,
        work_from_home,
        guests_policy
      ]
    );

    return res.json({ preferences: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post(
  "/verify",
  authenticate,
  uploadLimiter,
  express.raw({ type: ["application/pdf", "image/jpeg", "image/png"], limit: "5mb" }),
  async (req, res, next) => {
    try {
      const mimeType = documentType(req.body);
      if (!mimeType) {
        return res.status(400).json({ message: "Upload your ID as a JPG, PNG or PDF file" });
      }

      // One statement, so the document and the pending status are saved together.
      const result = await pool.query(
        `WITH doc AS (
           INSERT INTO id_documents (user_id, mime_type, content)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO UPDATE
             SET mime_type = EXCLUDED.mime_type, content = EXCLUDED.content, uploaded_at = NOW()
           RETURNING user_id
         )
         UPDATE users u
         SET verification_status = 'pending', id_document_url = NULL
         FROM doc
         WHERE u.id = doc.user_id
         RETURNING u.id, u.name, u.verification_status`,
        [req.user.id, mimeType, encryptDocument(req.body)]
      );

      return res.json({ user: result.rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.get("/roommates", optionalAuth, async (req, res, next) => {
  try {
    const { city, roomType, gender } = req.query;

    let myPrefs = null;
    if (req.user) {
      const prefRes = await pool.query(
        `SELECT rp.*, u.gender FROM roommate_preferences rp
         JOIN users u ON u.id = rp.user_id WHERE rp.user_id = $1`,
        [req.user.id]
      );
      myPrefs = prefRes.rows[0] || null;
    }

    const params = [];
    const conditions = ["u.role = 'tenant'", "u.is_active = TRUE"];

    if (req.user) {
      params.push(req.user.id);
      conditions.push(`u.id <> $${params.length}`);
    }
    if (city) {
      params.push(`%${city.trim()}%`);
      conditions.push(`rp.preferred_city ILIKE $${params.length}`);
    }
    if (roomType && roomType !== "any") {
      params.push(roomType);
      conditions.push(`rp.preferred_room_type = $${params.length}`);
    }
    if (gender && gender !== "any") {
      params.push(gender);
      conditions.push(`u.gender = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT u.id, u.name, u.gender, u.occupation, u.bio, u.verification_status,
              rp.budget_min, rp.budget_max, rp.preferred_city, rp.preferred_room_type,
              rp.gender_preference, rp.sleep_schedule, rp.cleanliness_level,
              rp.smoking, rp.pets, rp.work_from_home, rp.guests_policy
       FROM users u
       LEFT JOIN roommate_preferences rp ON rp.user_id = u.id
       WHERE ${conditions.join(" AND ")}
       ORDER BY u.verification_status = 'verified' DESC, u.created_at DESC`,
      params
    );

    const roommates = result.rows
      .map((row) => {
        const match = calculateCompatibility(myPrefs, row);
        return {
          ...row,
          compatibility_score: match.score,
          compatibility_highlights: match.highlights
        };
      })
      .sort((a, b) => b.compatibility_score - a.compatibility_score);

    return res.json({ roommates });
  } catch (err) {
    return next(err);
  }
});

export default router;
