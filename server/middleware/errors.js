function errorHandler(err, _req, res, _next) {
  if (err.code === 11000) return res.status(409).json({ error: "A record with that value already exists" });
  if (err.name === "ValidationError") return res.status(400).json({ error: Object.values(err.errors).map(x => x.message).join(". ") });
  if (err.name === "CastError") return res.status(400).json({ error: "Invalid identifier" });
  const status = err.status || 500;
  res.status(status).json({ error: status >= 500 ? "Server error" : err.message });
}
module.exports = { errorHandler };
