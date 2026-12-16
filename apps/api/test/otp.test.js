import { describe, expect, it } from "vitest";
import { generateOtp, hashOtp, otpMatches } from "../src/utils/otp.js";

describe("email OTP helpers", () => {
  it("generates a 6-digit numeric code, keeping leading zeros", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateOtp()).toMatch(/^\d{6}$/);
    }
  });

  it("does not store the code in plain text", () => {
    const hash = hashOtp(42, "123456");
    expect(hash).not.toContain("123456");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("matches only the right code for the right user", () => {
    const hash = hashOtp(42, "123456");
    expect(otpMatches(42, "123456", hash)).toBe(true);
    expect(otpMatches(42, "654321", hash)).toBe(false);
    expect(otpMatches(43, "123456", hash)).toBe(false);
  });

  it("ignores surrounding spaces in what the user typed", () => {
    expect(otpMatches(7, " 012345 ", hashOtp(7, "012345"))).toBe(true);
  });

  it("rejects malformed input without throwing", () => {
    const hash = hashOtp(1, "111111");
    expect(otpMatches(1, "", hash)).toBe(false);
    expect(otpMatches(1, undefined, hash)).toBe(false);
    expect(otpMatches(1, "11111a", hash)).toBe(false);
    expect(otpMatches(1, "111111", "not-a-hash")).toBe(false);
  });
});
