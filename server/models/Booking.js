const mongoose = require("mongoose");
const schema = new mongoose.Schema({ bookingCode: { type: String, unique: true }, user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, parking: { type: mongoose.Schema.Types.ObjectId, ref: "Parking", required: true }, space: { type: String, required: true }, vehicle: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle", required: true }, startAt: { type: Date, required: true }, endAt: { type: Date, required: true }, amount: { type: Number, required: true, min: 0 }, status: { type: String, enum: ["Confirmed", "Cancelled", "Completed"], default: "Confirmed" } }, { timestamps: true });
schema.index({ parking: 1, space: 1, startAt: 1, endAt: 1, status: 1 });
schema.pre("validate", function () { if (!this.bookingCode) this.bookingCode = `PW-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`; });
module.exports = mongoose.model("Booking", schema);
