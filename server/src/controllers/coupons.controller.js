import mongoose from "mongoose"
import { Coupon, COUPON_TYPES } from "../models/Coupon.js"
import { toPublicCoupon } from "../lib/coupons.js"
import { logEvent } from "../models/Event.js"

// Admin-only end to end — there is no public "list coupons" endpoint. A
// buyer discovers a code the way real ecommerce promo codes work (told
// directly, or via a banner/campaign), not by browsing an API that would
// hand every code to anyone who asked. The buyer-facing surface is entirely
// in cart.controller.js's apply/remove-coupon actions.

function parseNumber(value) {
  if (value === undefined || value === null || value === "") return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : NaN
}

// Returns an i18n key (resolved by the caller via req.t) rather than a
// composed string, same discipline as every other controller in this app —
// validation prose has to be translatable, not just the happy path.
function validateFields(body, t, { partial = false } = {}) {
  const { code, type, value, minOrderValue, maxDiscount, usageLimit, expiresAt } = body

  if (!partial || code !== undefined) {
    if (!code || !String(code).trim()) return t("errors.coupon.codeRequired")
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(String(code).trim())) return t("errors.coupon.codeFormat")
  }
  if (!partial || type !== undefined) {
    if (!COUPON_TYPES.includes(type)) return t("errors.coupon.typeInvalid", { options: COUPON_TYPES.join(", ") })
  }
  const effectiveType = type !== undefined ? type : body.__existingType
  if (!partial || value !== undefined) {
    const v = parseNumber(value)
    if (v === undefined && !partial) return t("errors.coupon.valueRequired")
    if (v !== undefined) {
      if (Number.isNaN(v) || v <= 0) return t("errors.coupon.valuePositive")
      if (effectiveType === "percent" && v > 90) return t("errors.coupon.percentTooHigh")
    }
  }
  if (minOrderValue !== undefined) {
    const v = parseNumber(minOrderValue)
    if (v !== undefined && (Number.isNaN(v) || v < 0)) return t("errors.coupon.minOrderInvalid")
  }
  if (maxDiscount !== undefined) {
    const v = parseNumber(maxDiscount)
    if (v !== undefined && (Number.isNaN(v) || v <= 0)) return t("errors.coupon.maxDiscountInvalid")
  }
  if (usageLimit !== undefined) {
    const v = parseNumber(usageLimit)
    if (v !== undefined && (Number.isNaN(v) || v < 1 || !Number.isInteger(v))) return t("errors.coupon.usageLimitInvalid")
  }
  if (expiresAt !== undefined && expiresAt !== "" && expiresAt !== null) {
    if (Number.isNaN(new Date(expiresAt).getTime())) return t("errors.coupon.expiryInvalid")
  }
  return null
}

export async function adminList(req, res) {
  const coupons = await Coupon.find({}).sort({ createdAt: -1 }).lean()
  res.json({ coupons: coupons.map(toPublicCoupon) })
}

export async function create(req, res) {
  const error = validateFields(req.body, req.t)
  if (error) return res.status(400).json({ error })

  const { code, type, value, description, minOrderValue, maxDiscount, usageLimit, expiresAt } = req.body

  let coupon
  try {
    coupon = await Coupon.create({
      code: String(code).trim(),
      type,
      value: Number(value),
      description: (description || "").trim(),
      minOrderValue: minOrderValue !== undefined && minOrderValue !== "" ? Number(minOrderValue) : 0,
      maxDiscount: maxDiscount !== undefined && maxDiscount !== "" ? Number(maxDiscount) : undefined,
      usageLimit: usageLimit !== undefined && usageLimit !== "" ? Number(usageLimit) : undefined,
      expiresAt: expiresAt || undefined,
    })
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: req.t("errors.coupon.codeTaken", { code: String(code).trim().toUpperCase() }) })
    }
    throw err
  }

  await logEvent("coupon_created", req.userId, { couponId: coupon._id, code: coupon.code })
  res.status(201).json({ coupon: toPublicCoupon(coupon) })
}

export async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.coupon.notFound") })

  const coupon = await Coupon.findById(req.params.id)
  if (!coupon) return res.status(404).json({ error: req.t("errors.coupon.notFound") })

  const error = validateFields({ ...req.body, __existingType: coupon.type }, req.t, { partial: true })
  if (error) return res.status(400).json({ error })

  const { code, type, value, description, minOrderValue, maxDiscount, usageLimit, expiresAt, active, clearMaxDiscount, clearUsageLimit, clearExpiresAt } =
    req.body

  if (code !== undefined) coupon.code = String(code).trim()
  if (type !== undefined) coupon.type = type
  if (value !== undefined) coupon.value = Number(value)
  if (description !== undefined) coupon.description = description.trim()
  if (minOrderValue !== undefined) coupon.minOrderValue = Number(minOrderValue) || 0
  if (clearMaxDiscount === "true" || clearMaxDiscount === true) coupon.maxDiscount = undefined
  else if (maxDiscount !== undefined && maxDiscount !== "") coupon.maxDiscount = Number(maxDiscount)
  if (clearUsageLimit === "true" || clearUsageLimit === true) coupon.usageLimit = undefined
  else if (usageLimit !== undefined && usageLimit !== "") coupon.usageLimit = Number(usageLimit)
  if (clearExpiresAt === "true" || clearExpiresAt === true) coupon.expiresAt = undefined
  else if (expiresAt !== undefined && expiresAt !== "") coupon.expiresAt = expiresAt
  // Multipart/JSON boolean coming from the client either as a real boolean or
  // the string "false" — both have to mean off.
  if (active !== undefined) coupon.active = active !== "false" && active !== false

  try {
    await coupon.save()
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: req.t("errors.coupon.codeTaken", { code: coupon.code }) })
    throw err
  }

  await logEvent("coupon_updated", req.userId, { couponId: coupon._id, code: coupon.code })
  res.json({ coupon: toPublicCoupon(coupon) })
}

export async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.coupon.notFound") })

  const coupon = await Coupon.findById(req.params.id)
  if (!coupon) return res.status(404).json({ error: req.t("errors.coupon.notFound") })

  // Past orders snapshot the code + discount they used (see Order model), so
  // deleting the Coupon document itself never breaks order history — nothing
  // to guard here, unlike Category's "still referenced" check.
  await coupon.deleteOne()

  await logEvent("coupon_deleted", req.userId, { couponId: coupon._id, code: coupon.code })
  res.status(204).end()
}
