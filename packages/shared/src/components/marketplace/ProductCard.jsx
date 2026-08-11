import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Leaf, ShoppingCart, Check } from "lucide-react"
import { productImageUrl } from "../../lib/images.js"
import { useAuth } from "../../context/AuthContext.jsx"
import { useCart } from "../../hooks/useCart.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"
import { SpotlightCard } from "../ui/SpotlightCard.jsx"
import { Img } from "../ui/Img.jsx"

// Real ecommerce grid card: a large (~70%) image carries the visual weight,
// a lean info footer (~30%) underneath — not the roughly 50/50 split a naive
// stack of badge/title/description/rating/price/button rows falls into.
// Category badge and rating are deliberately dropped from the grid tile
// (category is usually implied by the rail/section it's already in; rating
// stays on the product page) — every row cut here is real vertical space
// back for the image without shrinking text past legible or growing the
// card's total height just to fit more of it.
//
// Status/discount badges are overlaid on the image in their own solid,
// opaque chips — not the shared `Badge` component's soft/tinted tones,
// which are tuned for sitting on a plain card background. On top of an
// arbitrary product photo a translucent tint can land on a light or busy
// patch of the image and become unreadable; a solid fill with a shadow
// stays legible regardless of what's underneath.
//
// The Add to Cart button is a *sibling* of the <Link>, not nested inside
// it — a <button> inside an <a> is invalid HTML and unreliable to click
// through to (the whole point of having a separate quick-add action).
//
// enabled=false on useCart here: this card only ever calls addItem, never
// reads `cart` — no reason for every card on a 60-product grid to each fetch
// the cart on mount. See useCart.js for the cross-instance sync this relies
// on to keep StoreShell's header badge correct after an add from here.
export function ProductCard({ product }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { toast, snackbar } = useToast()
  const { t, lang } = useT()
  // Title/description/unit are farmer-typed CONTENT, not UI copy — they come
  // from the document's own `i18n` sub-document via tc(), never from a t() key.
  const { tc } = useContentTranslation()
  const { addItem } = useCart(false)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  const imageUrl = productImageUrl(product)
  // product.price/mrp/unit are the denormalized rollup of the CHEAPEST pack
  // size (see server/src/models/Product.js syncVariantRollup), which is exactly
  // what a grid tile should advertise. `multiPack` drives the "from" prefix so
  // the number doesn't read as the only price when there are several.
  const onSale = product.mrp > product.price
  const discountPct = onSale ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : 0
  const outOfStock = product.quantity <= 0
  const multiPack = (product.variants?.length || 0) > 1
  const canBuy = !user || user.role === "buyer"

  const handleAddToCart = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) return navigate("/login")
    if (!canBuy || outOfStock || adding) return
    setAdding(true)
    try {
      // No variantId — the server resolves that to the cheapest pack size,
      // which is the price this tile just advertised.
      await addItem(product._id, 1)
      // Both affordances, deliberately. The snackbar carries the follow-up
      // action, but it's pinned to the bottom of the viewport while the tapped
      // tile can be anywhere in a long grid — the inline checkmark is what
      // confirms *this* button registered the tap.
      setAdded(true)
      setTimeout(() => setAdded(false), 1500)
      snackbar.show(t("product.card.addedToCart"), {
        actionLabel: t("product.card.viewCart"),
        onAction: () => navigate("/cart"),
      })
    } catch (err) {
      // This used to be a silent no-op justified as "low-stakes". It isn't:
      // the common failure is stock running out between page load and the
      // click, and a shopper who sees nothing happen assumes the button is
      // broken. Now that there's a global toast channel, it gets reported.
      // err.message is server prose, already translated — every API call
      // carries Accept-Language (see I18nContext), so it isn't wrapped in t().
      toast.error(t("product.card.addFailed"), err.message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <SpotlightCard className="flex h-full flex-col overflow-hidden">
      <Link to={`/products/${product._id}`} className="group block">
        <div className="relative -m-px mb-0 aspect-square w-[calc(100%+2px)] overflow-hidden rounded-t-2xl bg-[var(--overlay-5)]">
          {/* The single highest-volume image in the app — a browse page renders
              dozens of these. <Img> is what makes that affordable: lazy so a
              60-card grid doesn't open 60 connections at once, and skipping
              both the placeholder and the fade for any photo already decoded
              this session, so scrolling back up a rail or returning from a
              product page shows the images already there instead of replaying
              the load-in. The hover-zoom stays on the <img> itself (via
              imgClassName) rather than the wrapper, so it scales the photo and
              not the rounded clipping box. */}
          <Img
            src={imageUrl}
            alt={tc(product, "title")}
            imgClassName="object-cover transition-transform duration-300 group-hover:scale-105"
            fallback={<Leaf size={28} className="text-[var(--color-text-muted)]" />}
          />
          {(onSale || product.status === "pending") && (
            <div className="absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
              {onSale && (
                <span className="rounded-full bg-[var(--color-danger)] px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                  {t("product.card.discountOff", { percent: discountPct })}
                </span>
              )}
              {product.status === "pending" && (
                <span className="rounded-full bg-[var(--color-warning)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-on-brand)] shadow-sm">
                  {t("product.card.pendingReview")}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-0 px-2 pt-1.5">
          <p className="truncate text-[13px] font-semibold leading-tight text-[var(--color-text-primary)]">{tc(product, "title")}</p>
          <p className="line-clamp-2 min-h-[2em] text-[10px] leading-snug text-[var(--color-text-muted)]">{tc(product, "description")}</p>
        </div>
      </Link>

      <div className="flex flex-col gap-1 px-2 pb-2 pt-1">
        <div className="flex items-baseline gap-1">
          {multiPack && <span className="text-[9px] font-medium text-[var(--color-text-muted)]">{t("product.card.fromPrice")}</span>}
          <p className="text-sm font-bold leading-none text-[var(--color-text-primary)]">
            {formatCurrency(product.price, lang)}
            <span className="text-[9px] font-normal text-[var(--color-text-muted)]">
              {t("product.card.perUnit", { unit: tc(product, "unit") })}
            </span>
          </p>
          {onSale && (
            <p className="text-[10px] leading-none text-[var(--color-text-muted)] line-through">
              {formatCurrency(product.mrp, lang)}
            </p>
          )}
        </div>

        {canBuy && (
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={adding || outOfStock}
            className={`flex h-7 w-full shrink-0 items-center justify-center gap-1 rounded-lg text-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              added
                ? "bg-[var(--color-success-soft)] text-[var(--color-success)]"
                : "bg-[var(--color-brand-500)] text-[var(--color-on-brand)] hover:bg-[var(--color-brand-400)]"
            }`}
          >
            {outOfStock ? (
              t("product.card.outOfStock")
            ) : added ? (
              <>
                <Check size={11} /> {t("product.card.added")}
              </>
            ) : (
              <>
                <ShoppingCart size={11} /> {user ? t("product.card.addToCart") : t("product.card.logInToBuy")}
              </>
            )}
          </button>
        )}
      </div>
    </SpotlightCard>
  )
}
