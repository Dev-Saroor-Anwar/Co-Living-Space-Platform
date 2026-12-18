import pool from "../db/pool.js";

// Records that a user was active, for the monthly-active-users KPI.
// Writes at most once an hour per user and never blocks or fails the request.
export function touchActivity(userId) {
  if (!userId) return;
  pool
    .query(
      `UPDATE users
       SET last_active_at = NOW()
       WHERE id = $1
         AND (last_active_at IS NULL OR last_active_at < NOW() - INTERVAL '1 hour')`,
      [userId]
    )
    .catch(() => {});
}
