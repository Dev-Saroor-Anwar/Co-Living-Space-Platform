import jwt from "jsonwebtoken";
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

export function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication token required" });
  }

  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  touchActivity(req.user.id);
  return next();
}

export function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next();
  }

  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, getJwtSecret());
    touchActivity(req.user.id);
  } catch {
    req.user = null;
  }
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
