import mongoose from "mongoose"
import { Cart } from "../models/Cart.js"
import { Order, ORDER_STATUSES, ALLOWED_TRANSITIONS, isTerminal } from "../models/Order.js"
import { Product } from "../models/Product.js"
import { Coupon } from "../models/Coupon.js"
import { logEvent } from "../models/Event.js"
import { snapshotI18n, plainI18n } from "../lib/translate.js"
import { evaluateCoupon } from "../lib/coupons.js"

function findVariant(product, variantId) {
  return (product.variants || []).find((v) => String(v._id) === String(variantId))
}

// Moves stock for one (product, variant) line by `delta`.
//
// Both the variant's own quantity and the product's denormalized rollup have to
// move together or the storefront's "in stock" filter drifts away from what's
// actually sellable. `$elemMatch` on the guard makes it a compare-and-set:
// when reserving (delta < 0) the update matches zero documents if that variant
// no longer has enough, so two buyers racing for the last unit can't both win.
function stockUpdate(productId, variantId, delta, session) {
  const guard =
    delta < 0
      ? { _id: productId, variants: { $elemMatch: { _id: variantId, quantity: { $gte: -delta } } } }
      : { _id: productId, "variants._id": variantId }

  return Product.updateOne(guard, { $inc: { "variants.$[v].quantity": delta, quantity: delta } }, {
    session,
    arrayFilters: [{ "v._id": variantId }],
  })
}

// Atomically claims one redemption of a coupon that has a usageLimit, inside
// the checkout transaction. `$expr` on the guard, not `$lt: usageLimit`,
// because the limit itself is a field on the same document being compared
// against, not a literal — a plain `{timesUsed: {$lt: 5}}` query can't
// express "less than whatever this coupon's own limit is". `$ifNull`
// substitutes an effectively-infinite ceiling when there's no usageLimit, so
// an unlimited coupon always matches without a separate branch.
//
// `$ifNull`, not `$eq: [..., null]`, for "no limit set" — that's not a
// stylistic choice: an UNSET field is BSON-typed `missing`, not `null`, and
// the aggregation EXPRESSION language (unlike query-language `{field: null}`,
// which does match missing) does not treat those as equal. `{$eq:
// ["$usageLimit", null]}` silently evaluates false for a coupon that has
// never had a usageLimit set at all — verified against this exact document
// shape before landing this fix, because it's the kind of thing that looks
// obviously correct and fails 100% of the time in the one case (the common
// case: no limit) that matters most.
//
// A coupon race is treated as much lower-stakes than a stock race: losing a
// stock race means the buyer would receive nothing for their money, so it
// aborts the whole checkout; losing a coupon race just means paying full
// price, which checkout() below degrades to gracefully instead of failing
// the order over.
function redeemCouponUsage(couponId, session) {
  return Coupon.updateOne(
    {
      _id: couponId,
      $expr: { $lt: ["$timesUsed", { $ifNull: ["$usageLimit", Number.MAX_SAFE_INTEGER] }] },
    },
    { $inc: { timesUsed: 1 } },
    { session }
  )
}

// A cart can span multiple farmers — checkout splits it into one Order per
// farmer (see CLAUDE.md "Locked MVP scope") so a farmer only ever manages
// orders for their own products, never bundled with someone else's items.
//
// The whole thing runs inside a MongoDB transaction. That matters for more
// than tidiness: without one, a cart spanning three farmers that runs out of
// stock on the third would leave two real orders created and two products
// decremented, with the buyer shown an error and a half-emptied cart. Atlas is
// a replica set even on M0, so multi-document transactions are available.
export async function checkout(req, res) {
  const { deliveryAddress } = req.body
  if (!deliveryAddress || !deliveryAddress.trim()) {
    return res.status(400).json({ error: req.t("errors.order.deliveryAddressRequired") })
  }

  const cart = await Cart.findOne({ owner: req.userId }).populate("items.product")
  if (!cart || !cart.items.length) return res.status(400).json({ error: req.t("errors.order.cartEmpty") })

  const groups = new Map()
  const unavailable = []

  for (const item of cart.items) {
    const product = item.product
    // Product deleted, or moderated to `rejected`, after it went in the cart.
    // Reported back rather than silently dropped — a buyer who put something
    // in their cart deserves to know why it isn't being ordered.
    if (!product) {
      unavailable.push(req.t("errors.order.unavailableUnlisted"))
      continue
    }
    if (product.status === "rejected") {
      unavailable.push(req.t("errors.order.unavailableRejected", { title: product.title }))
      continue
    }
    const variant = findVariant(product, item.variantId)
    if (!variant) {
      unavailable.push(req.t("errors.order.unavailableVariantRemoved", { title: product.title }))
      continue
    }
    if (item.quantity > variant.quantity) {
      return res.status(400).json({
        error: req.t("errors.order.insufficientStock", { available: variant.quantity, label: variant.label, title: product.title }),
      })
    }

    const farmerId = String(product.owner)
    if (!groups.has(farmerId)) groups.set(farmerId, [])
    groups.get(farmerId).push({ product, variant, quantity: item.quantity })
  }

  if (!groups.size) {
    return res.status(400).json({
      error: unavailable.length
        ? req.t("errors.order.nothingOrderable", { items: unavailable.join(", ") })
        : req.t("errors.order.noPurchasableItems"),
    })
  }

  // Per-farmer subtotals, computed once up front so the coupon (which is a
  // CART-wide concept — one code, checked against the whole purchase) can be
  // distributed proportionally across however many orders the cart splits
  // into. Re-validated against THIS subtotal, not whatever the cart page last
  // showed: an unavailable item dropped above can change what actually
  // qualifies, and the only number that's allowed to decide that is the one
  // computed from what's really being bought right now.
  const orderSubtotals = new Map()
  let cartSubtotal = 0
  for (const [farmerId, items] of groups) {
    const subtotal = items.reduce((sum, { variant, quantity }) => sum + variant.price * quantity, 0)
    orderSubtotals.set(farmerId, subtotal)
    cartSubtotal += subtotal
  }

  // Evaluated OUTSIDE the transaction first, as a preview: if the code is
  // simply not going to qualify (expired, below minimum), there's no reason
  // to open a transaction just to discover that. The usage-limit compare-
  // -and-set — the only part that can race — happens for real inside it below.
  let couponPreview = null
  if (cart.couponCode) {
    const result = await evaluateCoupon(cart.couponCode, cartSubtotal)
    couponPreview = result.ok ? result : null
  }
  // Told to the buyer either way: applied discount, or why a code they had
  // typed in silently stopped applying (dropped items changed the subtotal,
  // it expired between page load and checkout, etc.) — going quiet about it
  // would mean the amount charged doesn't match what the cart page promised
  // with no explanation anywhere.
  let couponApplied = false

  const session = await mongoose.startSession()
  let orders = []
  try {
    await session.withTransaction(async () => {
      orders = []
      couponApplied = false

      // Claimed once, before any order is created, so a lost race aborts
      // nothing that already happened — either every order in this checkout
      // gets the discount, or none of them do.
      if (couponPreview) {
        const claimed = await redeemCouponUsage(couponPreview.coupon._id, session)
        couponApplied = claimed.modifiedCount === 1
      }

      let discountRemaining = couponApplied ? couponPreview.discount : 0

      for (const [farmerId, items] of groups) {
        const orderItems = items.map(({ product, variant, quantity }) => ({
          product: product._id,
          variantId: variant._id,
          variantLabel: variant.label,
          title: product.title,
          // Translations are snapshotted for the same reason the title and
          // price are: a later product edit — or a re-run of the translation
          // backfill — must never rewrite what a past order says it contained.
          // A buyer who ordered in Tamil sees that order in Tamil forever,
          // frozen at purchase time. Copied off the product rather than
          // re-derived, so the snapshot is exactly what was on screen.
          titleI18n: snapshotI18n(product.i18n, "title"),
          variantLabelI18n: plainI18n(variant.labelI18n),
          price: variant.price,
          mrp: variant.mrp,
          quantity,
        }))
        const subtotal = orderSubtotals.get(farmerId)

        // Each farmer's order carries its proportional share of the coupon,
        // rounded to the rupee — the LAST order absorbs whatever rounding
        // left over so the discounts sum to exactly what was promised rather
        // than a few rupees short. `groups` is a Map, so insertion order is
        // stable across both loops; comparing to `groups.size` here is what
        // identifies "last" without a separate index variable.
        const isLastOrder = orders.length === groups.size - 1
        const orderDiscount = isLastOrder
          ? Math.min(discountRemaining, subtotal)
          : Math.min(Math.round((couponApplied ? couponPreview.discount : 0) * (subtotal / cartSubtotal)), subtotal, discountRemaining)
        discountRemaining -= orderDiscount

        const totalAmount = subtotal - orderDiscount

        const [order] = await Order.create(
          [
            {
              buyer: req.userId,
              farmer: farmerId,
              items: orderItems,
              subtotal,
              totalAmount,
              ...(couponApplied ? { couponCode: couponPreview.coupon.code, couponDiscount: orderDiscount } : {}),
              deliveryAddress: deliveryAddress.trim(),
            },
          ],
          { session }
        )
        orders.push(order)

        for (const { product, variant, quantity } of items) {
          const result = await stockUpdate(product._id, variant._id, -quantity, session)
          if (result.matchedCount === 0) {
            // Thrown, not returned: this aborts the transaction. errorHandler
            // passes err.message through untouched, so it has to already be in
            // the caller's language by the time it is constructed.
            const err = new Error(req.t("errors.order.justSoldOut", { title: product.title, label: variant.label }))
            err.status = 409
            throw err
          }
        }
      }

      // Coupon cleared alongside the cart it was typed into either way — a
      // code that just failed the usage-limit race is exactly as done with
      // this cart as one that succeeded; there's nothing left to re-attempt.
      await Cart.updateOne({ owner: req.userId }, { $set: { items: [], couponCode: null } }, { session })
    })
  } finally {
    await session.endSession()
  }

  // Outside the transaction on purpose: these drive the live SSE feed, and an
  // event for an order that later rolled back would be a lie on the farmer's
  // dashboard. By here the orders are committed.
  await Promise.all(
    orders.map((order) =>
      logEvent("order_placed", order.farmer, {
        orderId: order._id,
        buyerId: req.userId,
        totalAmount: order.totalAmount,
      })
    )
  )

  res.status(201).json({
    orders,
    skipped: unavailable,
    coupon:
      cart.couponCode && !couponApplied
        ? { code: cart.couponCode, applied: false }
        : couponApplied
          ? { code: couponPreview.coupon.code, applied: true, discount: couponPreview.discount }
          : null,
  })
}

// Farmers see orders for their products; buyers see their own purchases —
// same endpoint, scoped by the caller's role.
export async function listMine(req, res) {
  const filter = req.userRole === "farmer" ? { farmer: req.userId } : { buyer: req.userId }
  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .populate("buyer", "name phone email")
    .populate("farmer", "name phone email")
    // Only the thumbnail, not the whole product — title/price/variant label
    // are already snapshotted on the item itself (see orderItemSchema) and
    // must stay that way; this populate exists purely so the order history
    // can show a photo, not to re-derive anything a later product edit could
    // retroactively change. Resolves to null for a since-deleted product,
    // which the client treats as "no image" rather than an error.
    .populate("items.product", "images")
    .lean()
  res.json({ orders })
}

// Status moves forward along a defined path (or to `rejected`) — a farmer
// can't mark something delivered that was never accepted, and can't walk a
// delivered order backwards. Rejecting returns the reserved stock to the exact
// variant it came from.
export async function updateStatus(req, res) {
  const { status } = req.body
  if (!ORDER_STATUSES.includes(status)) {
    // The enum values themselves stay English — they're what the client has to
    // send back, not display copy.
    return res.status(400).json({ error: req.t("errors.order.invalidStatus", { options: ORDER_STATUSES.join(", ") }) })
  }

  const order = await Order.findOne({ _id: req.params.id, farmer: req.userId })
  if (!order) return res.status(404).json({ error: req.t("errors.order.notFound") })

  if (order.status === status) return res.json({ order })

  // A status named inside a sentence is display copy, so it goes through its
  // own label key rather than the raw enum value with the underscores swapped
  // out — "out_for_delivery" has no readable English form, let alone Tamil.
  const statusLabel = (value) => req.t(`errors.order.statusLabel.${value}`)

  if (isTerminal(order.status)) {
    return res.status(400).json({ error: req.t("errors.order.alreadyTerminal", { status: statusLabel(order.status) }) })
  }
  if (!ALLOWED_TRANSITIONS[order.status].includes(status)) {
    return res.status(400).json({
      error: req.t("errors.order.invalidTransition", { from: statusLabel(order.status), to: statusLabel(status) }),
    })
  }

  if (status === "rejected") {
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        // Claim the transition first, guarded on the current status, so a
        // double-reject (two tabs, two clicks) can only restore inventory once.
        const claimed = await Order.updateOne(
          { _id: order._id, status: order.status },
          { $set: { status: "rejected" } },
          { session }
        )
        if (claimed.modifiedCount === 0) {
          const err = new Error(req.t("errors.order.alreadyUpdated"))
          err.status = 409
          throw err
        }
        for (const item of order.items) {
          // A variant deleted since the order was placed has nowhere to return
          // stock to; a zero-match update is a silent no-op, which is the right
          // outcome — better than failing the whole rejection over it.
          if (item.variantId) await stockUpdate(item.product, item.variantId, item.quantity, session)
        }
      })
    } finally {
      await session.endSession()
    }
    order.status = "rejected"
  } else {
    const claimed = await Order.updateOne({ _id: order._id, status: order.status }, { $set: { status } })
    if (claimed.modifiedCount === 0) {
      return res.status(409).json({ error: req.t("errors.order.alreadyUpdated") })
    }
    order.status = status
  }

  await logEvent("order_status", order.buyer, { orderId: order._id, status })

  res.json({ order })
}
