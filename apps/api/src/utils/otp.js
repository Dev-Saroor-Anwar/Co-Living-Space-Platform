import crypto from "node:crypto";

export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

const getSecret = () => process.env.JWT_SECRET || "dev_fallback_secret_change_in_prod";

// 6 digits from a cryptographically secure source, leading zeros kept.
export function generateOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

// HMAC with the server secret, bound to the user id. A plain SHA-256 of a
// 6-digit code could be reversed by trying all 1,000,000 codes if the
// database leaked; without the secret it can't.
export function hashOtp(userId, code) {
  return crypto.createHmac("sha256", getSecret()).update(`${userId}:${code}`).digest("hex");
}

export function otpMatches(userId, input, storedHash) {
  const code = String(input ?? "").trim();
  if (!/^\d{6}$/.test(code) || !/^[a-f0-9]{64}$/.test(String(storedHash))) return false;
  const a = Buffer.from(hashOtp(userId, code), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
