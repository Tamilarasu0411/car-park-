const router = require("express").Router();
const Vehicle = require("../models/Vehicle");
const auth = require("../middleware/auth");
router.use(auth);
router.get("/my", async (req, res, next) => { try { res.json({ vehicles: await Vehicle.find({ user: req.user.id }).sort({ createdAt: -1 }) }); } catch (e) { next(e); } });
router.post("/", async (req, res, next) => { try { const { registrationNumber, type, model, color } = req.body || {}; if (!registrationNumber || !type) return res.status(400).json({ error: "Registration number and vehicle type are required" }); const vehicle = await Vehicle.create({ user: req.user.id, registrationNumber, type, model, color }); res.status(201).json({ vehicle }); } catch (e) { next(e); } });
router.put("/:id", async (req, res, next) => { try { const updates = {}; for (const key of ["registrationNumber", "type", "model", "color"]) if (req.body?.[key] !== undefined) updates[key] = req.body[key]; const v = await Vehicle.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, updates, { new: true, runValidators: true }); if (!v) return res.status(404).json({ error: "Vehicle not found" }); res.json({ vehicle: v }); } catch (e) { next(e); } });
router.delete("/:id", async (req, res, next) => { try { const v = await Vehicle.findOneAndDelete({ _id: req.params.id, user: req.user.id }); if (!v) return res.status(404).json({ error: "Vehicle not found" }); res.json({ ok: true }); } catch (e) { next(e); } });
module.exports = router;
