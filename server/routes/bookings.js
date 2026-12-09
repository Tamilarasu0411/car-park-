const router = require("express").Router();
const mongoose = require("mongoose");
const auth = require("../middleware/auth");
const Booking = require("../models/Booking");
const Parking = require("../models/Parking");
const Vehicle = require("../models/Vehicle");
router.use(auth);
router.get("/my", async (req, res, next) => { try { const bookings = await Booking.find({ user: req.user.id }).populate("parking", "name address hourlyPrice").populate("vehicle", "registrationNumber").sort({ startAt: -1 }); res.json({ bookings }); } catch (e) { next(e); } });
router.post("/", async (req, res, next) => {
  const { parkingId, space, startAt, endAt, vehicleId } = req.body || {};
  const start = new Date(startAt), end = new Date(endAt);
  if (!mongoose.isValidObjectId(parkingId) || !mongoose.isValidObjectId(vehicleId) || typeof space !== "string" || !Number.isFinite(+start) || !Number.isFinite(+end) || start <= new Date() || end <= start || end - start > 24 * 3600000) return res.status(400).json({ error: "Choose a valid space and a future time range no longer than 24 hours" });
  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      const parking = await Parking.findById(parkingId).session(session);
      if (!parking || parking.status !== "Open") throw Object.assign(new Error("Parking location is unavailable"), { status: 404 });
      if (!parking.spaces.some(s => s.identifier === space)) throw Object.assign(new Error("Unknown parking space"), { status: 400 });
      const vehicle = await Vehicle.findOne({ _id: vehicleId, user: req.user.id }).session(session);
      if (!vehicle) throw Object.assign(new Error("Select one of your registered vehicles"), { status: 400 });
      const conflict = await Booking.findOne({ parking: parkingId, space, status: "Confirmed", startAt: { $lt: end }, endAt: { $gt: start } }).session(session);
      if (conflict) throw Object.assign(new Error("That space was just booked for the selected time"), { status: 409 });
      const hours = Math.ceil((end - start) / 3600000);
      [created] = await Booking.create([{ user: req.user.id, parking: parkingId, space, vehicle: vehicleId, startAt: start, endAt: end, amount: parking.hourlyPrice * hours }], { session });
      const locked = await Parking.updateOne({ _id: parkingId, holds: { $not: { $elemMatch: { space, startAt: { $lt: end }, endAt: { $gt: start } } } }, "spaces.identifier": space }, { $push: { holds: { space, startAt: start, endAt: end, booking: created._id } } }, { session });
      if (!locked.modifiedCount) throw Object.assign(new Error("That space was just booked for the selected time"), { status: 409 });
    });
    res.status(201).json({ booking: created });
  } catch (e) { next(e); } finally { await session.endSession(); }
});
router.patch("/:id/cancel", async (req, res, next) => { const session = await mongoose.startSession(); try { let result; await session.withTransaction(async () => { const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id }).session(session); if (!booking) throw Object.assign(new Error("Booking not found"), { status: 404 }); if (booking.status !== "Confirmed" || booking.startAt <= new Date()) throw Object.assign(new Error("This booking cannot be cancelled"), { status: 409 }); booking.status = "Cancelled"; await booking.save({ session }); await Parking.updateOne({ _id: booking.parking }, { $pull: { holds: { booking: booking._id } } }, { session }); result = booking; }); res.json({ booking: result }); } catch (e) { next(e); } finally { await session.endSession(); } });
router.get("/:id", async (req, res, next) => { try { const booking = req.user.role === "Admin" ? await Booking.findById(req.params.id) : await Booking.findOne({ _id: req.params.id, user: req.user.id }); if (!booking) return res.status(404).json({ error: "Booking not found" }); res.json({ booking }); } catch (e) { next(e); } });
module.exports = router;
