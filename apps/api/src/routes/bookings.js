import { Router } from "express";
import pool from "../db/pool.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { notifyBookingEvent } from "../services/notifications.js";

const router = Router();

router.post("/", authenticate, authorize("tenant"), async (req, res, next) => {
  try {
    const { room_id, move_in_date, message = "" } = req.body;
    if (!room_id || !move_in_date) {
      return res.status(400).json({ message: "Room and move-in date are required" });
    }

    const roomRes = await pool.query(
      `SELECT r.*, p.approval_status, p.gender_preference,
              -- One day of slack, because the visitor's "today" can be behind the server's.
              $2::date < CURRENT_DATE - 1 AS in_past,
              $2::date < r.available_from AS too_early,
              (SELECT gender FROM users WHERE id = $3) AS tenant_gender
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       WHERE r.id = $1`,
      [room_id, move_in_date, req.user.id]
    );
    const room = roomRes.rows[0];
    if (!room || room.approval_status !== "approved") {
      return res.status(404).json({ message: "Available room not found" });
    }
    if (!room.is_available || room.occupied_count >= room.capacity) {
      return res.status(400).json({ message: "This room is currently full" });
    }

    if (room.in_past) {
      return res.status(400).json({ message: "Move-in date can't be in the past" });
    }
    if (room.too_early) {
      return res.status(400).json({ message: `This room is available from ${room.available_from}. Pick that date or later.` });
    }
    if (room.gender_preference !== "coed" && room.tenant_gender !== room.gender_preference) {
      return res.status(403).json({
        message: `This property is for ${room.gender_preference} tenants only.${
          room.tenant_gender ? "" : " Add your gender on your profile, then try again."
        }`
      });
    }

    const dup = await pool.query(
      `SELECT id FROM bookings
       WHERE room_id = $1 AND tenant_id = $2 AND status IN ('pending', 'approved')`,
      [room_id, req.user.id]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({ message: "You already have an active or pending booking for this room" });
    }

    const result = await pool.query(
      `INSERT INTO bookings (room_id, tenant_id, move_in_date, message)
       VALUES ($1, $2, $3::date, $4)
       RETURNING *`,
      [room_id, req.user.id, move_in_date, message.trim()]
    );

    await notifyBookingEvent("requested", result.rows[0].id);
    return res.status(201).json({ booking: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get("/me", authenticate, authorize("tenant"), async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT b.*,
              r.title AS room_title,
              r.room_type,
              r.rent_monthly,
              r.deposit_amount,
              p.id AS property_id,
              p.name AS property_name,
              p.city AS property_city,
              p.address AS property_address
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE b.tenant_id = $1
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    return res.json({ bookings: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get("/owner", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT b.*,
              r.title AS room_title,
              r.room_type,
              r.rent_monthly,
              p.id AS property_id,
              p.name AS property_name,
              u.name AS tenant_name,
              u.email AS tenant_email,
              u.phone AS tenant_phone,
              u.occupation AS tenant_occupation,
              u.verification_status AS tenant_verification
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN properties p ON p.id = r.property_id
       JOIN users u ON u.id = b.tenant_id
       WHERE p.owner_id = $1
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    return res.json({ bookings: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch("/:id/status", authenticate, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { status, owner_notes = "" } = req.body;
    if (!["approved", "rejected", "cancelled"].includes(status)) {
      return res.status(400).json({ message: "Invalid booking status" });
    }

    await client.query("BEGIN");

    const bookingRes = await client.query(
      `SELECT b.*, r.capacity, r.occupied_count, p.owner_id
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE b.id = $1
       FOR UPDATE OF b, r`,
      [req.params.id]
    );

    const booking = bookingRes.rows[0];
    if (!booking) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Booking not found" });
    }

    if (status === "cancelled") {
      if (booking.tenant_id !== req.user.id && req.user.role !== "admin") {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "Only the tenant can cancel this booking" });
      }
      if (!["pending", "approved"].includes(booking.status)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: `This booking is already ${booking.status}` });
      }
      if (booking.status === "approved") {
        // Reopen a room that closed because it was full, but not one the owner paused.
        await client.query(
          `UPDATE rooms
           SET is_available = CASE WHEN occupied_count >= capacity THEN TRUE ELSE is_available END,
               occupied_count = GREATEST(0, occupied_count - 1)
           WHERE id = $1`,
          [booking.room_id]
        );
      }
    } else {
      if (booking.owner_id !== req.user.id && req.user.role !== "admin") {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "Only the property owner can update this booking" });
      }
      if (booking.status !== "pending") {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "Only pending bookings can be approved or rejected" });
      }
      if (status === "approved") {
        if (booking.occupied_count >= booking.capacity) {
          await client.query("ROLLBACK");
          return res.status(400).json({ message: "Room is already at full capacity" });
        }
        const newOccupied = booking.occupied_count + 1;
        await client.query(
          `UPDATE rooms
           SET occupied_count = $1,
               is_available = ($1 < capacity)
           WHERE id = $2`,
          [newOccupied, booking.room_id]
        );
      }
    }

    const updated = await client.query(
      `UPDATE bookings
       SET status = $1,
           owner_notes = COALESCE(NULLIF($2, ''), owner_notes),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, owner_notes, req.params.id]
    );

    await client.query("COMMIT");
    await notifyBookingEvent(status, updated.rows[0].id, { actorRole: req.user.role });
    return res.json({ booking: updated.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    return next(err);
  } finally {
    client.release();
  }
});

// Owner (or admin) marks a current tenant as moved out. The stay becomes
// 'completed', the bed is freed and the tenant is notified.
router.patch("/:id/move-out", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { moved_out_on } = req.body || {};
    if (moved_out_on !== undefined && moved_out_on !== null && moved_out_on !== "" &&
        !/^\d{4}-\d{2}-\d{2}$/.test(String(moved_out_on))) {
      return res.status(400).json({ message: "Move-out date must be a date like 2027-01-31" });
    }

    await client.query("BEGIN");

    const bookingRes = await client.query(
      `SELECT b.*, p.owner_id,
              COALESCE(NULLIF($2, '')::date, CURRENT_DATE) AS out_date,
              CURRENT_DATE AS today
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE b.id = $1
       FOR UPDATE OF b, r`,
      [req.params.id, moved_out_on ? String(moved_out_on) : ""]
    );
    const booking = bookingRes.rows[0];
    if (!booking) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.owner_id !== req.user.id && req.user.role !== "admin") {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Only the property owner can move a tenant out" });
    }
    if (booking.status !== "approved") {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Only current tenants (approved bookings) can be moved out" });
    }
    if (booking.out_date > booking.today) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Move-out date can't be in the future" });
    }
    if (booking.out_date < booking.move_in_date) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Move-out date can't be before the move-in date. If the tenant never moved in, ask them to cancel the booking."
      });
    }

    // Free the bed. If the room was closed only because it was full, reopen it;
    // if the owner had paused it on purpose, leave it paused.
    await client.query(
      `UPDATE rooms
       SET is_available = CASE WHEN occupied_count >= capacity THEN TRUE ELSE is_available END,
           occupied_count = GREATEST(0, occupied_count - 1)
       WHERE id = $1`,
      [booking.room_id]
    );

    const updated = await client.query(
      `UPDATE bookings
       SET status = 'completed', moved_out_on = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [booking.id, booking.out_date]
    );

    await client.query("COMMIT");
    await notifyBookingEvent("moved_out", booking.id);
    return res.json({ booking: updated.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "22007" || err.code === "22008") {
      return res.status(400).json({ message: "Move-out date is not a valid date" });
    }
    return next(err);
  } finally {
    client.release();
  }
});

export default router;
