import { Router } from "express";
import pool from "../db/pool.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { demandLevel } from "../utils/demand.js";
import { decryptDocument } from "../utils/documents.js";
import { notifyListingDecision, notifyVerification } from "../services/notifications.js";

const router = Router();

router.use(authenticate, authorize("admin"));

router.get("/kpis", async (req, res, next) => {
  try {
    const [usersRes, propsRes, roomsRes, bookingsRes, matchesRes] = await Promise.all([
      // A profile counts as complete when phone, gender, occupation and bio are all filled.
      // Admins are left out of the completion rate since they don't have public profiles.
      pool.query(
        `SELECT COUNT(*)::int AS total_users,
                COUNT(*) FILTER (WHERE verification_status = 'verified')::int AS verified_users,
                COUNT(*) FILTER (WHERE role <> 'admin')::int AS profile_users,
                COUNT(*) FILTER (
                  WHERE role <> 'admin'
                    AND COALESCE(phone, '') <> ''
                    AND gender IS NOT NULL
                    AND COALESCE(occupation, '') <> ''
                    AND COALESCE(bio, '') <> ''
                )::int AS completed_profiles,
                COUNT(*) FILTER (
                  WHERE is_active AND last_active_at >= NOW() - INTERVAL '30 days'
                )::int AS monthly_active_users
         FROM users`
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total_properties,
                COUNT(*) FILTER (WHERE approval_status = 'approved')::int AS approved_properties,
                COUNT(*) FILTER (WHERE approval_status = 'pending')::int AS pending_properties
         FROM properties`
      ),
      pool.query(
        `SELECT COALESCE(SUM(capacity), 0)::int AS total_beds,
                COALESCE(SUM(occupied_count), 0)::int AS occupied_beds
         FROM rooms`
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total_bookings,
                COUNT(*) FILTER (WHERE status IN ('approved', 'completed'))::int AS approved_bookings
         FROM bookings`
      ),
      // A successful roommate match is a pair of different tenants who both hold
      // an approved or completed booking in the same property with overlapping
      // stays, i.e. they live or lived together.
      pool.query(
        `SELECT COUNT(*)::int AS successful_matches
         FROM (
           SELECT DISTINCT a.tenant_id AS tenant_a, b.tenant_id AS tenant_b
           FROM bookings a
           JOIN rooms ra ON ra.id = a.room_id
           JOIN bookings b ON b.tenant_id > a.tenant_id AND b.status IN ('approved', 'completed')
           JOIN rooms rb ON rb.id = b.room_id AND rb.property_id = ra.property_id
           WHERE a.status IN ('approved', 'completed')
             -- their stays overlap (a stay with no move-out date is still ongoing)
             AND (a.moved_out_on IS NULL OR a.moved_out_on >= b.move_in_date)
             AND (b.moved_out_on IS NULL OR b.moved_out_on >= a.move_in_date)
         ) pairs`
      )
    ]);

    const u = usersRes.rows[0];
    const p = propsRes.rows[0];
    const r = roomsRes.rows[0];
    const b = bookingsRes.rows[0];

    const occupancyRate = r.total_beds > 0 ? Math.round((r.occupied_beds / r.total_beds) * 100) : 0;
    const profileCompletionRate =
      u.profile_users > 0 ? Math.round((u.completed_profiles / u.profile_users) * 100) : 0;
    const bookingConversionRate =
      b.total_bookings > 0 ? Math.round((b.approved_bookings / b.total_bookings) * 100) : 0;

    return res.json({
      kpis: {
        total_users: u.total_users,
        verified_users: u.verified_users,
        profile_completion_rate: profileCompletionRate,
        completed_profiles: u.completed_profiles,
        profile_users: u.profile_users,
        monthly_active_users: u.monthly_active_users,
        successful_matches: matchesRes.rows[0].successful_matches,
        total_properties: p.total_properties,
        approved_properties: p.approved_properties,
        pending_properties: p.pending_properties,
        occupancy_rate: occupancyRate,
        total_bookings: b.total_bookings,
        booking_conversion_rate: bookingConversionRate
      }
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/demand", async (req, res, next) => {
  try {
    // Cities are grouped case-insensitively so "pune" and "Pune " count as one city.
    // Supply only counts approved properties; demand counts every booking request
    // and every tenant who set the city as their preferred city.
    const [cityRes, typeRes] = await Promise.all([
      pool.query(
        `WITH supply AS (
           SELECT LOWER(TRIM(p.city)) AS city_key,
                  MIN(TRIM(p.city)) AS city,
                  COUNT(DISTINCT p.id)::int AS listings,
                  COALESCE(SUM(r.capacity), 0)::int AS total_beds,
                  COALESCE(SUM(r.occupied_count), 0)::int AS occupied_beds
           FROM properties p
           LEFT JOIN rooms r ON r.property_id = p.id
           WHERE p.approval_status = 'approved'
           GROUP BY 1
         ),
         requests AS (
           SELECT LOWER(TRIM(p.city)) AS city_key,
                  MIN(TRIM(p.city)) AS city,
                  COUNT(*)::int AS requests_total,
                  COUNT(*) FILTER (WHERE b.created_at >= NOW() - INTERVAL '30 days')::int AS requests_30d,
                  COUNT(*) FILTER (WHERE b.status = 'pending')::int AS pending,
                  COUNT(*) FILTER (WHERE b.status IN ('approved', 'completed'))::int AS approved
           FROM bookings b
           JOIN rooms r ON r.id = b.room_id
           JOIN properties p ON p.id = r.property_id
           GROUP BY 1
         ),
         interest AS (
           SELECT LOWER(TRIM(rp.preferred_city)) AS city_key,
                  MIN(TRIM(rp.preferred_city)) AS city,
                  COUNT(*)::int AS interested_tenants
           FROM roommate_preferences rp
           JOIN users u ON u.id = rp.user_id AND u.role = 'tenant' AND u.is_active
           WHERE COALESCE(TRIM(rp.preferred_city), '') <> ''
           GROUP BY 1
         )
         SELECT COALESCE(s.city, rq.city, i.city) AS city,
                COALESCE(s.listings, 0) AS listings,
                COALESCE(s.total_beds, 0) AS total_beds,
                COALESCE(s.occupied_beds, 0) AS occupied_beds,
                COALESCE(rq.requests_total, 0) AS requests_total,
                COALESCE(rq.requests_30d, 0) AS requests_30d,
                COALESCE(rq.pending, 0) AS pending,
                COALESCE(rq.approved, 0) AS approved,
                COALESCE(i.interested_tenants, 0) AS interested_tenants
         FROM supply s
         FULL OUTER JOIN requests rq ON rq.city_key = s.city_key
         FULL OUTER JOIN interest i ON i.city_key = COALESCE(s.city_key, rq.city_key)`
      ),
      pool.query(
        `SELECT r.room_type,
                COALESCE(SUM(r.capacity), 0)::int AS total_beds,
                COALESCE(SUM(r.occupied_count), 0)::int AS occupied_beds,
                (SELECT COUNT(*)::int FROM bookings b JOIN rooms r2 ON r2.id = b.room_id
                  WHERE r2.room_type = r.room_type) AS requests_total
         FROM rooms r
         JOIN properties p ON p.id = r.property_id AND p.approval_status = 'approved'
         GROUP BY r.room_type
         ORDER BY r.room_type`
      )
    ]);

    const cities = cityRes.rows
      .map((row) => {
        const openBeds = Math.max(0, row.total_beds - row.occupied_beds);
        return {
          ...row,
          open_beds: openBeds,
          occupancy_rate:
            row.total_beds > 0 ? Math.round((row.occupied_beds / row.total_beds) * 100) : 0,
          demand_level: demandLevel(row.requests_30d, openBeds)
        };
      })
      .sort((a, b) => b.requests_30d - a.requests_30d || b.requests_total - a.requests_total || a.city.localeCompare(b.city));

    const roomTypes = typeRes.rows.map((row) => ({
      ...row,
      occupancy_rate:
        row.total_beds > 0 ? Math.round((row.occupied_beds / row.total_beds) * 100) : 0
    }));

    return res.json({ cities, room_types: roomTypes });
  } catch (err) {
    return next(err);
  }
});

router.get("/users", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, phone, gender, occupation, verification_status, id_document_url, is_active, created_at,
              EXISTS (SELECT 1 FROM id_documents d WHERE d.user_id = users.id) AS has_id_document
       FROM users
       ORDER BY created_at DESC`
    );
    return res.json({ users: result.rows });
  } catch (err) {
    return next(err);
  }
});

// The uploaded ID itself. Always a download, so a file can't run as a page here.
router.get("/users/:id/document", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT mime_type, content FROM id_documents WHERE user_id = $1",
      [req.params.id]
    );
    const doc = result.rows[0];
    if (!doc) return res.status(404).json({ message: "No ID document uploaded" });
    res.set({
      "Content-Type": doc.mime_type,
      "Content-Disposition": "attachment",
      "Cache-Control": "no-store"
    });
    return res.send(decryptDocument(doc.content));
  } catch (err) {
    return next(err);
  }
});

router.patch("/users/:id/verify", async (req, res, next) => {
  try {
    const { verification_status } = req.body;
    if (!["verified", "rejected", "pending", "unverified"].includes(verification_status)) {
      return res.status(400).json({ message: "Invalid verification status" });
    }
    const result = await pool.query(
      // The old status comes back too, so clicking twice doesn't notify twice.
      `WITH previous AS (
         SELECT id, verification_status FROM users WHERE id = $2 FOR UPDATE
       )
       UPDATE users u
       SET verification_status = $1
       FROM previous
       WHERE u.id = previous.id
       RETURNING u.id, u.name, u.email, u.role, u.verification_status,
                 previous.verification_status AS previous_status`,
      [verification_status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    const { previous_status, ...user } = result.rows[0];
    if (previous_status !== user.verification_status) {
      await notifyVerification(user.id, user.verification_status);
    }
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

router.patch("/users/:id/status", async (req, res, next) => {
  try {
    const { is_active } = req.body;
    const result = await pool.query(
      `UPDATE users
       SET is_active = $1
       WHERE id = $2
       RETURNING id, name, email, role, is_active`,
      [Boolean(is_active), req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get("/properties", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.*, u.name AS owner_name, u.email AS owner_email,
              u.verification_status AS owner_verification,
              COALESCE((SELECT json_agg(r ORDER BY r.id) FROM rooms r WHERE r.property_id = p.id), '[]'::json) AS rooms,
              COALESCE((SELECT json_agg(a.name ORDER BY a.name) FROM property_amenities pa
                        JOIN amenities a ON a.id = pa.amenity_id WHERE pa.property_id = p.id), '[]'::json) AS amenities
       FROM properties p
       JOIN users u ON u.id = p.owner_id
       ORDER BY p.approval_status = 'pending' DESC, p.created_at DESC`
    );
    return res.json({ properties: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch("/properties/:id/approval", async (req, res, next) => {
  try {
    const { approval_status } = req.body;
    if (!["approved", "rejected", "pending"].includes(approval_status)) {
      return res.status(400).json({ message: "Invalid approval status" });
    }
    const result = await pool.query(
      `WITH previous AS (
         SELECT id, approval_status FROM properties WHERE id = $2 FOR UPDATE
       )
       UPDATE properties p
       SET approval_status = $1
       FROM previous
       WHERE p.id = previous.id
       RETURNING p.*, previous.approval_status AS previous_status`,
      [approval_status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Property not found" });
    }
    const { previous_status, ...property } = result.rows[0];
    if (previous_status !== property.approval_status) await notifyListingDecision(property);
    return res.json({ property });
  } catch (err) {
    return next(err);
  }
});

// Categories are plain labels on amenities: a new one starts when an amenity
// uses it, and renaming one to an existing name merges the two.
const cleanCategory = (value) => String(value ?? "").trim().toLowerCase();

router.patch("/amenity-categories", async (req, res, next) => {
  try {
    const from = cleanCategory(req.body.from);
    const to = cleanCategory(req.body.to);
    if (!from || !to) {
      return res.status(400).json({ message: "Current and new category names are required" });
    }
    const result = await pool.query("UPDATE amenities SET category = $2 WHERE LOWER(category) = $1", [from, to]);
    return res.json({ updated: result.rowCount ?? result.affectedRows });
  } catch (err) {
    return next(err);
  }
});

router.get("/amenities", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT * FROM amenities ORDER BY category, name");
    return res.json({ amenities: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post("/amenities", async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const category = cleanCategory(req.body.category ?? "essentials");
    if (!name || !category) {
      return res.status(400).json({ message: "Amenity name and category are required" });
    }
    const existing = await pool.query("SELECT 1 FROM amenities WHERE LOWER(name) = LOWER($1)", [name]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: `"${name}" is already on the list` });
    }
    const result = await pool.query(
      "INSERT INTO amenities (name, category) VALUES ($1, $2) RETURNING *",
      [name, category]
    );
    return res.status(201).json({ amenity: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete("/amenities/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM amenities WHERE id = $1", [req.params.id]);
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.get("/complaints", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT c.*, u.name AS reporter_name, u.email AS reporter_email, p.name AS property_name
       FROM complaints c
       JOIN users u ON u.id = c.reporter_id
       LEFT JOIN properties p ON p.id = c.property_id
       ORDER BY c.created_at DESC`
    );
    return res.json({ complaints: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch("/complaints/:id", async (req, res, next) => {
  try {
    const { status, admin_notes } = req.body;
    if (status && !["open", "in_review", "resolved"].includes(status)) {
      return res.status(400).json({ message: "Invalid complaint status" });
    }
    const result = await pool.query(
      `UPDATE complaints
       SET status = COALESCE($1, status),
           admin_notes = COALESCE($2, admin_notes)
       WHERE id = $3
       RETURNING *`,
      [status, admin_notes, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Complaint not found" });
    }
    return res.json({ complaint: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;
