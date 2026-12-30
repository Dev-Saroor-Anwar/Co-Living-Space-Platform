import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../db/pool.js";
import { authenticate, signToken } from "../middleware/auth.js";
import { touchActivity } from "../utils/activity.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
  generateOtp,
  hashOtp,
  otpMatches
} from "../utils/otp.js";
import {
  changePasswordLimiter,
  clearLoginLimit,
  forgotPasswordEmailLimiter,
  forgotPasswordLimiter,
  loginIpLimiter,
  loginLimiter,
  registerLimiter,
  resendLimiter,
  resetPasswordLimiter,
  verifyEmailLimiter
} from "../middleware/rateLimits.js";
import { isReservedAddress, sendPasswordResetCode, sendVerificationCode } from "../services/mailer.js";

const router = Router();

const PUBLIC_USER_FIELDS =
  "id, name, email, role, phone, gender, occupation, bio, verification_status, is_active, created_at";

// Creates (or replaces) the user's code and emails it. Returns true if the
// email went out; a mail failure is logged, not thrown, so the caller can
// tell the user to press "Resend" instead of failing the whole request.
async function issueVerificationCode(user) {
  const code = generateOtp();
  await pool.query(
    `INSERT INTO email_verification_codes (user_id, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, NOW() + make_interval(mins => $3), 0, NOW())
     ON CONFLICT (user_id) DO UPDATE
       SET code_hash = EXCLUDED.code_hash,
           expires_at = EXCLUDED.expires_at,
           attempts = 0,
           last_sent_at = NOW()`,
    [user.id, hashOtp(user.id, code), OTP_TTL_MINUTES]
  );
  try {
    await sendVerificationCode({ to: user.email, name: user.name, code });
    return true;
  } catch (err) {
    console.error(`Failed to send verification code to user ${user.id}:`, err.message);
    // Nothing was delivered, so don't make the user wait out the resend cooldown.
    await pool.query(
      `UPDATE email_verification_codes
       SET last_sent_at = NOW() - make_interval(secs => $2)
       WHERE user_id = $1`,
      [user.id, OTP_RESEND_COOLDOWN_SECONDS]
    );
    return false;
  }
}

router.post("/register", registerLimiter, async (req, res, next) => {
  try {
    const { name, email, password, role = "tenant", phone, gender, occupation } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }

    if (!["tenant", "owner"].includes(role)) {
      return res.status(400).json({ message: "Role must be tenant or owner" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await pool.query(
      `SELECT u.id, u.email_verified_at,
              EXTRACT(EPOCH FROM (NOW() - c.last_sent_at))::int AS seconds_since_last
       FROM users u
       LEFT JOIN email_verification_codes c ON c.user_id = u.id
       WHERE u.email = $1`,
      [normalizedEmail]
    );
    if (existing.rows.length > 0 && existing.rows[0].email_verified_at) {
      return res.status(409).json({ message: "Email is already registered" });
    }
    // Re-signing up must not become a way around the resend cooldown.
    const since = existing.rows[0]?.seconds_since_last;
    if (since !== null && since !== undefined && since < OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = OTP_RESEND_COOLDOWN_SECONDS - since;
      return res.status(429).json({
        code: "RESEND_COOLDOWN",
        retry_after: wait,
        message: `We just sent a code to this email. Check your inbox, or try again in ${wait} seconds.`
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const values = [
      name.trim(),
      normalizedEmail,
      passwordHash,
      role,
      phone || null,
      gender || null,
      occupation || null
    ];

    // An account that was never verified belongs to nobody yet (no one proved
    // they own the email), so signing up again replaces its details instead of
    // leaving the email stuck. This also stops someone from blocking a real
    // owner by registering their address first.
    const result = existing.rows.length > 0
      ? await pool.query(
          `UPDATE users
           SET name = $1, password_hash = $3, role = $4, phone = $5, gender = $6, occupation = $7
           WHERE email = $2 AND email_verified_at IS NULL
           RETURNING ${PUBLIC_USER_FIELDS}`,
          values
        )
      : await pool.query(
          `INSERT INTO users (name, email, password_hash, role, phone, gender, occupation)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING ${PUBLIC_USER_FIELDS}`,
          values
        );

    if (result.rows.length === 0) {
      // Verified in the moment between the two queries.
      return res.status(409).json({ message: "Email is already registered" });
    }

    const user = result.rows[0];
    if (role === "tenant") {
      await pool.query(
        "INSERT INTO roommate_preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
        [user.id]
      );
    }

    // No token yet: the account can't be used until the emailed code is entered.
    const emailSent = await issueVerificationCode(user);
    return res.status(201).json({
      requires_verification: true,
      email: user.email,
      email_sent: emailSent,
      message: emailSent
        ? `We sent a 6-digit code to ${user.email}.`
        : "Account created, but we couldn't send the code. Press Resend to try again."
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/verify-email", verifyEmailLimiter, async (req, res, next) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ message: "Email and code are required" });
    }

    const result = await pool.query(
      `SELECT u.id, u.email_verified_at, u.is_active,
              c.code_hash, c.attempts, c.expires_at < NOW() AS expired
       FROM users u
       LEFT JOIN email_verification_codes c ON c.user_id = u.id
       WHERE u.email = $1`,
      [String(email).trim().toLowerCase()]
    );
    const row = result.rows[0];

    if (!row) {
      return res.status(400).json({ message: "Invalid or expired code" });
    }
    if (row.email_verified_at) {
      return res.status(400).json({ code: "ALREADY_VERIFIED", message: "This email is already verified. Please sign in." });
    }
    if (!row.code_hash || row.expired) {
      return res.status(400).json({ code: "CODE_EXPIRED", message: "This code has expired. Press Resend to get a new one." });
    }
    if (row.attempts >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ code: "TOO_MANY_ATTEMPTS", message: "Too many wrong attempts. Press Resend to get a new code." });
    }

    if (!otpMatches(row.id, code, row.code_hash)) {
      const upd = await pool.query(
        "UPDATE email_verification_codes SET attempts = attempts + 1 WHERE user_id = $1 RETURNING attempts",
        [row.id]
      );
      const left = Math.max(0, OTP_MAX_ATTEMPTS - upd.rows[0].attempts);
      return res.status(400).json({
        code: "WRONG_CODE",
        attempts_left: left,
        message: left > 0
          ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`
          : "Incorrect code. Press Resend to get a new code."
      });
    }

    if (!row.is_active) {
      return res.status(403).json({ message: "Account is deactivated. Contact support." });
    }

    const verified = await pool.query(
      `UPDATE users SET email_verified_at = NOW() WHERE id = $1 RETURNING ${PUBLIC_USER_FIELDS}`,
      [row.id]
    );
    await pool.query("DELETE FROM email_verification_codes WHERE user_id = $1", [row.id]);

    const user = verified.rows[0];
    touchActivity(user.id);
    return res.json({ token: signToken(user), user });
  } catch (err) {
    return next(err);
  }
});

router.post("/resend-verification", resendLimiter, async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    // Same reply whether or not the account exists, so this can't be used
    // to find out which emails are registered.
    const generic = { message: "If that account needs verification, a new code is on its way." };

    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.email_verified_at,
              EXTRACT(EPOCH FROM (NOW() - c.last_sent_at))::int AS seconds_since_last
       FROM users u
       LEFT JOIN email_verification_codes c ON c.user_id = u.id
       WHERE u.email = $1`,
      [String(email).trim().toLowerCase()]
    );
    const user = result.rows[0];
    if (!user || user.email_verified_at) {
      return res.json(generic);
    }

    if (user.seconds_since_last !== null && user.seconds_since_last < OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = OTP_RESEND_COOLDOWN_SECONDS - user.seconds_since_last;
      return res.status(429).json({
        code: "RESEND_COOLDOWN",
        retry_after: wait,
        message: `Please wait ${wait} seconds before requesting another code.`
      });
    }

    const sent = await issueVerificationCode(user);
    if (!sent) {
      return res.status(502).json({ message: "We couldn't send the email right now. Please try again shortly." });
    }
    return res.json(generic);
  } catch (err) {
    return next(err);
  }
});

router.post("/login", loginIpLimiter, loginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, phone, gender, occupation, bio,
              verification_status, is_active, email_verified_at
       FROM users
       WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.is_active) {
      return res.status(403).json({ message: "Account is deactivated. Contact support." });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Checked after the password, so only the account owner learns it's unverified.
    if (!user.email_verified_at) {
      return res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        email: user.email,
        message: "Please verify your email to sign in. We'll send you a new code."
      });
    }

    delete user.password_hash;
    delete user.email_verified_at;
    const token = signToken(user);
    touchActivity(user.id);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

const MIN_PASSWORD_LENGTH = 6;
const isFilledString = (value) => typeof value === "string" && value.trim() !== "";

// Emails a reset code if the address belongs to an active, verified account
// and no code went out in the last minute. Otherwise does nothing.
async function issuePasswordResetCode(email) {
  const found = await pool.query(
    `SELECT id, name, email FROM users
     WHERE email = $1 AND is_active AND email_verified_at IS NOT NULL`,
    [email]
  );
  const user = found.rows[0];
  if (!user) return;
  // Without an API key nothing is really sent, so demo accounts still work locally.
  if (process.env.BREVO_API_KEY && isReservedAddress(user.email)) return;

  const code = generateOtp();
  const issued = await pool.query(
    `INSERT INTO password_reset_codes AS c (user_id, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, NOW() + make_interval(mins => $3), 0, NOW())
     ON CONFLICT (user_id) DO UPDATE
       SET code_hash = EXCLUDED.code_hash,
           expires_at = EXCLUDED.expires_at,
           attempts = 0,
           last_sent_at = NOW()
       WHERE c.last_sent_at <= NOW() - make_interval(secs => $4)
     RETURNING user_id`,
    [user.id, hashOtp(user.id, code), OTP_TTL_MINUTES, OTP_RESEND_COOLDOWN_SECONDS]
  );
  if (issued.rows.length === 0) return;

  try {
    await sendPasswordResetCode({ to: user.email, name: user.name, code });
  } catch (err) {
    console.error(`Failed to send password reset code to user ${user.id}:`, err.message);
    // Nothing was delivered, so don't make the user wait out the cooldown.
    await pool.query("DELETE FROM password_reset_codes WHERE user_id = $1", [user.id]);
  }
}

router.post("/forgot-password", forgotPasswordLimiter, forgotPasswordEmailLimiter, (req, res) => {
  const { email } = req.body;
  if (!isFilledString(email)) {
    return res.status(400).json({ message: "Email is required" });
  }

  // Answer before looking the account up, so neither the reply nor how long
  // it takes shows whether the email is registered.
  res.json({ message: "If an account uses that email, a 6-digit code is on its way." });
  issuePasswordResetCode(email.trim().toLowerCase()).catch((err) => {
    console.error("Password reset request failed:", err.message);
  });
});

router.post("/reset-password", resetPasswordLimiter, async (req, res, next) => {
  try {
    const { email, code, password } = req.body;
    if (!isFilledString(email) || !code || !isFilledString(password)) {
      return res.status(400).json({ message: "Email, code, and new password are required" });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    // Count the attempt before checking the code, in one statement, so
    // parallel guesses can't get past the limit.
    const attempt = await pool.query(
      `UPDATE password_reset_codes c
       SET attempts = c.attempts + 1
       FROM users u
       WHERE u.id = c.user_id AND u.email = $1 AND u.is_active
         AND c.expires_at > NOW() AND c.attempts < $2
       RETURNING c.user_id, c.code_hash`,
      [email.trim().toLowerCase(), OTP_MAX_ATTEMPTS]
    );
    const row = attempt.rows[0];

    // One answer for a wrong, expired or used-up code and for an unknown
    // email, so this can't be used to find out which emails are registered.
    const invalidCode = () =>
      res.status(400).json({
        code: "INVALID_CODE",
        message: "That code is wrong or has expired. Check it, or request a new one."
      });
    if (!row || !otpMatches(row.user_id, code, row.code_hash)) return invalidCode();

    // Using up the code and saving the password happen together, so a code
    // works only once.
    const passwordHash = await bcrypt.hash(password, 10);
    const updated = await pool.query(
      `WITH used AS (
         DELETE FROM password_reset_codes WHERE user_id = $1 AND code_hash = $2 RETURNING user_id
       )
       UPDATE users SET password_hash = $3 FROM used WHERE users.id = used.user_id
       RETURNING users.id`,
      [row.user_id, row.code_hash, passwordHash]
    );
    if (updated.rows.length === 0) return invalidCode();

    clearLoginLimit(req);
    return res.json({ message: "Your password has been changed. Sign in with the new one." });
  } catch (err) {
    return next(err);
  }
});

router.post("/change-password", authenticate, changePasswordLimiter, async (req, res, next) => {
  try {
    const { current_password: current, new_password: password } = req.body;
    if (typeof current !== "string" || !current || !isFilledString(password)) {
      return res.status(400).json({ message: "Current password and new password are required" });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const result = await pool.query(
      "SELECT password_hash FROM users WHERE id = $1 AND is_active",
      [req.user.id]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (!(await bcrypt.compare(current, user.password_hash))) {
      return res.status(400).json({ code: "WRONG_PASSWORD", message: "Your current password is incorrect." });
    }

    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
      await bcrypt.hash(password, 10),
      req.user.id
    ]);
    return res.json({ message: "Password changed." });
  } catch (err) {
    return next(err);
  }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, phone, gender, occupation, bio, verification_status, id_document_url, is_active, created_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;
