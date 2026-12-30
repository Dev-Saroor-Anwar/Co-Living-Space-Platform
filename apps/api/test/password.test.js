import bcrypt from "bcryptjs";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/db/pool.js", () => import("./helpers/testDb.js"));

// Set before the app runs, so no test can send real email even if the
// developer's shell has a key.
vi.stubEnv("BREVO_API_KEY", "");

const { default: app } = await import("../src/app.js");
const { default: pool, applySchema } = await import("./helpers/testDb.js");
const { signToken } = await import("../src/middleware/auth.js");

const OLD = "OldPassword1";
const NEW = "NewPassword2";
const oldHash = bcrypt.hashSync(OLD, 4);

let outbox;
let seq = 0;
let ip = 0;

beforeEach(() => {
  outbox = [];
  // Without an API key the mailer prints emails; collect them instead.
  vi.spyOn(console, "log").mockImplementation((line) => outbox.push(String(line)));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.stubEnv("BREVO_API_KEY", "");
});

async function createUser({ verified = true, active = true, domain = "coliving.test" } = {}) {
  seq += 1;
  const res = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, is_active, email_verified_at)
     VALUES ('Asha', $1, $2, 'tenant', $3, CASE WHEN $4::boolean THEN NOW() END)
     RETURNING id, name, email, role`,
    [`user${seq}@${domain}`, oldHash, active, verified]
  );
  return res.rows[0];
}

const post = (path, body) => request(app).post(`/api/auth${path}`).send(body);
const forgot = (email) => post("/forgot-password", { email });
const reset = (email, code, password = NEW) => post("/reset-password", { email, code, password });
const login = (email, password) => post("/login", { email, password });

// The email goes out after the response, so wait for it.
async function requestCode(email) {
  const sent = outbox.length;
  const res = await forgot(email);
  expect(res.status).toBe(200);
  await vi.waitFor(() => expect(outbox.length).toBeGreaterThan(sent));
  expect(outbox.at(-1)).toContain(`To ${email}:`);
  return outbox.at(-1).match(/\b\d{6}\b/)[0];
}

// Lets work that continues after the response finish.
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));
const otherCode = (code) => (code === "111111" ? "222222" : "111111");

describe("forgot password", () => {
  it("emails a 6-digit code that sets a new password", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);

    expect((await reset(user.email, code)).status).toBe(200);
    expect((await login(user.email, NEW)).status).toBe(200);
    expect((await login(user.email, OLD)).status).toBe(401);
  });

  it("accepts the email in any letter case", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    expect((await reset(` ${user.email.toUpperCase()} `, code)).status).toBe(200);
  });

  it("answers the same for registered, unknown, unverified and deactivated emails", async () => {
    const known = await createUser();
    const unverified = await createUser({ verified: false });
    const inactive = await createUser({ active: false });

    const answers = [];
    for (const email of [known.email, "nobody@coliving.test", unverified.email, inactive.email]) {
      const res = await forgot(email);
      answers.push({ status: res.status, body: res.body });
    }
    await settle();

    expect(answers[0].status).toBe(200);
    for (const answer of answers) expect(answer).toEqual(answers[0]);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toContain(known.email);
  });

  it("does not send a second code within a minute, and does not say so", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);

    const again = await forgot(user.email);
    await settle();

    expect(again.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect((await reset(user.email, code)).status).toBe(200);
  });

  it("replaces the old code when a new one is requested", async () => {
    const user = await createUser();
    const first = await requestCode(user.email);
    await pool.query(
      "UPDATE password_reset_codes SET last_sent_at = NOW() - INTERVAL '2 minutes' WHERE user_id = $1",
      [user.id]
    );
    const second = await requestCode(user.email);
    // One in a million: the same code twice proves nothing.
    if (second === first) return;
    expect((await reset(user.email, first)).status).toBe(400);
    expect((await reset(user.email, second)).status).toBe(200);
  });

  it("keeps the same answer when the email service fails, and lets the user retry at once", async () => {
    const user = await createUser({ domain: "coliving-mail.com" });
    const baseline = await forgot("nobody@coliving.test");
    vi.stubEnv("BREVO_API_KEY", "fake-key");
    vi.stubEnv("MAIL_FROM_EMAIL", "from@coliving.test");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await forgot(user.email);
    await vi.waitFor(() => expect(logged).toHaveBeenCalled());
    await settle();
    expect(res.body).toEqual(baseline.body);

    vi.stubEnv("BREVO_API_KEY", "");
    await requestCode(user.email);
  });

  it("never sends real email to reserved demo addresses", async () => {
    const user = await createUser({ domain: "coliving.local" });
    vi.stubEnv("BREVO_API_KEY", "fake-key");
    vi.stubEnv("MAIL_FROM_EMAIL", "from@coliving.test");
    const fetchSpy = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchSpy);

    expect((await forgot(user.email)).status).toBe(200);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("requires an email", async () => {
    expect((await forgot("")).status).toBe(400);
    expect((await forgot({ a: 1 })).status).toBe(400);
  });
});

describe("reset password", () => {
  it("rejects a wrong code and keeps the old password", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);

    const res = await reset(user.email, otherCode(code));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_CODE");
    expect((await login(user.email, OLD)).status).toBe(200);
  });

  it("rejects an expired code", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    await pool.query(
      "UPDATE password_reset_codes SET expires_at = NOW() - INTERVAL '1 second' WHERE user_id = $1",
      [user.id]
    );
    expect((await reset(user.email, code)).status).toBe(400);
    expect((await login(user.email, OLD)).status).toBe(200);
  });

  it("stops accepting even the right code after 5 wrong ones", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    for (let i = 0; i < 5; i++) await reset(user.email, otherCode(code));
    expect((await reset(user.email, code)).status).toBe(400);
  });

  it("counts wrong codes sent at the same time", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    await Promise.all(Array.from({ length: 8 }, () => reset(user.email, otherCode(code))));
    expect((await reset(user.email, code)).status).toBe(400);
  });

  it("answers the same for a wrong code, an expired code and an unknown email", async () => {
    const wrong = await createUser();
    const wrongCode = otherCode(await requestCode(wrong.email));
    const expired = await createUser();
    const expiredCode = await requestCode(expired.email);
    await pool.query("UPDATE password_reset_codes SET expires_at = NOW() WHERE user_id = $1", [expired.id]);

    const answers = [
      await reset(wrong.email, wrongCode),
      await reset(expired.email, expiredCode),
      await reset("nobody@coliving.test", "123456")
    ].map((res) => ({ status: res.status, body: res.body }));

    expect(answers[0].status).toBe(400);
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
  });

  it("works only once per code", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    expect((await reset(user.email, code)).status).toBe(200);
    expect((await reset(user.email, code, "Another3")).status).toBe(400);
    expect((await login(user.email, NEW)).status).toBe(200);
  });

  it("does not use up the code when the new password is too short", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    expect((await reset(user.email, code, "12345")).status).toBe(400);
    expect((await reset(user.email, code)).status).toBe(200);
  });

  it("requires every field", async () => {
    expect((await post("/reset-password", { email: "a@b.test", code: "123456" })).status).toBe(400);
    expect((await post("/reset-password", { email: "a@b.test", password: NEW })).status).toBe(400);
    expect((await post("/reset-password", { code: "123456", password: NEW })).status).toBe(400);
  });
});

describe("change password", () => {
  const change = (user, body) => {
    const req = request(app).post("/api/auth/change-password");
    if (user) req.set("authorization", `Bearer ${signToken(user)}`);
    return req.send(body);
  };

  it("changes the password when the current one is right", async () => {
    const user = await createUser();
    expect((await change(user, { current_password: OLD, new_password: NEW })).status).toBe(200);
    expect((await login(user.email, NEW)).status).toBe(200);
    expect((await login(user.email, OLD)).status).toBe(401);
  });

  it("rejects a wrong current password", async () => {
    const user = await createUser();
    const res = await change(user, { current_password: "nope-nope", new_password: NEW });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("WRONG_PASSWORD");
    expect((await login(user.email, OLD)).status).toBe(200);
  });

  it("rejects a short new password", async () => {
    const user = await createUser();
    expect((await change(user, { current_password: OLD, new_password: "12345" })).status).toBe(400);
    expect((await login(user.email, OLD)).status).toBe(200);
  });

  it("requires both fields and a signed-in user", async () => {
    const user = await createUser();
    expect((await change(user, { new_password: NEW })).status).toBe(400);
    expect((await change(user, { current_password: OLD })).status).toBe(400);
    expect((await change(null, { current_password: OLD, new_password: NEW })).status).toBe(401);
  });
});

describe("rate limits", () => {
  // Limits are off under NODE_ENV=test. Each test uses its own address, given
  // through the proxy header, so counters don't mix.
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RATE_LIMIT", "on");
    app.set("trust proxy", 1);
    ip += 1;
  });
  afterEach(() => app.set("trust proxy", 0));

  const from = (address, path, body) => post(path, body).set("x-forwarded-for", address);
  const statuses = async (count, send) => {
    const out = [];
    for (let i = 0; i < count; i++) out.push((await send(i)).status);
    return out;
  };

  it("limits code requests from one address", async () => {
    const out = await statuses(6, (i) => from(`10.0.0.${ip}`, "/forgot-password", { email: `ip${i}@none.test` }));
    expect(out).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it("limits code requests for one email across addresses, registered or not", async () => {
    const user = await createUser();
    for (const [n, email] of [user.email, "ghost@none.test"].entries()) {
      const out = await statuses(6, (i) => from(`10.${n + 1}.${ip}.${i + 1}`, "/forgot-password", { email }));
      expect(out).toEqual([200, 200, 200, 200, 200, 429]);
    }
  });

  it("limits reset attempts from one address", async () => {
    const out = await statuses(16, (i) =>
      from(`10.0.0.${ip}`, "/reset-password", { email: `r${i}@none.test`, code: "123456", password: NEW })
    );
    expect(out.slice(0, 15).every((s) => s === 400)).toBe(true);
    expect(out[15]).toBe(429);
  });

  it("limits wrong current passwords per user", async () => {
    const user = await createUser();
    const other = await createUser();
    const change = (who, i) =>
      from(`10.9.${ip}.${i + 1}`, "/change-password", { current_password: "wrong-one", new_password: NEW })
        .set("authorization", `Bearer ${signToken(who)}`);
    const out = await statuses(11, (i) => change(user, i));
    expect(out.slice(0, 10).every((s) => s === 400)).toBe(true);
    expect(out[10]).toBe(429);
    expect((await change(other, 50)).status).toBe(400);
  });

  it("clears the sign-in lock after a reset", async () => {
    const user = await createUser();
    const address = `10.0.0.${ip}`;
    const out = await statuses(11, () => from(address, "/login", { email: user.email, password: "wrong-one" }));
    expect(out[10]).toBe(429);

    await from(address, "/forgot-password", { email: user.email });
    await vi.waitFor(() => expect(outbox).toHaveLength(1));
    const code = outbox[0].match(/\b\d{6}\b/)[0];
    expect((await from(address, "/reset-password", { email: user.email, code, password: NEW })).status).toBe(200);
    expect((await from(address, "/login", { email: user.email, password: NEW })).status).toBe(200);
  });
});

describe("schema", () => {
  it("can be applied again without losing pending reset codes", async () => {
    const user = await createUser();
    const code = await requestCode(user.email);
    await applySchema();
    expect((await reset(user.email, code)).status).toBe(200);
  });
});
