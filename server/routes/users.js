const router = require("express").Router();
const bcrypt = require("bcryptjs");
const auth = require("../middleware/auth");
const User = require("../models/User");
router.use(auth);
router.get("/me", (req, res) => res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, phone: req.user.phone, role: req.user.role } }));
router.put("/me", async (req, res, next) => { try { const { name, phone } = req.body || {}; if (typeof name !== "string" || name.trim().length < 2) return res.status(400).json({ error: "Name must contain at least 2 characters" }); const user = await User.findByIdAndUpdate(req.user.id, { name: name.trim(), phone: String(phone || "").trim() }, { new: true, runValidators: true }); res.json({ user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role } }); } catch (e) { next(e); } });
router.put("/change-password", async (req, res) => { const { currentPassword, newPassword } = req.body || {}; const user = await User.findById(req.user.id).select("+password"); if (typeof newPassword !== "string" || newPassword.length < 8) return res.status(400).json({ error: "New password must be at least 8 characters" }); if (!(await bcrypt.compare(currentPassword || "", user.password))) return res.status(400).json({ error: "Current password is incorrect" }); user.password = await bcrypt.hash(newPassword, 12); await user.save(); res.json({ ok: true }); });
module.exports = router;
