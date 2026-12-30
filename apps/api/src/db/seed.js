import "../config/env.js";
import bcrypt from "bcryptjs";
import pool from "./pool.js";

async function seed() {
  const existing = await pool.query("SELECT COUNT(*)::int AS count FROM users");
  if (existing.rows[0].count > 0) {
    console.log("Database already seeded. Skipping.");
    return;
  }

  const passwordHash = await bcrypt.hash("Password@123", 10);

  // Demo accounts are created already email-verified so they can sign in directly.
  const userRes = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, phone, gender, occupation, bio, verification_status)
     VALUES
       ('Platform Admin', 'admin@coliving.local', $1, 'admin', '+91-9000000001', 'other', 'professional', 'Platform administrator', 'verified'),
       ('Arjun Kapoor', 'arjun.owner@coliving.local', $1, 'owner', '+91-9000000002', 'male', 'professional', 'Co-living host managing 2 properties in Bengaluru.', 'verified'),
       ('Meera Nair', 'meera.owner@coliving.local', $1, 'owner', '+91-9000000003', 'female', 'professional', 'Verified host focused on student-friendly spaces.', 'verified'),
       ('Ananya Verma', 'ananya@coliving.local', $1, 'tenant', '+91-9000000004', 'female', 'professional', 'Product designer working hybrid, loves quiet mornings and clean common areas.', 'verified'),
       ('Rohan Mehta', 'rohan@coliving.local', $1, 'tenant', '+91-9000000005', 'male', 'professional', 'Software engineer, mostly WFH, enjoys cooking on weekends.', 'verified'),
       ('Sara Khan', 'sara@coliving.local', $1, 'tenant', '+91-9000000006', 'female', 'student', 'Masters student looking for a calm shared room near transit.', 'pending'),
       ('Kabir Sharma', 'kabir@coliving.local', $1, 'tenant', '+91-9000000007', 'male', 'student', 'Final-year CS student, night owl, tidy and friendly.', 'verified')
     RETURNING id, email, role`,
    [passwordHash]
  );
  await pool.query("UPDATE users SET email_verified_at = NOW() WHERE email_verified_at IS NULL");

  const byEmail = Object.fromEntries(userRes.rows.map((u) => [u.email, u.id]));

  await pool.query(
    `INSERT INTO roommate_preferences
      (user_id, budget_min, budget_max, preferred_city, preferred_room_type, gender_preference, sleep_schedule, cleanliness_level, smoking, pets, work_from_home, guests_policy)
     VALUES
      ($1, 7000, 12000, 'Bengaluru', 'shared', 'female', 'early_bird', 5, FALSE, FALSE, TRUE, 'rarely'),
      ($2, 6000, 11000, 'Bengaluru', 'shared', 'any', 'early_bird', 4, FALSE, FALSE, TRUE, 'occasional'),
      ($3, 5000, 9500, 'Bengaluru', 'shared', 'female', 'flexible', 4, FALSE, TRUE, FALSE, 'rarely'),
      ($4, 5000, 10000, 'Pune', 'private', 'male', 'night_owl', 3, FALSE, FALSE, FALSE, 'often')`,
    [
      byEmail["ananya@coliving.local"],
      byEmail["rohan@coliving.local"],
      byEmail["sara@coliving.local"],
      byEmail["kabir@coliving.local"]
    ]
  );

  const amenityRes = await pool.query(
    `INSERT INTO amenities (name, category)
     VALUES
       ('High-Speed WiFi', 'connectivity'),
       ('Laundry', 'essentials'),
       ('Air Conditioning', 'essentials'),
       ('Meals Included', 'lifestyle'),
       ('Power Backup', 'essentials'),
       ('24/7 CCTV', 'safety'),
       ('Two-Wheeler Parking', 'lifestyle'),
       ('Study Desk', 'essentials'),
       ('Shared Kitchen', 'lifestyle')
     RETURNING id, name`
  );

  const amenityId = Object.fromEntries(amenityRes.rows.map((a) => [a.name, a.id]));

  const propRes = await pool.query(
    `INSERT INTO properties (owner_id, name, description, address, city, gender_preference, house_rules, approval_status)
     VALUES
       ($1, 'Maple Residency', 'Bright co-living apartments close to metro and tech parks with high-speed fiber and weekly housekeeping.', '14th Cross, Koramangala 4th Block', 'Bengaluru', 'coed', 'Quiet hours after 11 PM. No smoking indoors.', 'approved'),
       ($1, 'Studio 42 Loft', 'Modern shared suites designed for remote professionals and grad students.', '100 Feet Road, Indiranagar', 'Bengaluru', 'female', 'No pets. Visitors allowed until 9 PM.', 'approved'),
       ($2, 'Oakwood Student House', 'Safe, budget-friendly shared rooms near university campus with study lounge.', 'FC Road, Shivajinagar', 'Pune', 'male', 'Keep common kitchen clean after use.', 'approved')
     RETURNING id, name`,
    [byEmail["arjun.owner@coliving.local"], byEmail["meera.owner@coliving.local"]]
  );

  const propId = Object.fromEntries(propRes.rows.map((p) => [p.name, p.id]));

  const propAmenityPairs = [
    [propId["Maple Residency"], amenityId["High-Speed WiFi"]],
    [propId["Maple Residency"], amenityId["Laundry"]],
    [propId["Maple Residency"], amenityId["24/7 CCTV"]],
    [propId["Maple Residency"], amenityId["Shared Kitchen"]],
    [propId["Studio 42 Loft"], amenityId["High-Speed WiFi"]],
    [propId["Studio 42 Loft"], amenityId["Air Conditioning"]],
    [propId["Studio 42 Loft"], amenityId["Power Backup"]],
    [propId["Studio 42 Loft"], amenityId["Study Desk"]],
    [propId["Oakwood Student House"], amenityId["High-Speed WiFi"]],
    [propId["Oakwood Student House"], amenityId["Meals Included"]],
    [propId["Oakwood Student House"], amenityId["24/7 CCTV"]],
    [propId["Oakwood Student House"], amenityId["Two-Wheeler Parking"]]
  ];

  for (const [pId, aId] of propAmenityPairs) {
    await pool.query(
      "INSERT INTO property_amenities (property_id, amenity_id) VALUES ($1, $2)",
      [pId, aId]
    );
  }

  const roomRes = await pool.query(
    `INSERT INTO rooms (property_id, title, room_type, rent_monthly, deposit_amount, capacity, occupied_count, available_from, is_available)
     VALUES
       ($1, 'Twin Sharing Balcony Room', 'shared', 8500, 17000, 2, 1, CURRENT_DATE, TRUE),
       ($1, 'Private Studio Suite', 'private', 14500, 29000, 1, 0, CURRENT_DATE, TRUE),
       ($2, '2-Bed Ergonomic Loft', 'shared', 9500, 19000, 2, 0, CURRENT_DATE, TRUE),
       ($3, '3-Bed Campus Shared Room', 'shared', 6000, 12000, 3, 1, CURRENT_DATE, TRUE)
     RETURNING id, title`,
    [propId["Maple Residency"], propId["Studio 42 Loft"], propId["Oakwood Student House"]]
  );

  const roomId = Object.fromEntries(roomRes.rows.map((r) => [r.title, r.id]));

  await pool.query(
    `INSERT INTO bookings (room_id, tenant_id, move_in_date, status, message)
     VALUES
       ($1, $3, CURRENT_DATE + INTERVAL '5 days', 'approved', 'Looking forward to moving in next week.'),
       ($5, $6, CURRENT_DATE, 'approved', 'Close to my campus, happy to share.'),
       ($2, $4, CURRENT_DATE + INTERVAL '10 days', 'pending', 'Hi, I work nearby and would love to book the shared loft.')`,
    [
      roomId["Twin Sharing Balcony Room"],
      roomId["2-Bed Ergonomic Loft"],
      byEmail["rohan@coliving.local"],
      byEmail["ananya@coliving.local"],
      roomId["3-Bed Campus Shared Room"],
      byEmail["kabir@coliving.local"]
    ]
  );

  await pool.query(
    `INSERT INTO complaints (reporter_id, property_id, subject, description, status)
     VALUES
       ($1, $2, 'WiFi router reset needed on 2nd floor', 'Connection drops briefly around 8 PM.', 'open')`,
    [byEmail["rohan@coliving.local"], propId["Maple Residency"]]
  );

  console.log("Seed data inserted successfully.");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
