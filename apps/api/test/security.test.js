import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../src/app.js";
import { checkProductionEnv } from "../src/config/checkEnv.js";

describe("security headers and request handling", () => {
  it("sends helmet security headers and hides Express", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("content-type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Request body is not valid JSON");
  });

  it("rejects bodies over 100kb with 413", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("content-type", "application/json")
      .send(JSON.stringify({ email: "a@b.c", password: "x".repeat(150 * 1024) }));
    expect(res.status).toBe(413);
  });

  it("returns JSON 404 for unknown API routes", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Not found");
  });
});

describe("checkProductionEnv", () => {
  const good = {
    NODE_ENV: "production",
    JWT_SECRET: "k3V9qP2xL8mZ4tR7wY1nB6cF0hJ5sD9a",
    DOCUMENT_KEY: "b7Qw2ZkX9vTn4RjL0sYh6PdG3mAe8UcF",
    DATABASE_URL: "postgres://x",
    CLIENT_URL: "https://app.example.com",
    BREVO_API_KEY: "key",
    MAIL_FROM_EMAIL: "hello@example.com"
  };

  it("passes with a complete production config", () => {
    expect(checkProductionEnv(good)).toEqual([]);
  });

  it("does nothing outside production", () => {
    expect(checkProductionEnv({ NODE_ENV: "development" })).toEqual([]);
  });

  it("rejects short or default secrets", () => {
    expect(checkProductionEnv({ ...good, JWT_SECRET: "short" })).toHaveLength(1);
    expect(checkProductionEnv({ ...good, JWT_SECRET: "dev_fallback_secret_change_in_prod_xxxx" })).toHaveLength(1);
  });

  it("lists every missing setting", () => {
    expect(checkProductionEnv({ NODE_ENV: "production" })).toHaveLength(6);
  });
});
