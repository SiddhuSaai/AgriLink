import mongoose from "mongoose"
import { Cart } from "../models/Cart.js"
import { Product } from "../models/Product.js"
import { evaluateCoupon, formatPrice } from "../lib/coupons.js"

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ owner: userId })
  if (!cart) cart = await Cart.create({ owner: userId, items: [] })
  return cart
}

// Finds a variant subdocument on a lean product object.
function findVariant(product, variantId) {
  return (product.variants || []).find((v) => String(v._id) === String(variantId))
}

// Populate, then drop any line whose product OR variant no longer resolves.
//
// A product deleted by its farmer (or a pack size removed from a listing) after
// it went in someone's cart leaves a dangling line, and every consumer of this
// payload reads `item.product.title` / `.images` — so an un-pruned null is a
// blank screen on the cart page, not a graceful "item unavailable".
//
// The prune is persisted rather than filtered on the way out: leaving the dead
// reference in the document means re-pruning it on every single read forever.
async function loadCart(userId) {
  const cart = await getOrCreateCart(userId)
  await cart.populate("items.product", "-embedding")

  const live = cart.items.filter((item) => item.product && findVariant(item.product, item.variantId))
  if (live.length !== cart.items.length) {
    cart.items = live
    await Cart.updateOne(
      { owner: userId },
      { $set: { items: live.map((i) => ({ product: i.product._id, variantId: i.variantId, quantity: i.quantity })) } }
    )
  }
  return cart
}

// Everything the cart page needs to render totals, warnings and the applied
// coupon without doing its own price arithmetic across several shapes of data.
//
// Async because the coupon (if any) is re-evaluated against the CURRENT
// subtotal on every read, not trusted from whatever it computed to last time
// — the whole point of storing only the code (see Cart.js) is that removing
// an item can drop the order below a coupon's minimum, and that has to show
// up the next time the cart is read, not just at checkout.
async function summarize(cart) {
  const items = cart.items || []

  let subtotal = 0
  let savings = 0
  const issues = []

  for (const item of items) {
    const variant = findVariant(item.product, item.variantId)
    if (!variant) continue

    subtotal += variant.price * item.quantity
    if (variant.mrp && variant.mrp > variant.price) savings += (variant.mrp - variant.price) * item.quantity

    // Surfaced on the cart page instead of only at checkout — discovering
    // "not enough stock" after typing in a delivery address is a bad way to
    // find out.
    if (item.product.status === "rejected") {
      issues.push({ productId: item.product._id, variantId: item.variantId, title: item.product.title, reason: "no_longer_available", available: 0 })
    } else if (item.quantity > variant.quantity) {
      issues.push({
        productId: item.product._id,
        variantId: item.variantId,
        title: `${item.product.title} (${variant.label})`,
        reason: "insufficient_stock",
        available: variant.quantity,
      })
    }
  }

  let coupon = null
  if (cart.couponCode) {
    const result = await evaluateCoupon(cart.couponCode, subtotal)
    coupon = result.ok
      ? {
          code: result.coupon.code,
          type: result.coupon.type,
          value: result.coupon.value,
          description: result.coupon.description,
          discount: result.discount,
        }
      : {
          code: cart.couponCode,
          invalid: true,
          reason: result.reason,
          shortfall: result.shortfall,
          minOrderValue: result.minOrderValue,
          discount: 0,
        }
  }

  const discount = coupon && !coupon.invalid ? coupon.discount : 0

  return {
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    subtotal,
    savings,
    coupon,
    discount,
    total: Math.max(subtotal - discount, 0),
    issues,
  }
}

export async function getCart(req, res) {
  const cart = await loadCart(req.userId)
  res.json({ cart, summary: await summarize(cart) })
}

export async function addItem(req, res) {
  const { productId, variantId, quantity = 1 } = req.body
  if (!productId) return res.status(400).json({ error: req.t("errors.cart.productIdRequired") })
  if (!mongoose.isValidObjectId(productId)) return res.status(404).json({ error: req.t("errors.product.notFound") })

  const qty = Number(quantity)
  if (!Number.isInteger(qty) || qty < 1) return res.status(400).json({ error: req.t("errors.cart.invalidQuantity") })

  const product = await Product.findById(productId).select("variants status title owner").lean()
  if (!product || product.status === "rejected") return res.status(404).json({ error: req.t("errors.product.notFound") })
  if (String(product.owner) === String(req.userId)) {
    return res.status(400).json({ error: req.t("errors.cart.ownListing") })
  }

  // No variantId means "whatever the default is" — the cheapest pack size,
  // matching the price the storefront tile advertised and the button the buyer
  // most likely clicked from a grid card.
  const variants = product.variants || []
  if (!variants.length) return res.status(400).json({ error: req.t("errors.cart.noVariants") })

  const variant = variantId
    ? findVariant(product, variantId)
    : variants.reduce((min, v) => (v.price < min.price ? v : min), variants[0])
  if (!variant) return res.status(404).json({ error: req.t("errors.product.variantMissing") })

  const cart = await getOrCreateCart(req.userId)
  const existing = cart.items.find(
    (i) => String(i.product) === String(productId) && String(i.variantId) === String(variant._id)
  )
  const nextQuantity = existing ? existing.quantity + qty : qty

  // Three separate keys rather than one sentence assembled from fragments:
  // the "you already have N in your cart" clause does not sit at the end of
  // the sentence in every language, so it cannot be appended.
  if (nextQuantity > variant.quantity) {
    const vars = { available: variant.quantity, label: variant.label, title: product.title, inCart: existing?.quantity }
    return res.status(400).json({
      error:
        variant.quantity === 0
          ? req.t("errors.cart.variantOutOfStock", vars)
          : existing
            ? req.t("errors.cart.variantLimitedInCart", vars)
            : req.t("errors.cart.variantLimited", vars),
    })
  }

  if (existing) existing.quantity = nextQuantity
  else cart.items.push({ product: productId, variantId: variant._id, quantity: qty })

  await cart.save()
  const populated = await loadCart(req.userId)
  res.status(201).json({ cart: populated, summary: await summarize(populated) })
}

export async function updateItem(req, res) {
  const quantity = Number(req.body.quantity)
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: req.t("errors.cart.invalidQuantity") })
  }

  const { productId, variantId } = req.params
  const cart = await getOrCreateCart(req.userId)
  const item = cart.items.find(
    (i) => String(i.product) === String(productId) && String(i.variantId) === String(variantId)
  )
  if (!item) return res.status(404).json({ error: req.t("errors.cart.itemNotInCart") })

  const product = await Product.findById(productId).select("variants title").lean()
  if (!product) return res.status(404).json({ error: req.t("errors.product.notFound") })
  const variant = findVariant(product, variantId)
  if (!variant) return res.status(404).json({ error: req.t("errors.product.variantMissing") })

  if (quantity > variant.quantity) {
    return res.status(400).json({ error: req.t("errors.cart.variantLimited", { available: variant.quantity, label: variant.label, title: product.title }) })
  }

  item.quantity = quantity
  await cart.save()
  const populated = await loadCart(req.userId)
  res.json({ cart: populated, summary: await summarize(populated) })
}

export async function removeItem(req, res) {
  const { productId, variantId } = req.params
  await Cart.updateOne({ owner: req.userId }, { $pull: { items: { product: productId, variantId } } })
  const cart = await loadCart(req.userId)
  res.json({ cart, summary: await summarize(cart) })
}

export async function clearCart(req, res) {
  await Cart.updateOne({ owner: req.userId }, { $set: { items: [] } }, { upsert: false })
  res.status(204).end()
}

// Applying a coupon only ever WRITES the code — the discount it's worth is
// never persisted (see Cart.js), so this is really just "remember what the
// buyer typed" plus a preview of what it's worth right now via summarize().
// The real, binding redemption — including the usage-limit compare-and-set —
// happens once, transactionally, at checkout (see orders.controller.js).
export async function applyCoupon(req, res) {
  const code = String(req.body.code || "").trim()
  if (!code) return res.status(400).json({ error: req.t("errors.coupon.codeRequired") })

  const cart = await loadCart(req.userId)
  // Only `.subtotal` is used here — this also re-evaluates whatever coupon
  // was already applied, which is thrown away, but that's one cheap extra
  // lookup against re-deriving the subtotal math a second way.
  const { subtotal, itemCount } = await summarize(cart)
  if (itemCount === 0) return res.status(400).json({ error: req.t("errors.order.cartEmpty") })

  const result = await evaluateCoupon(code, subtotal)
  if (!result.ok) {
    return res.status(400).json({ error: couponErrorMessage(req, result) })
  }

  cart.couponCode = result.coupon.code
  await cart.save()

  res.json({ cart, summary: await summarize(cart) })
}

export async function removeCoupon(req, res) {
  const cart = await getOrCreateCart(req.userId)
  cart.couponCode = null
  await cart.save()
  const populated = await loadCart(req.userId)
  res.json({ cart: populated, summary: await summarize(populated) })
}

// Turns evaluateCoupon's structured { reason, ... } into the right i18n
// string — centralised here since both applyCoupon and, indirectly via the
// same reasons, the cart summary need the same mapping. Takes the whole
// request (not just req.t) because the "add ₹40 more" case has to format a
// currency amount into the sentence, and that needs req.lang too — see
// lib/coupons.js's formatPrice for why this can't just be "₹" + the number.
function couponErrorMessage(req, result) {
  const { t, lang } = req
  switch (result.reason) {
    case "notFound":
      return t("errors.coupon.notFoundCode")
    case "inactive":
      return t("errors.coupon.inactiveCode")
    case "expired":
      return t("errors.coupon.expiredCode")
    case "exhausted":
      return t("errors.coupon.exhaustedCode")
    case "belowMinimum":
      return t("errors.coupon.belowMinimum", {
        minOrderValue: formatPrice(result.minOrderValue, lang),
        shortfall: formatPrice(result.shortfall, lang),
      })
    case "noDiscount":
      return t("errors.coupon.noDiscount")
    default:
      return t("errors.coupon.notFoundCode")
  }
}
