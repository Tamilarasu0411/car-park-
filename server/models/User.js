const mongoose = require("mongoose");
const userSchema = new mongoose.Schema({ name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 }, email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }, password: { type: String, required: true, select: false }, phone: { type: String, trim: true, maxlength: 24 }, role: { type: String, enum: ["User", "Admin"], default: "User" } }, { timestamps: true });
module.exports = mongoose.model("User", userSchema);
