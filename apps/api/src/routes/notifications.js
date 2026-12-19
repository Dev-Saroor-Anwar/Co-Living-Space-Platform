import { Router } from "express";
import pool from "../db/pool.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

// Latest notifications for the signed-in user, plus how many are unread.
router.get("/", async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
    const [listRes, countRes] = await Promise.all([
      pool.query(
        `SELECT id, type, title, body, link, read_at, created_at
         FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT $2`,
        [req.user.id, limit]
      ),
      pool.query(
        "SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND read_at IS NULL",
        [req.user.id]
      )
    ]);
    return res.json({ notifications: listRes.rows, unread_count: countRes.rows[0].unread });
  } catch (err) {
    return next(err);
  }
});

router.patch("/read-all", async (req, res, next) => {
  try {
    const result = await pool.query(
      "UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL",
      [req.user.id]
    );
    return res.json({ updated: result.rowCount, unread_count: 0 });
  } catch (err) {
    return next(err);
  }
});

router.patch("/:id/read", async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE notifications
       SET read_at = COALESCE(read_at, NOW())
       WHERE id = $1 AND user_id = $2
       RETURNING id, read_at`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Notification not found" });
    }
    return res.json({ notification: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;
