import mongoose from "mongoose"
import crypto from "node:crypto"
import { env } from "../config/env.js"

// A real, expiring one-time-passcode record — not a constant compared in
// source. There's no SMS provider wired up (deliberate: nothing that can be
// rate-limited, cost money, or go down mid-demo), so `sendOtp` below is the
// single seam a Twilio/MSG91 call would slot into, and everything around it —
// issuance, expiry, attempt limiting, single-use consumption — is real.
//
// `expiresAt` carries a TTL index: MongoDB's background reaper deletes the
// document once that timestamp passes, so expired codes clean themselves up
// without a cron job. That's the enforcement mechanism, but verification also
// checks `expiresAt` explicitly — the reaper only runs about once a minute,
// so a just-expired code can still be sitting in the collection.
const otpTokenSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true },
    // Stored hashed, same reasoning as a password: a leaked DB snapshot
    // shouldn't hand over live login codes.
    codeHash: { type: String, required: true },
    purpose: { type: String, enum: ["login", "register"], required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
)

otpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const OtpToken = mongoose.model("OtpToken", otpTokenSchema)

export const MAX_OTP_ATTEMPTS = 5

function hashCode(code) {
  return crypto.createHash("sha256").update(String(code)).digest("hex")
}

function generateCode() {
  // Demo mode pins the code so a judge/tester is never locked out by a
  // missing SMS. Otherwise a real random 6-digit code — crypto.randomInt,
  // not Math.random, since this is an auth credential.
  if (env.otpDemoMode) return env.otpDemoCode
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0")
}

// Issues a fresh code for a phone number, invalidating any outstanding one so
// only the most recently sent code ever works.
export async function issueOtp(phone, purpose) {
  await OtpToken.deleteMany({ phone })

  const code = generateCode()
  await OtpToken.create({
    phone,
    codeHash: hashCode(code),
    purpose,
    expiresAt: new Date(Date.now() + env.otpTtlSeconds * 1000),
  })

  // Where a real SMS send would go. In demo mode the code is also returned to
  // the caller (see auth.controller.js) so the login screen can display it.
  console.log(`[otp] issued for ${phone} (${purpose})${env.otpDemoMode ? ` -> ${code}` : ""}`)

  return { code, expiresInSeconds: env.otpTtlSeconds }
}

// Returns { ok: true } or { ok: false, error } — single-use: a correct code is
// consumed on success so it can't be replayed.
export async function verifyOtp(phone, code) {
  if (!code || !/^\d{6}$/.test(String(code).trim())) {
    return { ok: false, error: "Enter the 6-digit code" }
  }

  const token = await OtpToken.findOne({ phone }).sort({ createdAt: -1 })
  if (!token) return { ok: false, error: "No code was requested for this number — tap Resend" }

  // The TTL reaper runs roughly once a minute, so a document can outlive its
  // own expiry — check the timestamp rather than trusting its absence.
  if (token.expiresAt.getTime() <= Date.now()) {
    await OtpToken.deleteOne({ _id: token._id })
    return { ok: false, error: "That code expired — tap Resend to get a new one" }
  }

  if (token.attempts >= MAX_OTP_ATTEMPTS) {
    await OtpToken.deleteOne({ _id: token._id })
    return { ok: false, error: "Too many incorrect attempts — tap Resend to get a new code" }
  }

  if (token.codeHash !== hashCode(String(code).trim())) {
    await OtpToken.updateOne({ _id: token._id }, { $inc: { attempts: 1 } })
    const left = MAX_OTP_ATTEMPTS - token.attempts - 1
    return { ok: false, error: left > 0 ? `Incorrect code — ${left} attempt${left === 1 ? "" : "s"} left` : "Incorrect code" }
  }

  await OtpToken.deleteOne({ _id: token._id })
  return { ok: true }
}
