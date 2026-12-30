import express from "express";
import cors from "cors";
import helmet from "helmet";
import { apiLimiter } from "./middleware/rateLimits.js";
import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profiles.js";
import propertyRoutes from "./routes/properties.js";
import bookingRoutes from "./routes/bookings.js";
import adminRoutes from "./routes/admin.js";
import complaintRoutes from "./routes/complaints.js";
import notificationRoutes from "./routes/notifications.js";

const app = express();

// PostgreSQL errors caused by a bad value in the request, not by a server fault:
// wrong type, out of range, too long, bad date, failed CHECK, unknown reference.
const BAD_VALUE_CODES = new Set(["22P02", "22003", "22001", "22007", "22008", "23502", "23503", "23514"]);

// Behind a hosting proxy (Render, Railway, Vercel) set TRUST_PROXY=1 so rate
// limits see each visitor's real address instead of the proxy's.
app.set("trust proxy", Number(process.env.TRUST_PROXY) || 0);

// Secure HTTP headers (no sniffing, no framing, HSTS, no X-Powered-By, ...).
app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://127.0.0.1:5173",
    credentials: true
  })
);
// Small bodies only: the API never needs large uploads.
app.use(express.json({ limit: "100kb" }));
app.use("/api", apiLimiter);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "coliving-api",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/notifications", notificationRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ message: "Not found" });
});

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }
  if (BAD_VALUE_CODES.has(err.code)) {
    return res.status(400).json({ message: "One of the values isn't valid. Check them and try again." });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);

  // Never send internal error details (SQL, stack traces) to users in production.
  const hideDetails = status >= 500 && process.env.NODE_ENV === "production";
  return res.status(status).json({
    message: hideDetails ? "Something went wrong. Please try again." : err.message || "Internal server error"
  });
});

export default app;
