import bcrypt from "bcryptjs"
import { User, PHONE_PATTERN } from "../models/User.js"
import { Document } from "../models/Document.js"
import { Chunk } from "../models/Chunk.js"
import { Conversation } from "../models/Conversation.js"
import { Message } from "../models/Message.js"
import { Event, logEvent } from "../models/Event.js"
import { Product } from "../models/Product.js"
import { Cart } from "../models/Cart.js"
import { Order } from "../models/Order.js"
import { Offer } from "../models/Offer.js"
import { Review } from "../models/Review.js"
import { OtpToken, issueOtp, verifyOtp } from "../models/OtpToken.js"
import { deleteFile } from "../lib/gridfs.js"
import { env } from "../config/env.js"
import { signToken } from "../middleware/auth.js"

function toPublicUser(user) {
  return { id: user._id, name: user.name, phone: user.phone, email: user.email, role: user.role, verified: user.verified }
}

// Admin is never self-registerable through the API — created only by
// scripts/bootstrapAdmin.js, which reads credentials from the environment.
const SELF_REGISTERABLE_ROLES = ["farmer", "buyer"]

// Accepts "+919876543210", "919876543210", "9876543210", or the same with
// spaces/dashes — normalizes to canonical "+91XXXXXXXXXX" or returns null.
function normalizePhone(raw) {
  if (!raw) return null
  const digits = String(raw).replace(/[\s-]/g, "")
  const withCountryCode = digits.startsWith("+91")
    ? digits
    : digits.startsWith("91") && digits.length === 12
      ? `+${digits}`
      : `+91${digits}`
  return PHONE_PATTERN.test(withCountryCode) ? withCountryCode : null
}

// Step 1 of the phone/OTP flow. Two jobs: tell the client whether to render a
// "log in" (OTP only) or "create account" (name + OTP) screen, and actually
// issue the OTP. Also catches the case where a number is already registered
// under the *other* role before the client wastes a round trip on a register
// call that would 409.
//
// `devCode` is only ever populated in demo mode (see config/env.js) — that's
// what lets the login screen show the code instead of leaving a tester stuck
// with no SMS provider. With OTP_DEMO_MODE=false it is absent and the code
// exists only in the server log.
export async function checkPhone(req, res) {
  const { role } = req.body
  const phone = normalizePhone(req.body.phone)
  if (!phone) return res.status(400).json({ error: req.t("errors.auth.invalidPhone") })
  if (!SELF_REGISTERABLE_ROLES.includes(role)) return res.status(400).json({ error: req.t("errors.auth.invalidRole") })

  const user = await User.findOne({ phone })
  if (user && user.role !== role) {
    // Deliberately no OTP issued here — there's nothing the client can do
    // with it on this app, and issuing one would invalidate any code the
    // user legitimately has outstanding on the app they actually belong to.
    return res.json({ status: "role_mismatch", actualRole: user.role })
  }

  const status = user ? "existing" : "new"
  const { code, expiresInSeconds } = await issueOtp(phone, status === "new" ? "register" : "login")

  res.json({
    status,
    phone,
    expiresInSeconds,
    ...(env.otpDemoMode ? { devCode: code } : {}),
  })
}

export async function register(req, res) {
  const { name, role, otp } = req.body
  const phone = normalizePhone(req.body.phone)

  if (!phone) return res.status(400).json({ error: req.t("errors.auth.invalidPhone") })
  if (!name || !name.trim()) return res.status(400).json({ error: req.t("errors.auth.nameRequired") })
  if (!SELF_REGISTERABLE_ROLES.includes(role)) return res.status(400).json({ error: req.t("errors.auth.invalidRole") })

  // Check the number is free BEFORE consuming the OTP — otherwise a duplicate
  // registration attempt burns a valid single-use code for nothing.
  const existing = await User.findOne({ phone })
  if (existing) return res.status(409).json({ error: req.t("errors.auth.phoneTaken") })

  // Not run through req.t: verifyOtp composes its own prose (it counts the
  // attempts left), so the string is already built by the time it gets here.
  // Localizing it means models/OtpToken.js returning a key + vars instead.
  const check = await verifyOtp(phone, otp)
  if (!check.ok) return res.status(401).json({ error: check.error })

  let user
  try {
    user = await User.create({ name: name.trim(), phone, role })
  } catch (err) {
    // Two registrations racing on the same number — the sparse unique index
    // on User.phone is the real guard, the findOne above is just the fast path.
    if (err.code === 11000) return res.status(409).json({ error: req.t("errors.auth.phoneTaken") })
    throw err
  }
  await logEvent("signup", user._id, { name: user.name, role: user.role })

  res.status(201).json({ token: signToken(user), user: toPublicUser(user) })
}

// Single endpoint, two credential shapes: {phone, otp} for farmer/buyer,
// {email, password} for admin (bootstrap-only account, never phone-based).
export async function login(req, res) {
  if (req.body.phone !== undefined) return loginWithPhone(req, res)
  return loginWithPassword(req, res)
}

async function loginWithPhone(req, res) {
  const { otp } = req.body
  const phone = normalizePhone(req.body.phone)
  if (!phone) return res.status(400).json({ error: req.t("errors.auth.invalidPhone") })

  const user = await User.findOne({ phone })
  if (!user) return res.status(404).json({ error: req.t("errors.auth.noAccountForPhone") })

  const check = await verifyOtp(phone, otp)
  if (!check.ok) return res.status(401).json({ error: check.error })

  await logEvent("login", user._id, { name: user.name })
  res.json({ token: signToken(user), user: toPublicUser(user) })
}

async function loginWithPassword(req, res) {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ error: req.t("errors.auth.emailPasswordRequired") })

  const user = await User.findOne({ email: String(email).toLowerCase() })
  if (!user || !user.passwordHash) return res.status(401).json({ error: req.t("errors.auth.invalidCredentials") })

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) return res.status(401).json({ error: req.t("errors.auth.invalidCredentials") })

  await logEvent("login", user._id, { name: user.name })
  res.json({ token: signToken(user), user: toPublicUser(user) })
}

export async function me(req, res) {
  const user = await User.findById(req.userId)
  if (!user) return res.status(404).json({ error: req.t("errors.auth.userNotFound") })
  res.json({ user: toPublicUser(user) })
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function updateMe(req, res) {
  const { name, email } = req.body
  if (!name || !name.trim()) return res.status(400).json({ error: req.t("errors.auth.nameRequired") })

  const update = { $set: { name: name.trim() } }
  // Reusing the same sparse-unique `email` field admin login uses — a farmer
  // or buyer setting a contact email doesn't collide with that as long as no
  // two accounts claim the same address. Clearing it back out uses $unset,
  // not $set to "", so it stays truly absent for the sparse index rather
  // than becoming a second doc with email: "" colliding with another.
  if (email !== undefined) {
    const trimmed = email.trim()
    if (trimmed) {
      if (!EMAIL_PATTERN.test(trimmed)) return res.status(400).json({ error: req.t("errors.auth.invalidEmail") })
      update.$set.email = trimmed.toLowerCase()
    } else {
      update.$unset = { email: "" }
    }
  }

  let user
  try {
    user = await User.findByIdAndUpdate(req.userId, update, { new: true })
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: req.t("errors.auth.emailTaken") })
    throw err
  }
  if (!user) return res.status(404).json({ error: req.t("errors.auth.userNotFound") })
  res.json({ user: toPublicUser(user) })
}

// Cascades: everything this user owns goes with them, across every collection
// — nothing left orphaned pointing at a deleted owner, and no GridFS blobs
// left behind with no document referencing them (those would silently eat the
// M0 cluster's 512MB with no UI anywhere that could find them again).
export async function deleteMe(req, res) {
  const userId = req.userId

  const user = await User.findById(userId)
  if (!user) return res.status(404).json({ error: req.t("errors.auth.userNotFound") })

  const [products, documents] = await Promise.all([
    Product.find({ owner: userId }).select("images"),
    Document.find({ owner: userId }).select("gridFsId"),
  ])
  const fileIds = [
    ...products.flatMap((p) => p.images || []),
    ...documents.map((d) => d.gridFsId).filter(Boolean),
  ]
  // Each delete is individually caught: a blob that's already gone must not
  // abort the rest of the cascade and leave the account half-deleted.
  await Promise.all(fileIds.map((id) => deleteFile(id).catch(() => {})))

  await Promise.all([
    Chunk.deleteMany({ owner: userId }),
    Document.deleteMany({ owner: userId }),
    Conversation.deleteMany({ owner: userId }),
    Message.deleteMany({ owner: userId }),
    Event.deleteMany({ owner: userId }),
    Product.deleteMany({ owner: userId }),
    Cart.deleteMany({ owner: userId }),
    Order.deleteMany({ $or: [{ buyer: userId }, { farmer: userId }] }),
    Offer.deleteMany({ $or: [{ buyer: userId }, { farmer: userId }] }),
    Review.deleteMany({ buyer: userId }),
    ...(user.phone ? [OtpToken.deleteMany({ phone: user.phone })] : []),
  ])
  await User.findByIdAndDelete(userId)
  res.status(204).end()
}
