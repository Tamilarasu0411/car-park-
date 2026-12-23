require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const path = require("node:path");
const auth = require("./server/middleware/auth");
const { errorHandler } = require("./server/middleware/errors");
const authRoutes = require("./server/routes/auth");
const parkingRoutes = require("./server/routes/parking");
const bookingRoutes = require("./server/routes/bookings");
const vehicleRoutes = require("./server/routes/vehicles");
const userRoutes = require("./server/routes/users");
const adminRoutes = require("./server/routes/admin");

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "20kb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.get("/api/health", (_req, res) => res.json({ ok: true, database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" }));
app.get("/api/config", (_req, res) => res.json({ googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || "" }));
app.use("/api/auth", authRoutes);
app.use("/api/parking", parkingRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.get("/api/dashboard", auth, async (req, res, next) => {
  try {
    const Booking = require("./server/models/Booking");
    const Parking = require("./server/models/Parking");
    const [total, active, completed, cancelled, available] = await Promise.all([
      Booking.countDocuments({ user: req.user.id }), Booking.countDocuments({ user: req.user.id, status: "Confirmed" }),
      Booking.countDocuments({ user: req.user.id, status: "Completed" }), Booking.countDocuments({ user: req.user.id, status: "Cancelled" }),
      Parking.aggregate([{ $group: { _id: null, count: { $sum: "$availableCapacity" } } }]),
    ]);
    res.json({ total, active, completed, cancelled, available: available[0]?.count || 0 });
  } catch (e) { next(e); }
});
app.use(express.static(path.join(__dirname)));
app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use(errorHandler);

const port = Number(process.env.PORT || 5000);
if (require.main === module) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) { console.error("Set JWT_SECRET to at least 32 random characters."); process.exit(1); }
 const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  console.error("MONGODB_URI is missing from .env file.");
  process.exit(1);
}

mongoose.connect(mongoUri)   .then(() => app.listen(port, "0.0.0.0", () => console.log(`Parkwise API and web app listening on ${port}`)))
    .catch((err) => { console.error("MongoDB connection failed:", err.message); process.exit(1); });
}
module.exports = app;
