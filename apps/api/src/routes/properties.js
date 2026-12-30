import { Router } from "express";
import pool from "../db/pool.js";
import { authenticate, authorize, optionalAuth } from "../middleware/auth.js";
import { calculateCompatibility } from "../utils/compatibility.js";

const router = Router();

router.get("/amenities/list", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name, category FROM amenities ORDER BY category, name"
    );
    return res.json({ amenities: result.rows });
  } catch (err) {
    return next(err);
  }
});

// Live figures for the home page.
router.get("/stats", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(DISTINCT p.id)::int AS listings,
              COUNT(DISTINCT LOWER(TRIM(p.city)))::int AS cities,
              COUNT(DISTINCT p.owner_id) FILTER (WHERE u.verification_status = 'verified')::int AS verified_hosts,
              COALESCE(SUM(r.capacity - r.occupied_count) FILTER (WHERE r.is_available), 0)::int AS open_beds
       FROM properties p
       JOIN users u ON u.id = p.owner_id
       LEFT JOIN rooms r ON r.property_id = p.id
       WHERE p.approval_status = 'approved'`
    );
    return res.json({ stats: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const { q, city, minBudget, maxBudget, roomType, gender, amenity } = req.query;

    const params = [];
    const conditions = ["p.approval_status = 'approved'"];

    if (q && q.trim()) {
      params.push(`%${q.trim()}%`);
      conditions.push(
        `(p.name ILIKE $${params.length} OR p.address ILIKE $${params.length} OR p.city ILIKE $${params.length})`
      );
    }
    if (city && city.trim()) {
      params.push(`%${city.trim()}%`);
      conditions.push(`p.city ILIKE $${params.length}`);
    }
    if (gender && gender !== "all") {
      params.push(gender);
      conditions.push(`p.gender_preference = $${params.length}`);
    }
    // Room type and both budget bounds must hold for the same bookable room.
    // Otherwise a property with a cheap shared room and an expensive private one
    // would match "private, cheap", which neither room is.
    const roomConditions = [];
    if (roomType && roomType !== "all") {
      params.push(roomType);
      roomConditions.push(`r.room_type = $${params.length}`);
    }
    if (minBudget) {
      params.push(Number(minBudget));
      roomConditions.push(`r.rent_monthly >= $${params.length}`);
    }
    if (maxBudget) {
      params.push(Number(maxBudget));
      roomConditions.push(`r.rent_monthly <= $${params.length}`);
    }
    if (roomConditions.length > 0) {
      conditions.push(
        `EXISTS (SELECT 1 FROM rooms r WHERE r.property_id = p.id AND r.is_available = TRUE AND ${roomConditions.join(" AND ")})`
      );
    }
    if (amenity) {
      params.push(amenity.trim());
      conditions.push(
        `EXISTS (
          SELECT 1 FROM property_amenities pa
          JOIN amenities a ON a.id = pa.amenity_id
          WHERE pa.property_id = p.id AND a.name ILIKE $${params.length}
        )`
      );
    }

    const result = await pool.query(
      `SELECT p.*,
              u.name AS owner_name,
              u.verification_status AS owner_verification,
              COALESCE(
                (SELECT MIN(r.rent_monthly) FROM rooms r WHERE r.property_id = p.id AND r.is_available = TRUE),
                0
              ) AS starting_rent,
              COALESCE(
                (SELECT SUM(r.capacity - r.occupied_count) FROM rooms r WHERE r.property_id = p.id AND r.is_available = TRUE),
                0
              )::int AS available_beds,
              COALESCE(
                (SELECT json_agg(a.name ORDER BY a.name)
                 FROM property_amenities pa
                 JOIN amenities a ON a.id = pa.amenity_id
                 WHERE pa.property_id = p.id),
                '[]'::json
              ) AS amenities
       FROM properties p
       JOIN users u ON u.id = p.owner_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY p.created_at DESC`,
      params
    );

    return res.json({ properties: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get("/owner/mine", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  try {
    const propsRes = await pool.query(
      `SELECT p.*,
              COALESCE(
                (SELECT json_agg(r ORDER BY r.id) FROM rooms r WHERE r.property_id = p.id),
                '[]'::json
              ) AS rooms,
              COALESCE(
                (SELECT json_agg(a.id) FROM property_amenities pa JOIN amenities a ON a.id = pa.amenity_id WHERE pa.property_id = p.id),
                '[]'::json
              ) AS amenity_ids
       FROM properties p
       WHERE p.owner_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );

    return res.json({ properties: propsRes.rows });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const propRes = await pool.query(
      `SELECT p.*,
              u.name AS owner_name,
              u.verification_status AS owner_verification
       FROM properties p
       JOIN users u ON u.id = p.owner_id
       WHERE p.id = $1`,
      [req.params.id]
    );

    // Only the owner and admins can open a listing that isn't approved. Everyone
    // else gets the same answer as for a listing that doesn't exist.
    const property = propRes.rows[0];
    const canPreview = req.user && (req.user.role === "admin" || req.user.id === property?.owner_id);
    if (!property || (property.approval_status !== "approved" && !canPreview)) {
      return res.status(404).json({ message: "Property not found" });
    }

    const roomsRes = await pool.query(
      "SELECT * FROM rooms WHERE property_id = $1 ORDER BY rent_monthly ASC",
      [req.params.id]
    );

    const amenitiesRes = await pool.query(
      `SELECT a.id, a.name, a.category
       FROM property_amenities pa
       JOIN amenities a ON a.id = pa.amenity_id
       WHERE pa.property_id = $1
       ORDER BY a.name`,
      [req.params.id]
    );

    const residentsRes = await pool.query(
      `SELECT DISTINCT u.id, u.name, u.occupation, u.gender, u.verification_status,
              rp.id IS NOT NULL AS has_preferences,
              rp.budget_min, rp.budget_max, rp.preferred_city, rp.gender_preference, rp.sleep_schedule,
              rp.cleanliness_level, rp.smoking, rp.pets, rp.work_from_home, rp.guests_policy
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN users u ON u.id = b.tenant_id
       LEFT JOIN roommate_preferences rp ON rp.user_id = u.id
       WHERE r.property_id = $1 AND b.status = 'approved'`,
      [req.params.id]
    );

    // Logged-in tenants see how well they match each current roommate (the
    // "check roommate compatibility" step before booking). Scores need
    // preferences on both sides; otherwise the score is left out.
    let myPrefs = null;
    const isTenant = req.user?.role === "tenant";
    if (isTenant) {
      const prefRes = await pool.query(
        `SELECT rp.*, u.gender FROM roommate_preferences rp
         JOIN users u ON u.id = rp.user_id WHERE rp.user_id = $1`,
        [req.user.id]
      );
      myPrefs = prefRes.rows[0] || null;
    }

    const residents = residentsRes.rows.map((row) => {
      const resident = {
        id: row.id,
        name: row.name,
        occupation: row.occupation,
        gender: row.gender,
        verification_status: row.verification_status,
        sleep_schedule: row.sleep_schedule,
        cleanliness_level: row.cleanliness_level,
        is_you: isTenant && row.id === req.user.id,
        compatibility_score: null,
        compatibility_highlights: []
      };
      if (myPrefs && row.has_preferences && !resident.is_you) {
        const match = calculateCompatibility(myPrefs, row);
        resident.compatibility_score = match.score;
        resident.compatibility_highlights = match.highlights;
      }
      return resident;
    });

    return res.json({
      property,
      rooms: roomsRes.rows,
      amenities: amenitiesRes.rows,
      current_residents: residents,
      viewer_has_preferences: isTenant ? Boolean(myPrefs) : null
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  try {
    const {
      name,
      description,
      address,
      city,
      gender_preference = "coed",
      house_rules,
      amenity_ids = []
    } = req.body;

    if (!name || !address || !city) {
      return res.status(400).json({ message: "Name, address, and city are required" });
    }

    const propRes = await pool.query(
      `INSERT INTO properties (owner_id, name, description, address, city, gender_preference, house_rules)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [req.user.id, name.trim(), description || "", address.trim(), city.trim(), gender_preference, house_rules || ""]
    );

    const property = propRes.rows[0];
    for (const amenityId of amenity_ids) {
      await pool.query(
        "INSERT INTO property_amenities (property_id, amenity_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [property.id, amenityId]
      );
    }

    return res.status(201).json({ property });
  } catch (err) {
    return next(err);
  }
});

router.put("/:id", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  try {
    const { name, description, address, city, gender_preference, house_rules, amenity_ids } = req.body;

    const existing = await pool.query("SELECT * FROM properties WHERE id = $1", [req.params.id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Property not found" });
    }
    if (req.user.role !== "admin" && existing.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ message: "You do not own this property" });
    }

    // An admin approved what the listing said at the time. When its owner changes
    // what it is, where it is or who it's for, or edits a rejected listing, it
    // goes back for review. Admin edits don't need one.
    const current = existing.rows[0];
    const reviewed = { name, description, address, city, gender_preference };
    const changed = Object.entries(reviewed).some(
      ([key, value]) => value !== undefined && value !== null && String(value).trim() !== String(current[key] ?? "").trim()
    );
    const needsReview =
      req.user.role !== "admin" &&
      (current.approval_status === "rejected" || (current.approval_status === "approved" && changed));

    const updated = await pool.query(
      `UPDATE properties
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           address = COALESCE($3, address),
           city = COALESCE($4, city),
           gender_preference = COALESCE($5, gender_preference),
           house_rules = COALESCE($6, house_rules),
           approval_status = CASE WHEN $8::boolean THEN 'pending' ELSE approval_status END
       WHERE id = $7
       RETURNING *`,
      [name, description, address, city, gender_preference, house_rules, req.params.id, needsReview]
    );

    if (Array.isArray(amenity_ids)) {
      await pool.query("DELETE FROM property_amenities WHERE property_id = $1", [req.params.id]);
      for (const amenityId of amenity_ids) {
        await pool.query(
          "INSERT INTO property_amenities (property_id, amenity_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [req.params.id, amenityId]
        );
      }
    }

    return res.json({ property: updated.rows[0], sent_for_review: needsReview });
  } catch (err) {
    return next(err);
  }
});

router.post("/:id/rooms", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  try {
    const {
      title,
      room_type = "shared",
      rent_monthly,
      deposit_amount = 0,
      capacity = 1,
      available_from
    } = req.body;

    const existing = await pool.query("SELECT owner_id FROM properties WHERE id = $1", [req.params.id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Property not found" });
    }
    if (req.user.role !== "admin" && existing.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ message: "You do not own this property" });
    }

    if (!title || !rent_monthly) {
      return res.status(400).json({ message: "Room title and monthly rent are required" });
    }

    const roomRes = await pool.query(
      `INSERT INTO rooms (property_id, title, room_type, rent_monthly, deposit_amount, capacity, available_from)
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::date, CURRENT_DATE))
       RETURNING *`,
      [req.params.id, title.trim(), room_type, Number(rent_monthly), Number(deposit_amount), Number(capacity), available_from || null]
    );

    return res.status(201).json({ room: roomRes.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.put("/rooms/:roomId", authenticate, authorize("owner", "admin"), async (req, res, next) => {
  try {
    const { title, room_type, rent_monthly, deposit_amount, capacity, available_from, is_available } = req.body;

    const check = await pool.query(
      `SELECT p.owner_id, r.occupied_count
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       WHERE r.id = $1`,
      [req.params.roomId]
    );
    if (check.rows.length === 0) {
      return res.status(404).json({ message: "Room not found" });
    }
    if (req.user.role !== "admin" && check.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ message: "You do not own this room" });
    }
    if (capacity !== undefined && Number(capacity) < check.rows[0].occupied_count) {
      return res.status(400).json({
        message: `Capacity cannot be lower than the ${check.rows[0].occupied_count} current tenant(s)`
      });
    }

    const updated = await pool.query(
      `UPDATE rooms
       SET title = COALESCE($1, title),
           room_type = COALESCE($2, room_type),
           rent_monthly = COALESCE($3, rent_monthly),
           deposit_amount = COALESCE($4, deposit_amount),
           capacity = COALESCE($5, capacity),
           available_from = COALESCE($6::date, available_from),
           is_available = CASE
             WHEN occupied_count >= COALESCE($5, capacity) THEN FALSE
             ELSE COALESCE($7, is_available)
           END
       WHERE id = $8
       RETURNING *`,
      [title, room_type, rent_monthly, deposit_amount, capacity, available_from, is_available, req.params.roomId]
    );

    return res.json({ room: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;
