import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/db/pool.js", () => import("./helpers/testDb.js"));
vi.stubEnv("BREVO_API_KEY", "");
vi.spyOn(console, "log").mockImplementation(() => {});

const { default: app } = await import("../src/app.js");
const { default: pool } = await import("./helpers/testDb.js");
const { signToken } = await import("../src/middleware/auth.js");
const { calculateCompatibility } = await import("../src/utils/compatibility.js");

let seq = 0;
const rows = async (sql, params) => (await pool.query(sql, params)).rows;

async function user(role, gender = null) {
  seq += 1;
  const [u] = await rows(
    `INSERT INTO users (name, email, password_hash, role, gender, email_verified_at)
     VALUES ($1, $2, 'x', $3, $4, NOW()) RETURNING id, email, role`,
    [`User ${seq}`, `r${seq}@coliving.test`, role, gender]
  );
  return { ...u, token: signToken(u) };
}

async function listing(owner, { status = "approved", gender = "coed", rooms = [{}] } = {}) {
  seq += 1;
  const [p] = await rows(
    `INSERT INTO properties (owner_id, name, address, city, gender_preference, approval_status)
     VALUES ($1, $2, 'Road 1', 'Pune', $3, $4) RETURNING *`,
    [owner.id, `House ${seq}`, gender, status]
  );
  p.rooms = [];
  for (const r of rooms) {
    const [room] = await rows(
      `INSERT INTO rooms (property_id, title, room_type, rent_monthly, capacity, available_from)
       VALUES ($1, 'Room', $2, $3, $4, CURRENT_DATE + $5::int) RETURNING *`,
      [p.id, r.type || "shared", r.rent || 5000, r.capacity || 1, r.inDays || 0]
    );
    p.rooms.push(room);
  }
  return p;
}

const call = (method, path, who, body) => {
  const req = request(app)[method](`/api${path}`);
  if (who) req.set("Authorization", `Bearer ${who.token}`);
  return body === undefined ? req : req.send(body);
};
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const book = (who, room, date = day(1)) =>
  call("post", "/bookings", who, { room_id: room.id, move_in_date: date });

let owner, admin;
beforeEach(async () => {
  owner = await user("owner");
  admin = await user("admin");
});

describe("account access", () => {
  it("cuts off a deactivated user's open session at once", async () => {
    const tenant = await user("tenant");
    const { rooms } = await listing(owner);
    expect((await call("get", "/auth/me", tenant)).status).toBe(200);
    await call("patch", `/admin/users/${tenant.id}/status`, admin, { is_active: false });
    expect((await call("get", "/auth/me", tenant)).status).toBe(401);
    expect((await book(tenant, rooms[0])).status).toBe(401);
  });
});

describe("listing review", () => {
  it.each(["pending", "rejected"])("shows a %s listing only to its owner and admins", async (status) => {
    const p = await listing(owner, { status });
    const path = `/properties/${p.id}`;
    expect((await call("get", path)).status).toBe(404);
    expect((await call("get", path, await user("tenant"))).status).toBe(404);
    expect((await call("get", path, await user("owner"))).status).toBe(404);
    expect((await call("get", path, owner)).status).toBe(200);
    expect((await call("get", path, admin)).status).toBe(200);
  });

  it("sends an approved listing back for review when its owner changes the address", async () => {
    const p = await listing(owner);
    const res = await call("put", `/properties/${p.id}`, owner, { address: "Somewhere else" });
    expect(res.body).toMatchObject({ sent_for_review: true, property: { approval_status: "pending" } });
  });

  it("keeps approval when nothing reviewed changed, or an admin makes the edit", async () => {
    const p = await listing(owner);
    const same = await call("put", `/properties/${p.id}`, owner, {
      name: p.name, address: p.address, city: p.city, description: "", house_rules: "No smoking"
    });
    expect(same.body.property.approval_status).toBe("approved");
    const byAdmin = await call("put", `/properties/${p.id}`, admin, { name: "Fixed typo" });
    expect(byAdmin.body.property.approval_status).toBe("approved");
  });

  it("resubmits a rejected listing when its owner saves it", async () => {
    const p = await listing(owner, { status: "rejected" });
    const res = await call("put", `/properties/${p.id}`, owner, { house_rules: "Added" });
    expect(res.body.property.approval_status).toBe("pending");
  });

  it("tells the owner the decision once, and shows admins the rooms", async () => {
    const p = await listing(owner, { status: "pending" });
    const list = await call("get", "/admin/properties", admin);
    expect(list.body.properties.find((x) => x.id === p.id).rooms).toHaveLength(1);
    for (let i = 0; i < 2; i += 1) {
      await call("patch", `/admin/properties/${p.id}/approval`, admin, { approval_status: "approved" });
    }
    const bell = await call("get", "/notifications", owner);
    expect(bell.body.notifications.map((n) => n.type)).toEqual(["listing_approved"]);
  });
});

describe("filters", () => {
  it("matches room type and budget on the same room", async () => {
    const p = await listing(owner, { rooms: [{ type: "shared", rent: 3000 }, { type: "private", rent: 9000 }] });
    const ids = async (query) => (await call("get", `/properties?${query}`)).body.properties.map((x) => x.id);
    expect(await ids("roomType=private&maxBudget=4000")).not.toContain(p.id);
    expect(await ids("roomType=private&maxBudget=9000")).toContain(p.id);
    expect(await ids("roomType=shared&maxBudget=4000")).toContain(p.id);
  });
});

describe("booking rules", () => {
  it("refuses past dates and dates before the room is available", async () => {
    const tenant = await user("tenant");
    const { rooms } = await listing(owner, { rooms: [{ inDays: 30 }] });
    expect((await book(tenant, rooms[0], "2020-01-01")).body.message).toContain("past");
    expect((await book(tenant, rooms[0], day(5))).body.message).toContain("available from");
    expect((await book(tenant, rooms[0], day(40))).status).toBe(201);
  });

  it("holds single-gender properties to their rule", async () => {
    const { rooms } = await listing(owner, { gender: "female" });
    expect((await book(await user("tenant", "male"), rooms[0])).status).toBe(403);
    expect((await book(await user("tenant"), rooms[0])).body.message).toContain("Add your gender");
    expect((await book(await user("tenant", "female"), rooms[0])).status).toBe(201);
  });

  it("keeps a paused room paused when a tenant cancels, and reopens a full one", async () => {
    const tenant = await user("tenant");
    const { rooms } = await listing(owner, { rooms: [{ capacity: 2 }, { capacity: 1 }] });
    for (const [room, paused] of [[rooms[0], true], [rooms[1], false]]) {
      const id = (await book(tenant, room)).body.booking.id;
      await call("patch", `/bookings/${id}/status`, owner, { status: "approved" });
      if (paused) await call("put", `/properties/rooms/${room.id}`, owner, { is_available: false });
      await call("patch", `/bookings/${id}/status`, tenant, { status: "cancelled" });
      const [after] = await rows("SELECT is_available, occupied_count FROM rooms WHERE id = $1", [room.id]);
      expect(after).toEqual({ is_available: !paused, occupied_count: 0 });
    }
  });
});

describe("ID documents", () => {
  const pdf = Buffer.from("%PDF-1.4 my passport number");
  const upload = (who, body, type = "application/pdf") =>
    request(app).post("/api/profiles/verify").set("Authorization", `Bearer ${who.token}`)
      .set("Content-Type", type).send(body);

  it("stores the file encrypted and gives it back to admins only", async () => {
    const tenant = await user("tenant");
    const res = await upload(tenant, pdf);
    expect(res.body.user.verification_status).toBe("pending");

    const [doc] = await rows("SELECT content FROM id_documents WHERE user_id = $1", [tenant.id]);
    expect(Buffer.from(doc.content).includes("passport")).toBe(false);

    const path = `/admin/users/${tenant.id}/document`;
    const file = await call("get", path, admin).responseType("blob");
    expect(file.body.equals(pdf)).toBe(true);
    expect(file.headers["content-disposition"]).toBe("attachment");
    expect((await call("get", path, tenant)).status).toBe(403);
    expect((await call("get", path, owner)).status).toBe(403);
  });

  it("refuses other files, even when they claim to be a PDF, and files over 5 MB", async () => {
    const tenant = await user("tenant");
    expect((await upload(tenant, Buffer.from("<html>"))).status).toBe(400);
    expect((await call("post", "/profiles/verify", tenant, { id_document_url: "ref" })).status).toBe(400);
    expect((await upload(tenant, Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
  });
});

describe("amenity categories", () => {
  it("adds a new category, explains duplicates, and renames", async () => {
    const add = (name, category) => call("post", "/admin/amenities", admin, { name, category });
    expect((await add("Gym", "Fitness")).body.amenity.category).toBe("fitness");
    const again = await add("gym", "fitness");
    expect(again.status).toBe(409);
    expect(again.body.message).toContain("already on the list");
    await call("patch", "/admin/amenity-categories", admin, { from: "fitness", to: "Wellness" });
    const list = await call("get", "/properties/amenities/list");
    expect(list.body.amenities.find((a) => a.name === "Gym").category).toBe("wellness");
  });
});

describe("input and scoring", () => {
  it("answers bad values with 400, not 500", async () => {
    const tenant = await user("tenant");
    expect((await call("put", "/profiles/me", tenant, { gender: "zzz" })).status).toBe(400);
    expect((await call("get", "/properties/abc")).status).toBe(400);
    expect((await call("get", "/properties?minBudget=abc")).status).toBe(400);
    expect((await call("put", "/profiles/preferences", tenant, { budget_min: 9, budget_max: 1 })).status).toBe(400);
  });

  it("lowers the score when a gender preference isn't met", () => {
    const base = { preferred_city: "Pune", budget_min: 1, budget_max: 9 };
    const wantsWomen = { ...base, gender: "female", gender_preference: "female" };
    expect(calculateCompatibility(wantsWomen, { ...base, gender: "female" }).score).toBe(100);
    const mismatch = calculateCompatibility(wantsWomen, { ...base, gender: "male" });
    expect(mismatch.score).toBeLessThan(100);
    expect(mismatch.highlights[0]).toBe("Outside a gender preference");
  });
});
