const mongoose = require("mongoose");
const schema = new mongoose.Schema({ user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, registrationNumber: { type: String, required: true, uppercase: true, trim: true }, type: { type: String, enum: ["Car", "Motorcycle", "SUV", "Other"], required: true }, model: { type: String, trim: true }, color: { type: String, trim: true } }, { timestamps: true });
schema.index({ user: 1, registrationNumber: 1 }, { unique: true });
module.exports = mongoose.model("Vehicle", schema);
