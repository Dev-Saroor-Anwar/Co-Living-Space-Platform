import jwt from "jsonwebtoken";
import pool from "../db/pool.js";
import { touchActivity } from "../utils/activity.js";

const getJwtSecret = () =>
  process.env.JWT_SECRET || "dev_fallback_secret_change_in_prod";

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

// The token says who the user was at sign-in. The account is read again on every
// request, so deactivating someone (or changing their role) works at once.
async function loadUser(token) {
  let claims;
  try {
    claims = jwt.verify(token, getJwtSecret());
  } catch {
    return { user: null };
  }
  const result = await pool.query("SELECT role, is_active FROM users WHERE id = $1", [claims.id]);
  const account = result.rows[0];
  if (!account) return { user: null };
  if (!account.is_active) return { user: null, deactivated: true };
  return { user: { ...claims, role: account.role } };
}

export async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication token required" });
  }

  try {
    const { user, deactivated } = await loadUser(header.slice(7));
    if (!user) {
      return res.status(401).json({
        message: deactivated ? "Account is deactivated. Contact support." : "Invalid or expired token"
      });
    }
    req.user = user;
  } catch (err) {
    return next(err);
  }
  touchActivity(req.user.id);
  return next();
}

export async function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next();
  }

  try {
    const { user } = await loadUser(header.slice(7));
    req.user = user;
  } catch (err) {
    return next(err);
  }
  if (req.user) touchActivity(req.user.id);
  return next();
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden for your role" });
    }
    return next();
  };
}
