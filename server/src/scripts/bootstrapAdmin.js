import bcrypt from "bcryptjs"
import mongoose from "mongoose"
import { connectDB } from "../config/db.js"
import { User } from "../models/User.js"
import { env } from "../config/env.js"

// The one account that cannot be created through the app.
//
// Farmers and buyers self-register by phone + OTP. An admin can moderate every
// listing and see every user, so it deliberately has no self-registration path
// anywhere in the API (auth.controller.js hard-rejects role: "admin" no matter
// what a raw request sends). This script is the only way one comes into
// existence, and it reads its credentials from the environment — nothing about
// the admin identity is baked into source.
//
// Idempotent: run it again after changing ADMIN_PASSWORD in .env to rotate the
// password rather than creating a second admin.
async function main() {
  const { adminEmail, adminPassword, adminName } = env

  if (!adminEmail || !adminPassword) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first, then re-run.")
    process.exit(1)
  }
  if (adminPassword.length < 8) {
    console.error("ADMIN_PASSWORD must be at least 8 characters.")
    process.exit(1)
  }

  await connectDB()

  const email = adminEmail.toLowerCase().trim()
  const passwordHash = await bcrypt.hash(adminPassword, 10)

  const existing = await User.findOne({ email })
  if (existing) {
    existing.name = adminName
    existing.passwordHash = passwordHash
    existing.role = "admin"
    existing.verified = true
    await existing.save()
    console.log(`Updated existing admin: ${email}`)
    console.log("(password re-hashed from ADMIN_PASSWORD)")
  } else {
    await User.create({ name: adminName, email, passwordHash, role: "admin", verified: true })
    console.log(`Created admin: ${email}`)
  }

  const otherAdmins = await User.countDocuments({ role: "admin", email: { $ne: email } })
  if (otherAdmins > 0) {
    console.warn(`\nHeads up: ${otherAdmins} other admin account(s) exist on this database.`)
  }

  console.log("\nSign in at the admin app with that email and the ADMIN_PASSWORD from server/.env.")
  await mongoose.disconnect()
  process.exit(0)
}

main().catch(async (err) => {
  console.error("Bootstrap failed:", err.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
