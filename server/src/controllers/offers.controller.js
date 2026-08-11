import mongoose from "mongoose"
import { Offer } from "../models/Offer.js"
import { Order } from "../models/Order.js"
import { Product } from "../models/Product.js"
import { computeFairPrice } from "../lib/fairPrice.js"
import { logEvent } from "../models/Event.js"
import { snapshotI18n, plainI18n } from "../lib/translate.js"

// Buyer proposes a price on a listing — the "AI Fair Price Negotiator"
// computes a disclosed, aggregation-backed suggestion at creation time (see
// lib/fairPrice.js) and snapshots it onto the offer, same reasoning as
// Order.items snapshotting: a later product-price edit must never
// retroactively change what either party actually saw.
function findVariant(product, variantId) {
  const variants = product.variants || []
  if (!variants.length) return null
  // No variantId means the cheapest pack size — same default the storefront
  // tile advertises and the grid card's quick-add uses.
  if (!variantId) return variants.reduce((min, v) => (v.price < min.price ? v : min), variants[0])
  return variants.find((v) => String(v._id) === String(variantId)) || null
}

export async function create(req, res) {
  const { productId, variantId, offeredPrice, quantity, deliveryAddress } = req.body
  if (!productId || offeredPrice == null || quantity == null || !deliveryAddress || !deliveryAddress.trim()) {
    return res.status(400).json({ error: req.t("errors.offer.fieldsRequired") })
  }
  const qty = Number(quantity)
  const price = Number(offeredPrice)
  if (!Number.isFinite(qty) || qty < 1) return res.status(400).json({ error: req.t("errors.offer.invalidQuantity") })
  if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: req.t("errors.offer.invalidPrice") })

  const product = await Product.findById(productId)
  if (!product || product.status === "rejected") return res.status(404).json({ error: req.t("errors.product.notFound") })
  if (String(product.owner) === String(req.userId)) {
    return res.status(400).json({ error: req.t("errors.offer.ownListing") })
  }
  const variant = findVariant(product, variantId)
  if (!variant) return res.status(404).json({ error: req.t("errors.product.variantMissing") })
  if (qty > variant.quantity) {
    return res.status(400).json({ error: req.t("errors.offer.insufficientStock", { available: variant.quantity, label: variant.label }) })
  }

  // Negotiation is against the SELECTED pack size's price, not the listing's
  // headline "from" price — offering ₹80 on the 2 kg pack is a very different
  // proposition to offering ₹80 on the 1 kg one.
  // Composed in the buyer's language and snapshotted as-is — the offer is a
  // record of what THIS buyer was shown, so it is never recomputed later in
  // whatever language the farmer happens to be reading in.
  const { fairPrice, reasoning } = await computeFairPrice(product, { quantity: qty, variant }, req.lang)

  const offer = await Offer.create({
    product: product._id,
    buyer: req.userId,
    farmer: product.owner,
    productTitle: product.title,
    productTitleI18n: snapshotI18n(product.i18n, "title"),
    variantId: variant._id,
    unit: variant.label,
    unitI18n: variant.labelI18n ? { ...variant.labelI18n } : undefined,
    listedPrice: variant.price,
    offeredPrice: price,
    quantity: qty,
    deliveryAddress: deliveryAddress.trim(),
    fairPrice,
    reasoning,
  })

  await logEvent("offer_made", product.owner, { offerId: offer._id, buyerId: req.userId, productId: product._id })

  res.status(201).json({ offer })
}

// Farmers see offers on their products; buyers see their own — same
// endpoint, scoped by the caller's role (mirrors orders.controller.js).
export async function listMine(req, res) {
  const filter = req.userRole === "farmer" ? { farmer: req.userId } : { buyer: req.userId }
  const offers = await Offer.find(filter)
    .sort({ createdAt: -1 })
    .populate("buyer", "name phone email")
    .populate("farmer", "name phone email")
    // Thumbnail only, same reasoning as orders.controller.js listMine:
    // productTitle/unit are already snapshotted on the offer itself, so this
    // populate exists purely for a photo, not to re-derive anything a later
    // product edit could retroactively change. Null for a since-deleted
    // product — the client treats that as "no image".
    .populate("product", "images")
  res.json({ offers })
}

export async function updateStatus(req, res) {
  const { status } = req.body
  if (!["accepted", "rejected"].includes(status)) {
    return res.status(400).json({ error: req.t("errors.offer.invalidStatus") })
  }

  const offer = await Offer.findOne({ _id: req.params.id, farmer: req.userId })
  if (!offer) return res.status(404).json({ error: req.t("errors.offer.notFound") })
  if (offer.status !== "pending") return res.status(400).json({ error: req.t("errors.offer.alreadyResolved") })

  if (status === "rejected") {
    offer.status = "rejected"
    await offer.save()
    await logEvent("offer_rejected", offer.buyer, { offerId: offer._id, productId: offer.product })
    return res.json({ offer })
  }

  // Accept: mirrors checkout — a real Order at the buyer's offered price,
  // stock decremented the same way any other purchase is. Starts at
  // "accepted" rather than "pending" since the farmer just made that call
  // by accepting the offer itself — no redundant second accept step.
  //
  // Transactional for the same reason checkout is: order creation, the stock
  // decrement, and marking the offer resolved have to land together or not at
  // all. Without it, a farmer accepting two offers on their last few units
  // could oversell, or an offer could end up marked accepted with no order.
  const product = await Product.findById(offer.product)
  if (!product) return res.status(400).json({ error: req.t("errors.offer.productUnlisted", { title: offer.productTitle }) })

  const variant = findVariant(product, offer.variantId)
  if (!variant) {
    return res.status(400).json({ error: req.t("errors.offer.variantRemoved", { label: offer.unit, title: offer.productTitle }) })
  }
  if (offer.quantity > variant.quantity) {
    return res.status(400).json({
      error: req.t("errors.offer.notEnoughToAccept", { available: variant.quantity, label: variant.label, title: offer.productTitle }),
    })
  }

  const session = await mongoose.startSession()
  let order
  try {
    await session.withTransaction(async () => {
      // Claim the offer first, guarded on it still being pending — two
      // accepts racing (two tabs, double click) means the second matches
      // nothing and aborts before any stock moves.
      const claimed = await Offer.updateOne({ _id: offer._id, status: "pending" }, { $set: { status: "accepted" } }, { session })
      if (claimed.modifiedCount === 0) {
        // Thrown to abort the transaction — errorHandler forwards err.message
        // verbatim, so it is built in the caller's language here.
        const err = new Error(req.t("errors.offer.alreadyResolved"))
        err.status = 400
        throw err
      }

      // Both the variant's own stock and the product's denormalized rollup
      // move together, guarded so a concurrent checkout can't oversell.
      const decremented = await Product.updateOne(
        { _id: product._id, variants: { $elemMatch: { _id: variant._id, quantity: { $gte: offer.quantity } } } },
        { $inc: { "variants.$[v].quantity": -offer.quantity, quantity: -offer.quantity } },
        { session, arrayFilters: [{ "v._id": variant._id }] }
      )
      if (decremented.matchedCount === 0) {
        const err = new Error(req.t("errors.offer.soldOutOnAccept", { title: offer.productTitle }))
        err.status = 409
        throw err
      }

      ;[order] = await Order.create(
        [
          {
            buyer: offer.buyer,
            farmer: req.userId,
            items: [
              {
                product: offer.product,
                variantId: variant._id,
                variantLabel: variant.label,
                title: offer.productTitle,
                // Carried over from the offer's own snapshot rather than read
                // off the live product: the offer is the record of what was
                // agreed, and the order that comes out of it must say the
                // same thing in every language.
                titleI18n: plainI18n(offer.productTitleI18n),
                variantLabelI18n: plainI18n(variant.labelI18n),
                price: offer.offeredPrice,
                quantity: offer.quantity,
              },
            ],
            totalAmount: offer.offeredPrice * offer.quantity,
            deliveryAddress: offer.deliveryAddress,
            status: "accepted",
          },
        ],
        { session }
      )

      await Offer.updateOne({ _id: offer._id }, { $set: { order: order._id } }, { session })
    })
  } finally {
    await session.endSession()
  }

  offer.status = "accepted"
  offer.order = order._id

  await logEvent("offer_accepted", offer.buyer, { offerId: offer._id, orderId: order._id })

  res.json({ offer, order })
}
