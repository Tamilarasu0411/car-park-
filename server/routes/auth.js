const router = require("express").Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const auth = require("../middleware/auth");
const safe = u => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role });
function tokenFor(user) { return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" }); }
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 86400000 };
router.post("/register", async (req, res, next) => { try {
  const { name, email, password } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2 || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== "string" || password.length < 8) return res.status(400).json({ error: "Enter a name, valid email, and password of at least 8 characters" });
  const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), password: await bcrypt.hash(password, 12) });
  res.cookie("token", tokenFor(user), cookieOptions).status(201).json({ user: safe(user) });
} catch (e) { next(e); } });
router.post("/login", async (req, res, next) => { try {
  const email = String(req.body?.email || "").trim().toLowerCase(), password = req.body?.password;
  if (!email || typeof password !== "string") return res.status(400).json({ error: "Email and password are required" });
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: "Email or password is incorrect" });
  res.cookie("token", tokenFor(user), cookieOptions).json({ user: safe(user) });
} catch (e) { next(e); } });
router.post("/logout", (_req, res) => res.clearCookie("token", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" }).json({ ok: true }));
router.get("/profile", auth, (req, res) => res.json({ user: safe(req.user) }));
module.exports = router;
