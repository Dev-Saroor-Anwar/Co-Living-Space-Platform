import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import pool from "../src/db/pool.js";
import { signToken } from "../src/middleware/auth.js";

// The database is the only thing replaced here: these tests run without one.
// Each user row starts with `previousStatus`, and every saved notification is
// collected in `saved`.
function fakeDatabase({ previousStatus, failNotifications = false }) {
  const saved = [];
  vi.spyOn(pool, "query").mockImplementation(async (sql, params) => {
    if (sql.includes("INSERT INTO notifications")) {
      if (failNotifications) throw new Error("notifications table is down");
      const [userId, type, title, body, link] = params;
      saved.push({ userId, type, title, body, link });
      return { rows: [{ id: saved.length }] };
    }
    if (sql.includes("SET verification_status")) {
      if (Number(params[1]) !== 11) return { rows: [] };
      return {
        rows: [
          {
            id: 11,
            name: "Asha",
            email: "asha@coliving-mail.in",
            role: "tenant",
            verification_status: params[0],
            previous_status: previousStatus
          }
        ]
      };
    }
    if (sql.includes("SELECT role, is_active")) {
      return { rows: [{ role: "admin", is_active: true }] };
    }
    if (sql.includes("SELECT name, email, is_active")) {
      return { rows: [{ name: "Asha", email: "asha@coliving-mail.in", is_active: true }] };
    }
    return { rows: [] };
  });
  return saved;
}

const adminToken = signToken({ id: 1, email: "admin@coliving.local", role: "admin" });

function setStatus(verification_status, id = 11) {
  return request(app)
    .patch(`/api/admin/users/${id}/verify`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ verification_status });
}

describe("PATCH /admin/users/:id/verify notifications", () => {
  let mailLog;

  beforeEach(() => {
    // No key means emails are printed, never sent. fetch is blocked as a second guard.
    vi.stubEnv("BREVO_API_KEY", "");
    vi.stubGlobal("fetch", () => {
      throw new Error("tests must not send real email");
    });
    mailLog = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("tells the user by bell and email when their ID is verified", async () => {
    const saved = fakeDatabase({ previousStatus: "pending" });
    const res = await setStatus("verified");

    expect(res.status).toBe(200);
    expect(saved).toEqual([
      expect.objectContaining({
        userId: 11,
        type: "id_verified",
        title: "Your ID is verified",
        link: "/profile"
      })
    ]);
    await vi.waitFor(() =>
      expect(mailLog).toHaveBeenCalledWith(
        expect.stringContaining("[mail:dev] To asha@coliving-mail.in: Your ID is verified")
      )
    );
  });

  it("tells the user how to try again when their ID is rejected", async () => {
    const saved = fakeDatabase({ previousStatus: "pending" });
    await setStatus("rejected");

    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ userId: 11, type: "id_rejected", link: "/profile" });
    expect(saved[0].body).toContain("Profile Verification");
  });

  it("sends nothing when the status did not change", async () => {
    const saved = fakeDatabase({ previousStatus: "verified" });
    const res = await setStatus("verified");
    expect(res.status).toBe(200);
    expect(saved).toEqual([]);
  });

  it("sends nothing when the status goes back to pending or unverified", async () => {
    const saved = fakeDatabase({ previousStatus: "verified" });
    await setStatus("pending");
    await setStatus("unverified");
    expect(saved).toEqual([]);
  });

  it("still saves the decision when the notification fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeDatabase({ previousStatus: "pending", failNotifications: true });
    const res = await setStatus("verified");
    expect(res.status).toBe(200);
    expect(res.body.user.verification_status).toBe("verified");
  });

  it("keeps the response fields the web app already uses", async () => {
    fakeDatabase({ previousStatus: "pending" });
    const res = await setStatus("verified");
    expect(Object.keys(res.body.user).sort()).toEqual([
      "email",
      "id",
      "name",
      "role",
      "verification_status"
    ]);
  });

  it("returns 404 and sends nothing for an unknown user", async () => {
    const saved = fakeDatabase({ previousStatus: "pending" });
    const res = await setStatus("verified", 999);
    expect(res.status).toBe(404);
    expect(saved).toEqual([]);
  });
});
