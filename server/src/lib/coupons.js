import { Coupon } from "../models/Coupon.js"
import { DEFAULT_LANGUAGE } from "../i18n/index.js"

// Same convention as lib/fairPrice.js's own private formatPrice: a server-
// composed sentence that needs to say "₹40" interpolates a PRE-FORMATTED
// string, never a bare number with "₹" hardcoded into the translation
// template — the symbol's position and the digit grouping (India's
// 1,23,456 lakh style) both depend on locale, which only Intl gets right
// for all four languages at once. All four map to an "-IN" tag on purpose —
// same table as packages/shared/src/i18n/languages.js.
const LOCALES = { en: "en-IN", ta: "ta-IN", hi: "hi-IN", te: "te-IN" }

export function formatPrice(amount, lang) {
  return new Intl.NumberFormat(LOCALES[lang] || LOCALES[DEFAULT_LANGUAGE], {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount)
}

// Shared between the cart (where a code is previewed against the current
// subtotal, non-transactionally, purely to show the buyer what they'd save)
// and checkout (where the same check runs again, for real, inside the order
// transaction). Both call this rather than duplicating the rules, so a coupon
// can never appear valid in the cart and then be silently rejected — or worse,
// silently APPLIED differently — at checkout.
//
// Returns { ok: true, discount, coupon } or { ok: false, reason, shortfall? }.
// `reason` is one of a fixed set of i18n keys under errors.coupon.* — the
// caller decides how to phrase it (cart vs. checkout read slightly
// differently), this function only decides whether the code is honoured and
// for how much.
export async function evaluateCoupon(code, subtotal) {
  const normalized = String(code || "").trim().toUpperCase()
  if (!normalized) return { ok: false, reason: "empty" }

  const coupon = await Coupon.findOne({ code: normalized })
  if (!coupon) return { ok: false, reason: "notFound" }
  if (!coupon.active) return { ok: false, reason: "inactive" }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) return { ok: false, reason: "expired" }
  if (coupon.usageLimit != null && coupon.timesUsed >= coupon.usageLimit) return { ok: false, reason: "exhausted" }
  if (subtotal < coupon.minOrderValue) {
    return { ok: false, reason: "belowMinimum", shortfall: Math.ceil(coupon.minOrderValue - subtotal), minOrderValue: coupon.minOrderValue }
  }

  const discount = computeDiscount(coupon, subtotal)
  if (discount <= 0) return { ok: false, reason: "noDiscount" }

  return { ok: true, discount, coupon }
}

// A flat discount is capped at the subtotal (never a negative total); a
// percent discount is additionally capped at maxDiscount when the admin set
// one. Rounded to the rupee — this marketplace has no fractional currency
// anywhere else in the data model either.
export function computeDiscount(coupon, subtotal) {
  if (coupon.type === "flat") {
    return Math.min(Math.round(coupon.value), subtotal)
  }
  const raw = (subtotal * coupon.value) / 100
  const capped = coupon.maxDiscount != null ? Math.min(raw, coupon.maxDiscount) : raw
  return Math.min(Math.round(capped), subtotal)
}

export function toPublicCoupon(coupon) {
  return {
    _id: coupon._id,
    code: coupon.code,
    description: coupon.description,
    type: coupon.type,
    value: coupon.value,
    minOrderValue: coupon.minOrderValue,
    maxDiscount: coupon.maxDiscount,
    usageLimit: coupon.usageLimit,
    timesUsed: coupon.timesUsed,
    expiresAt: coupon.expiresAt,
    active: coupon.active,
  }
}
