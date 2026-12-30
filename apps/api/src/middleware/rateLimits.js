import { ipKeyGenerator, rateLimit } from "express-rate-limit";

// Rate limits protect sign-in, sign-up and the email code from brute force
// and from being used to spam inboxes. They are off in unit tests and when
// RATE_LIMIT=off (handy for local end-to-end scripts).
const disabled = () => process.env.NODE_ENV === "test" || process.env.RATE_LIMIT === "off";

const byIp = (req) => ipKeyGenerator(req.ip || "");
const byEmail = (req) => String(req.body?.email || "").trim().toLowerCase();
const byIpAndEmail = (req) => `${byIp(req)}:${byEmail(req)}`;

function limiter({ windowMinutes, limit, message, key = byIp, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: disabled,
    keyGenerator: key,
    handler: (req, res) => {
      const resetTime = req.rateLimit?.resetTime;
      const retryAfter = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : windowMinutes * 60;
      const minutes = Math.ceil(retryAfter / 60);
      res.status(429).json({
        code: "RATE_LIMITED",
        message: `${message} Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        retry_after: retryAfter
      });
    }
  });
}

// Wrong passwords for one email from one address: 10 per 15 minutes.
// Successful sign-ins don't count.
export const loginLimiter = limiter({
  windowMinutes: 15,
  limit: 10,
  key: byIpAndEmail,
  skipSuccessfulRequests: true,
  message: "Too many failed sign-in attempts."
});

// After a password reset the owner has proved who they are, so earlier wrong
// passwords shouldn't keep them locked out.
export const clearLoginLimit = (req) => loginLimiter.resetKey(byIpAndEmail(req));

// All sign-in attempts from one address, across emails: 50 per 15 minutes.
export const loginIpLimiter = limiter({
  windowMinutes: 15,
  limit: 50,
  message: "Too many sign-in attempts from this network."
});

export const registerLimiter = limiter({
  windowMinutes: 60,
  limit: 10,
  message: "Too many accounts created from this network."
});

export const verifyEmailLimiter = limiter({
  windowMinutes: 15,
  limit: 15,
  message: "Too many verification attempts."
});

export const resendLimiter = limiter({
  windowMinutes: 15,
  limit: 5,
  message: "Too many code requests."
});

// Password reset. Limits apply the same way whether or not the email is
// registered, so hitting one reveals nothing.
export const forgotPasswordLimiter = limiter({
  windowMinutes: 15,
  limit: 5,
  message: "Too many code requests."
});

// Each new code allows a few more guesses, so also cap codes per email no
// matter how many addresses the requests come from.
export const forgotPasswordEmailLimiter = limiter({
  windowMinutes: 60,
  limit: 5,
  key: byEmail,
  message: "Too many code requests for this email."
});

export const resetPasswordLimiter = limiter({
  windowMinutes: 15,
  limit: 15,
  message: "Too many reset attempts."
});

// Wrong current passwords per signed-in user. Runs after authenticate.
export const changePasswordLimiter = limiter({
  windowMinutes: 15,
  limit: 10,
  key: (req) => `user:${req.user.id}`,
  skipSuccessfulRequests: true,
  message: "Too many attempts."
});

// ID uploads are the largest requests the API takes.
export const uploadLimiter = limiter({
  windowMinutes: 15,
  limit: 10,
  key: (req) => `user:${req.user.id}`,
  message: "Too many uploads."
});

// Broad safety net for every API route.
export const apiLimiter = limiter({
  windowMinutes: 15,
  limit: 900,
  message: "Too many requests."
});
