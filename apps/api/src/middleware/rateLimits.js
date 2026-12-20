import { ipKeyGenerator, rateLimit } from "express-rate-limit";

// Rate limits protect sign-in, sign-up and the email code from brute force
// and from being used to spam inboxes. They are off in unit tests and when
// RATE_LIMIT=off (handy for local end-to-end scripts).
const disabled = () => process.env.NODE_ENV === "test" || process.env.RATE_LIMIT === "off";

function limiter({ windowMinutes, limit, message, keyByEmail = false, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: disabled,
    keyGenerator: (req) => {
      const ip = ipKeyGenerator(req.ip || "");
      if (!keyByEmail) return ip;
      const email = String(req.body?.email || "").trim().toLowerCase();
      return `${ip}:${email}`;
    },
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
  keyByEmail: true,
  skipSuccessfulRequests: true,
  message: "Too many failed sign-in attempts."
});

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

// Broad safety net for every API route.
export const apiLimiter = limiter({
  windowMinutes: 15,
  limit: 900,
  message: "Too many requests."
});
