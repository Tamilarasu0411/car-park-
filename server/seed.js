require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const Parking = require("./models/Parking");

async function seed() {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in .env first.");
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/parkwise");
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  let admin = await User.findOne({ email });
  if (!admin) admin = await User.create({ name: "Parkwise Admin", email, password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12), role: "Admin" });
  else if (admin.role !== "Admin") { admin.role = "Admin"; await admin.save(); }
  const locations = [
    { name: "MG Road Parking Hub", address: "MG Road, Bengaluru, Karnataka 560001", hourlyPrice: 40, spaces: [{ identifier: "A-24", covered: true }, { identifier: "A-25", covered: true }, { identifier: "A-26", covered: true }] },
    { name: "Church Street Parking", address: "Church Street, Bengaluru, Karnataka 560001", hourlyPrice: 50, spaces: [{ identifier: "B-12", covered: true, evCharging: true }, { identifier: "B-13", covered: true }] },
    { name: "Cubbon Park Parking", address: "Kasturba Road, Bengaluru, Karnataka 560001", hourlyPrice: 30, spaces: [{ identifier: "C-08", evCharging: true }, { identifier: "C-09" }] },
  ];
  for (const row of locations) await Parking.updateOne({ name: row.name }, { $setOnInsert: { ...row, location: "Bengaluru, India", totalCapacity: row.spaces.length, availableCapacity: row.spaces.length, facilities: ["CCTV", "24/7 security"], operatingHours: "06:00–23:00", status: "Open" } }, { upsert: true });
  console.log(`Seeded demo parking locations and administrator ${admin.email}. Sample parking data is illustrative.`);
  await mongoose.disconnect();
}
seed().catch(async error => { console.error(error.message); await mongoose.disconnect().catch(() => {}); process.exitCode = 1; });
