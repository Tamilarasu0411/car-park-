const jwt = require("jsonwebtoken");
const User = require("../models/User");
module.exports = async function auth(req, res, next) {
  try {
    const cookie = (req.headers.cookie || "").split(";").map(value => value.trim()).find(value => value.startsWith("token="));
    const token = (cookie ? decodeURIComponent(cookie.slice(6)) : "") || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Authentication required" });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: "Invalid session" });
    req.user = user; next();
  } catch { res.status(401).json({ error: "Invalid or expired session" }); }
};
module.exports.admin = (req, res, next) => req.user?.role === "Admin" ? next() : res.status(403).json({ error: "Administrator access required" });
