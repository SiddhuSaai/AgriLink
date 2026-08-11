import { useEffect, useMemo, useRef, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
  Star, ShoppingCart, Leaf, Loader2, Sprout, HandCoins, Award, BadgeCheck, Home,
  ChevronLeft, ChevronRight, Package, ShieldCheck, Truck, Minus, Plus,
} from "lucide-react"
import { Button, Badge } from "@shared/components/ui/Primitives.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrls } from "@shared/lib/images.js"
import { useAuth } from "@shared/context/AuthContext.jsx"
import { useProduct } from "@shared/hooks/useProduct.js"
import { useReviews } from "@shared/hooks/useReviews.js"
import { useCart } from "@shared/hooks/useCart.js"
import { useOrders } from "@shared/hooks/useOrders.js"
import { useOffers } from "@shared/hooks/useOffers.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useContentTranslation, useEnumLabel, useT } from "@shared/i18n/index.js"
import { formatCurrency, formatNumber } from "@shared/lib/format.js"
import { StoreShell } from "../components/StoreShell.jsx"
import { CropPassport } from "../components/CropPassport.jsx"
import { ReviewsSection, Stars } from "../components/ReviewsSection.jsx"
import { OfferSheet } from "../components/OfferSheet.jsx"
import { RelatedProducts } from "../components/RelatedProducts.jsx"
import { ProductRail } from "../components/ProductRail.jsx"
import { useRecentlyViewed } from "../hooks/useRecentlyViewed.js"

// Computed at render time from harvestDate, never stored — so it's never
// stale the way a persisted "freshness score" would be.
//
// Returns a translation KEY plus the raw day count rather than a finished
// sentence: this is module scope, where there's no hook to translate with, so
// the lookup moves to the render site (same labelKey contract as the nav
// arrays across all three apps). The count goes through t()'s plural forms
// rather than being glued onto a translated "days ago" — Tamil and Hindi
// don't build that phrase by concatenation.
function freshness(harvestDate) {
  if (!harvestDate) return null
  const days = Math.floor((Date.now() - new Date(harvestDate).getTime()) / 86400000)
  if (days < 0) return null
  if (days === 0) return { labelKey: "product.freshness.harvestedToday", days, tone: "success" }
  if (days === 1) return { labelKey: "product.freshness.harvestedYesterday", days, tone: "success" }
  if (days <= 3) return { labelKey: "product.freshness.harvestedDaysAgo", days, tone: "success" }
  if (days <= 7) return { labelKey: "product.freshness.harvestedDaysAgo", days, tone: "warning" }
  return { labelKey: "product.freshness.harvestedDaysAgo", days, tone: "danger" }
}

// Image gallery with a main frame and thumbnail strip — a listing can carry up
// to six photos, so showing only images[0] would silently hide most of what
// the seller uploaded.
function Gallery({ images, title }) {
  const { t } = useT()
  const [index, setIndex] = useState(0)
  const urls = productImageUrls({ images })

  // A photo removed while this page is open would leave `index` past the end.
  const safeIndex = Math.min(index, Math.max(urls.length - 1, 0))

  if (!urls.length) {
    return (
      <div className="grid aspect-square w-full place-items-center rounded-2xl bg-[var(--overlay-5)] text-[var(--color-text-muted)]">
        <Leaf size={48} />
      </div>
    )
  }

  return (
    <div>
      <div className="group relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-5)]">
        {/* priority: this is the page's LCP element — lazy-loading it would
            delay the one image the visitor came here to look at. The thumbnail
            strip below shares these exact URLs, so switching photos is an
            HTTP cache hit and, thanks to Img's decode memo, renders with no
            placeholder or fade at all after the first view. */}
        <Img src={urls[safeIndex]} alt={title} imgClassName="object-cover" priority />
        {urls.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + urls.length) % urls.length)}
              aria-label={t("product.gallery.previousPhoto")}
              className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % urls.length)}
              aria-label={t("product.gallery.nextPhoto")}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ChevronRight size={18} />
            </button>
            <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white">
              {t("product.gallery.photoCounter", { current: safeIndex + 1, total: urls.length })}
            </span>
          </>
        )}
      </div>

      {urls.length > 1 && (
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
          {urls.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t("product.gallery.photoNumber", { index: i + 1 })}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                i === safeIndex ? "border-[var(--color-brand-500)]" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              {/* priority on the strip too: it sits directly under the main
                  frame, so every thumbnail is already on screen and lazy
                  loading would only stall them. They share the main frame's
                  URLs, so this warms the cache for the photo the visitor is
                  about to click. */}
              <Img src={url} alt="" imgClassName="object-cover" priority />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// Claims about buying this listing, each backed by something real — and each
// rendered ONLY when it is true of this particular product. There is
// deliberately no delivery estimate, no returns promise and no payment badge:
// none of those exist in this system, and inventing them on the one screen
// that sells traceability would be self-defeating.
//
// The same rule applies to the ones that DO exist. "Crop Passport included"
// was briefly unconditional while the passport section below it was gated on
// hasPassport — so a listing with no provenance fields would have advertised a
// passport that wasn't on the page. Every item is now derived from the same
// data its section is.
function TrustStrip({ verified, hasPassport, harvestDate }) {
  const { t } = useT()
  const items = [
    // Always true: an order is created against the farmer who owns the listing,
    // with no intermediary in the model at all.
    { icon: Sprout, label: t("product.trust.direct") },
    hasPassport && { icon: ShieldCheck, label: t("product.trust.passport") },
    harvestDate && { icon: Truck, label: t("product.trust.tracked") },
    verified && { icon: BadgeCheck, label: t("product.trust.verified") },
  ].filter(Boolean).slice(0, 3)

  // One lone claim reads as a stray chip rather than a trust row.
  if (items.length < 2) return null

  return (
    // Column count follows the item count — a fixed grid-cols-3 with only two
    // truthful claims would leave a conspicuous empty third.
    <div
      className={`mt-5 grid gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-3 ${
        items.length === 2 ? "grid-cols-2" : "grid-cols-3"
      }`}
    >
      {items.map(({ icon: Icon, label }) => (
        <div key={label} className="flex flex-col items-center gap-1 text-center">
          <Icon size={16} className="text-[var(--color-brand-text)]" />
          <span className="text-[10px] font-medium leading-tight text-[var(--color-text-secondary)]">{label}</span>
        </div>
      ))}
    </div>
  )
}

// Public page — browsable logged out, same as any real store's product page.
// Only the account-specific actions (cart, offer, review) gate on login, and
// only at the moment they're used, not by hiding the page itself.
export function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { product, loading } = useProduct(id)
  const { reviews, create: createReview } = useReviews(id)
  const { addItem } = useCart(false)
  // `orders` IS read here — it's how the page decides whether this buyer has a
  // delivered order for this product and may therefore leave a review.
  const { orders } = useOrders(!!user)
  // ...whereas the cart and offers hooks are used only for their mutations, so
  // they mount disabled. Their writes still reach the shared cache entries, so
  // the header badge and the offers list stay correct without this page ever
  // fetching either.
  const { createOffer } = useOffers(false)
  const { recentlyViewed, addRecentlyViewed } = useRecentlyViewed()
  const { toast, snackbar } = useToast()
  const { t, lang } = useT()
  // Everything the seller typed — title, description, pack labels, storage
  // advice — is CONTENT, read off the document's own i18n sub-document. The
  // Crop Passport's closed vocabularies go through enumLabel instead, since
  // those stay English at rest in the database.
  const { tc, tcVariant } = useContentTranslation()
  const enumLabel = useEnumLabel()

  const [variantId, setVariantId] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [submittingReview, setSubmittingReview] = useState(false)

  const [offerOpen, setOfferOpen] = useState(false)
  const [offerSubmitting, setOfferSubmitting] = useState(false)
  const [sentOffer, setSentOffer] = useState(null)

  // Drives the mobile sticky action bar: it appears only once the real buy
  // controls have scrolled out of view, so it never double-renders the same
  // button next to itself.
  //
  // A passive, rAF-coalesced scroll listener rather than an
  // IntersectionObserver. Both are correct; this one is chosen because the
  // MARGIN below falls out of it naturally, where IO would need a rootMargin
  // expressed as a string and re-created whenever the threshold changed.
  //
  // Worth recording so nobody "fixes" this back and forth: a non-painting
  // document (a hidden or backgrounded tab) delivers neither intersection
  // callbacks NOR scroll events, even though programmatic scrollTo still moves
  // scrollY and getBoundingClientRect still reports the new position. That is
  // a property of the environment, not of either API — so it is not a reason
  // to prefer one over the other, and it means this bar cannot be exercised
  // from an automated headless pane.
  const buyRef = useRef(null)
  const [buyVisible, setBuyVisible] = useState(true)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const node = buyRef.current
      if (!node) return
      const { top, bottom } = node.getBoundingClientRect()
      // A margin rather than a bare on-screen test: a CTA row with 20px
      // peeking past the fold is technically "visible" and completely
      // unusable, and suppressing the sticky bar for it would leave a shopper
      // at the top of a mobile page with no way to buy without scrolling.
      const MARGIN = 40
      setBuyVisible(bottom > MARGIN && top < window.innerHeight - MARGIN)
    }
    // Coalesce to one measurement per frame — scroll fires far more often
    // than the layout can meaningfully change.
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [product?._id])

  useEffect(() => {
    if (product) addRecentlyViewed(product)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?._id])

  const variants = useMemo(() => product?.variants || [], [product])

  // Default to the cheapest pack size — that's the price the storefront tile
  // advertised, so it's what the buyer expects to land on.
  const selected = useMemo(() => {
    if (!variants.length) return null
    if (variantId) return variants.find((v) => String(v._id) === String(variantId)) || variants[0]
    return variants.reduce((min, v) => (v.price < min.price ? v : min), variants[0])
  }, [variants, variantId])

  // Switching pack size must not carry over a quantity the new one can't fill.
  useEffect(() => {
    if (selected) setQuantity((q) => Math.min(Math.max(1, q), Math.max(selected.quantity, 1)))
  }, [selected?._id])

  const canShop = !user || user.role === "buyer"
  const reviewableOrder = orders.find((o) => o.status === "delivered" && o.items.some((i) => String(i.product) === id))
  const alreadyReviewed = reviews.some((r) => String(r.buyer?._id) === String(user?.id))
  const canReview = !!(canShop && user && reviewableOrder && !alreadyReviewed)

  const handleAddToCart = async () => {
    if (!user) return navigate("/login")
    setAdding(true)
    try {
      await addItem(id, quantity, selected?._id)
      setAdded(true)
      setTimeout(() => setAdded(false), 2000)
      // The cart lives behind a header icon on this page, so the snackbar's
      // action is the only direct route to it without hunting for the badge.
      snackbar.show(t("product.detail.addedToCart", { title: tc(product, "title") }), {
        actionLabel: t("product.detail.viewCart"),
        onAction: () => navigate("/cart"),
      })
    } catch (err) {
      // err.message is server prose and already arrives translated — every API
      // call carries Accept-Language (see I18nContext), so it isn't wrapped.
      toast.error(t("product.detail.addToCartFailed"), err.message)
    } finally {
      setAdding(false)
    }
  }

  const handleOfferOpen = () => {
    if (!user) return navigate("/login")
    setOfferOpen(true)
  }

  const handleOfferSubmit = async ({ offeredPrice, quantity: qty, deliveryAddress }) => {
    setOfferSubmitting(true)
    try {
      const offer = await createOffer({
        productId: id,
        variantId: selected?._id,
        offeredPrice,
        quantity: qty,
        deliveryAddress,
      })
      setSentOffer(offer)
      toast.success(t("product.offer.sentTitle"), t("product.offer.sentBody"))
    } catch (err) {
      toast.error(t("product.offer.sendFailed"), err.message)
    } finally {
      setOfferSubmitting(false)
    }
  }

  // Returns true on success so the sheet knows to close and reset itself.
  const handleReviewSubmit = async ({ rating, comment }) => {
    setSubmittingReview(true)
    try {
      await createReview({ orderId: reviewableOrder._id, rating, comment })
      toast.success(t("product.reviews.postedTitle"), t("product.reviews.postedBody"))
      return true
    } catch (err) {
      toast.error(t("product.reviews.postFailed"), err.message)
      return false
    } finally {
      setSubmittingReview(false)
    }
  }

  if (loading || !product) {
    return (
      <StoreShell>
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      </StoreShell>
    )
  }

  const fresh = freshness(product.harvestDate)
  const freshLabel = fresh ? t(fresh.labelKey, { count: fresh.days }) : null
  const title = tc(product, "title")
  // Prefer the populated Category document's own translations, falling back to
  // the copy denormalized onto the product — same precedence the untranslated
  // version used, just read through the content translator.
  const categoryName = tc(product.category, "name") || tc(product, "categoryName")
  const categorySlug = product.category?.slug
  const onSale = selected?.mrp > selected?.price
  const discountPct = onSale ? Math.round(((selected.mrp - selected.price) / selected.mrp) * 100) : 0
  const outOfStock = !selected || selected.quantity < 1
  const lowStock = selected && selected.quantity > 0 && selected.quantity <= 5
  // What one unit of the thing being priced is called: the selected pack's own
  // label when there are pack sizes, else the product's rolled-up unit. Both
  // are seller-typed, so both come from the content translator.
  const unitLabel = selected ? tcVariant(selected) : tc(product, "unit")

  const hasPassport =
    product.village || product.district || product.state || product.harvestDate ||
    product.irrigationMethod || product.fertilizerUsed || product.pesticideStatus || product.farmName

  const alsoViewed = recentlyViewed.filter((p) => String(p._id) !== String(id))

  const addToCartLabel = outOfStock
    ? t("product.detail.outOfStock")
    : added
      ? t("product.detail.added")
      : user
        ? t("product.detail.addToCart")
        : t("product.detail.logInToBuy")

  return (
    <StoreShell>
      {/* pb makes room for the sticky action bar so the last section is never
          trapped underneath it on mobile. */}
      <div className="section-container py-4 pb-28 sm:py-6 lg:pb-10">
        {/* Breadcrumb rather than a bare "← Back": a shopper who landed here
            from a search engine has no history to go back to. */}
        <nav className="mb-4 flex flex-wrap items-center gap-1 text-xs text-[var(--color-text-muted)]">
          <button onClick={() => navigate("/")} className="flex items-center gap-1 hover:text-[var(--color-text-primary)]">
            <Home size={12} /> {t("product.detail.breadcrumbHome")}
          </button>
          {categoryName && (
            <>
              <span>/</span>
              <button
                onClick={() => navigate(`/?category=${encodeURIComponent(categorySlug || "")}`)}
                className="hover:text-[var(--color-text-primary)]"
              >
                {categoryName}
              </button>
            </>
          )}
          <span>/</span>
          <span className="truncate text-[var(--color-text-secondary)]">{title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-10">
          {/* The gallery stays put while the (taller) buy column scrolls —
              standard on every large storefront, and it keeps the photo
              visible while a shopper works through pack sizes. */}
          <div className="lg:sticky lg:top-20 lg:self-start">
            <Gallery images={product.images} title={title} />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              {categoryName && <Badge tone="neutral">{categoryName}</Badge>}
              {product.certification && product.certification !== "None" && (
                <Badge tone="success">
                  <Award size={11} className="mr-1" />
                  {enumLabel("certification", product.certification)}
                </Badge>
              )}
              {fresh && <Badge tone={fresh.tone}>{freshLabel}</Badge>}
            </div>

            <h1 className="mt-2 text-2xl font-semibold leading-tight text-[var(--color-text-primary)]">{title}</h1>

            {/* Rating jumps to the reviews block rather than being inert text —
                the one-line summary is where a shopper decides they want the
                detail, so it should be the control that gets them there. */}
            {product.ratingCount > 0 && (
              <a
                href="#reviews"
                className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
              >
                <Stars value={product.ratingAvg} size={14} />
                <span className="font-medium text-[var(--color-text-secondary)]">
                  {formatNumber(product.ratingAvg, lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
                <span>{t("product.detail.reviewCount", { count: product.ratingCount })}</span>
              </a>
            )}

            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--color-text-muted)]">
              {t("product.detail.soldBy")}
              <span className="font-medium text-[var(--color-text-secondary)]">
                {product.farmName || product.owner?.name || t("product.detail.localFarmer")}
              </span>
              {product.owner?.verified && (
                <span className="inline-flex items-center gap-0.5 text-[var(--color-success)]">
                  <BadgeCheck size={13} /> {t("product.detail.verifiedFarmer")}
                </span>
              )}
            </p>

            {/* Price reflects the SELECTED pack size, not a fixed headline —
                switching pack size changes what's actually being bought. */}
            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <p className="text-3xl font-semibold text-[var(--color-text-primary)]">
                {formatCurrency(selected?.price ?? product.price, lang)}
                <span className="text-base font-normal text-[var(--color-text-muted)]">
                  {t("product.detail.perUnit", { unit: unitLabel })}
                </span>
              </p>
              {onSale && (
                <>
                  <p className="text-lg text-[var(--color-text-muted)] line-through">{formatCurrency(selected.mrp, lang)}</p>
                  <Badge tone="danger">{t("product.detail.discountOff", { percent: discountPct })}</Badge>
                  <span className="text-xs font-medium text-[var(--color-success)]">
                    {t("product.detail.youSave", { amount: formatCurrency(selected.mrp - selected.price, lang) })}
                  </span>
                </>
              )}
            </div>

            {variants.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                  <Package size={12} /> {t("product.detail.packSize")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const active = String(v._id) === String(selected?._id)
                    const sold = v.quantity < 1
                    const pct = v.mrp > v.price ? Math.round(((v.mrp - v.price) / v.mrp) * 100) : 0
                    return (
                      <button
                        key={String(v._id)}
                        type="button"
                        onClick={() => setVariantId(v._id)}
                        disabled={sold}
                        className={`relative min-w-[6.5rem] rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                          active
                            ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10"
                            : "border-[var(--color-border)] hover:border-[var(--color-border-hover)]"
                        }`}
                      >
                        {pct > 0 && (
                          <span className="absolute -right-1 -top-2 rounded-full bg-[var(--color-danger)] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                            {t("product.detail.discountOff", { percent: pct })}
                          </span>
                        )}
                        <span className="block text-sm font-medium text-[var(--color-text-primary)]">{tcVariant(v)}</span>
                        <span className="mt-0.5 flex items-baseline gap-1">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)]">{formatCurrency(v.price, lang)}</span>
                          {v.mrp > v.price && (
                            <span className="text-[10px] text-[var(--color-text-muted)] line-through">{formatCurrency(v.mrp, lang)}</span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-[var(--color-text-muted)]">
                          {sold ? t("product.detail.outOfStock") : t("product.detail.stockLeft", { count: v.quantity })}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {lowStock && (
              <p className="mt-3 text-xs font-medium text-[var(--color-warning)]">
                {t("product.detail.onlyLeft", { count: selected.quantity, unit: tcVariant(selected) })}
              </p>
            )}

            {canShop && (
              <div ref={buyRef} className="mt-5 space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-xl border border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="grid h-11 w-11 place-items-center text-[var(--color-text-secondary)]"
                      aria-label={t("product.detail.decreaseQuantity")}
                    >
                      <Minus size={15} />
                    </button>
                    <span className="w-8 text-center text-sm font-medium tabular-nums text-[var(--color-text-primary)]">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(selected?.quantity ?? 1, q + 1))}
                      className="grid h-11 w-11 place-items-center text-[var(--color-text-secondary)]"
                      aria-label={t("product.detail.increaseQuantity")}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  <Button onClick={handleAddToCart} loading={adding} disabled={outOfStock} size="lg" className="flex-1">
                    <ShoppingCart size={16} /> {addToCartLabel}
                  </Button>
                </div>

                {/* Promoted from a text link to a real secondary button. The
                    Fair Price Negotiator is a headline feature of this product
                    and it was styled like a footnote. */}
                {!sentOffer && !outOfStock && (
                  <Button variant="outline" size="lg" onClick={handleOfferOpen} className="w-full">
                    <HandCoins size={16} /> {t("product.offer.cta")}
                  </Button>
                )}

                {sentOffer && (
                  <button
                    type="button"
                    onClick={() => setOfferOpen(true)}
                    className="flex w-full items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3.5 py-2.5 text-left"
                  >
                    <span className="text-sm font-medium text-[var(--color-text-primary)]">{t("product.offer.pendingTitle")}</span>
                    <Badge tone="warning">{t("product.offer.awaitingResponse")}</Badge>
                  </button>
                )}
              </div>
            )}

            <TrustStrip
              verified={product.owner?.verified}
              hasPassport={hasPassport}
              harvestDate={product.harvestDate}
            />

            {tc(product, "description") && (
              <div className="mt-5">
                <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">{t("product.detail.aboutTitle")}</h2>
                <p className="mt-1.5 leading-relaxed text-[var(--color-text-secondary)]">{tc(product, "description")}</p>
              </div>
            )}
          </div>
        </div>

        {hasPassport && (
          <section className="mt-10">
            {/* Heading shares the passport's own capped width so the two are
                left-aligned with each other rather than the heading floating
                out over a narrower card. */}
            <div className="mx-auto mb-3 max-w-3xl">
              <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">{t("product.passport.title")}</h2>
              <p className="text-sm text-[var(--color-text-muted)]">{t("product.passport.subtitle")}</p>
            </div>
            <CropPassport product={product} freshness={fresh ? { label: freshLabel, tone: fresh.tone } : null} />
          </section>
        )}

        <div className="mt-10">
          <ReviewsSection
            reviews={reviews}
            product={product}
            canReview={canReview}
            onSubmitReview={handleReviewSubmit}
            submitting={submittingReview}
            lang={lang}
          />
        </div>

        <div className="mt-10">
          <RelatedProducts categorySlug={categorySlug} categoryName={categoryName} excludeId={id} />
        </div>

        {alsoViewed.length > 0 && (
          <div className="mt-10">
            <ProductRail title={t("store.rail.recentlyViewed")} products={alsoViewed} />
          </div>
        )}
      </div>

      {/* Sticky action bar — mobile only, and only once the real controls have
          scrolled away. The passport and reviews are long, so by the time a
          shopper is convinced, the Add to Cart button is far above them. */}
      {canShop && !buyVisible && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-border)] bg-[color-mix(in_oklch,var(--color-bg-primary)_95%,transparent)] px-4 py-2.5 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                {formatCurrency(selected?.price ?? product.price, lang)}
              </p>
              <p className="truncate text-[10px] text-[var(--color-text-muted)]">{unitLabel}</p>
            </div>
            {!sentOffer && !outOfStock && (
              <Button variant="outline" onClick={handleOfferOpen} className="shrink-0" aria-label={t("product.offer.cta")}>
                <HandCoins size={16} />
              </Button>
            )}
            <Button onClick={handleAddToCart} loading={adding} disabled={outOfStock} className="flex-1">
              <ShoppingCart size={15} /> {addToCartLabel}
            </Button>
          </div>
        </div>
      )}

      <OfferSheet
        open={offerOpen}
        onClose={() => setOfferOpen(false)}
        product={product}
        variant={selected}
        unitLabel={unitLabel}
        user={user}
        onSubmit={handleOfferSubmit}
        submitting={offerSubmitting}
        sentOffer={sentOffer}
        lang={lang}
      />
    </StoreShell>
  )
}
