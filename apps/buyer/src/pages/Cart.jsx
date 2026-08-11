import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Trash2, ShoppingBasket, Loader2, AlertTriangle, Sparkles, ChevronRight } from "lucide-react"
import { Button, EmptyState, buttonClass } from "@shared/components/ui/Primitives.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useCart } from "@shared/hooks/useCart.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"
import { StoreShell } from "../components/StoreShell.jsx"
import { CouponBox } from "../components/CouponBox.jsx"

// A pulsing outline of the real layout rather than a bare spinner — the page
// underneath is a two-column grid (items + summary), so the loading state
// reserves the same shape instead of collapsing to a centered dot and then
// jumping once data lands.
function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="card flex items-center gap-4 p-3">
            <div className="h-20 w-20 shrink-0 animate-pulse rounded-xl bg-[var(--overlay-8)]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--overlay-8)]" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-[var(--overlay-8)]" />
              <div className="h-4 w-1/4 animate-pulse rounded bg-[var(--overlay-8)]" />
            </div>
          </div>
        ))}
      </div>
      <div className="card h-64 animate-pulse p-5" />
    </div>
  )
}

export function Cart() {
  const { cart, summary, loading, updateItem, removeItem, applyCoupon, removeCoupon } = useCart()
  const { toast, snackbar } = useToast()
  const { t, lang } = useT()
  // Titles, pack labels and units are farmer-typed CONTENT — they come off the
  // document's own i18n sub-document via tc()/tcVariant(), never a t() key.
  const { tc, tcVariant } = useContentTranslation()
  const navigate = useNavigate()
  const [couponBusy, setCouponBusy] = useState(false)

  // Stock is enforced server-side against live inventory, so a bump the
  // disabled-state maths allowed can still come back refused (another buyer
  // took the last pack a second ago) — silently snapping back to the old
  // number would read as the button being broken.
  const changeQuantity = async (item, quantity) => {
    try {
      await updateItem(item.product._id, item.variantId, quantity)
    } catch (err) {
      // err.message is server prose and already arrives translated — every
      // API call carries Accept-Language — so it isn't wrapped in t().
      toast.error(t("cart.error.updateQuantity"), err.message)
    }
  }

  const handleRemove = async (item) => {
    try {
      await removeItem(item.product._id, item.variantId)
      snackbar.show(t("cart.toast.removed", { title: tc(item.product, "title") }))
    } catch (err) {
      toast.error(t("cart.error.remove"), err.message)
    }
  }

  const handleApplyCoupon = async (code) => {
    setCouponBusy(true)
    try {
      // applyCoupon resolves with the fresh {...cart, summary} it just wrote
      // into the cache — read the discount off THAT, not the `summary` this
      // component closed over, which is still last render's value at this
      // point in the function.
      const result = await applyCoupon(code)
      toast.success(t("cart.coupon.toast.applied"), t("cart.coupon.toast.appliedBody", { amount: formatCurrency(result.summary.discount, lang) }))
    } catch (err) {
      toast.error(t("cart.coupon.toast.applyFailed"), err.message)
    } finally {
      setCouponBusy(false)
    }
  }

  const handleRemoveCoupon = async () => {
    try {
      await removeCoupon()
      toast.success(t("cart.coupon.toast.removed"))
    } catch (err) {
      toast.error(t("cart.coupon.toast.removeFailed"), err.message)
    }
  }

  if (loading || !cart) {
    return (
      <StoreShell>
        <div className="section-container py-4 sm:py-6">
          <h1 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">{t("cart.title")}</h1>
          <CartSkeleton />
        </div>
      </StoreShell>
    )
  }

  const items = cart.items.filter((i) => i.product)

  // The server's summary is authoritative for money (it already knows the
  // coupon, the item-level MRP savings, and re-derives everything from the
  // chosen variant) — falling back to a client sum only covers the render
  // before the first response has a summary attached, which shouldn't
  // normally happen since `loading` gates on `cart` existing at all.
  const subtotal =
    summary?.subtotal ??
    items.reduce((sum, i) => {
      const variant = (i.product.variants || []).find((v) => String(v._id) === String(i.variantId))
      return sum + (variant?.price ?? i.product.price) * i.quantity
    }, 0)
  const itemSavings = summary?.savings || 0
  const couponDiscount = summary?.coupon && !summary.coupon.invalid ? summary.discount : 0
  const total = summary?.total ?? subtotal - couponDiscount
  const totalSavings = itemSavings + couponDiscount

  const issues = summary?.issues || []
  const issueByKey = new Map(issues.map((i) => [`${i.productId}-${i.variantId}`, i]))
  const hasBlockingIssues = issues.length > 0

  return (
    <StoreShell>
      <div className="section-container py-4 sm:py-6">
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">{t("cart.title")}</h1>
          {items.length > 0 && (
            <span className="text-sm text-[var(--color-text-muted)]">{t("cart.timesQuantity", { count: summary?.itemCount ?? items.length })}</span>
          )}
        </div>
        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingBasket}
            title={t("cart.empty.title")}
            description={t("cart.empty.description")}
            action={
              <Link to="/" className={buttonClass("primary", "sm")}>
                {t("cart.empty.cta")}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-3">
              {items.map((item) => {
                const p = item.product
                const imageUrl = productImageUrl(p)
                // Price/stock live on the chosen pack size, not the product —
                // the product's own `price` is only the "from" rollup.
                const variant = (p.variants || []).find((v) => String(v._id) === String(item.variantId))
                const unitPrice = variant?.price ?? p.price
                const label = tcVariant(variant) || tc(p, "unit")
                const onSale = variant?.mrp > unitPrice
                const discountPct = onSale ? Math.round(((variant.mrp - unitPrice) / variant.mrp) * 100) : 0
                const lineTotal = unitPrice * item.quantity
                const maxQty = variant?.quantity ?? p.quantity
                const issue = issueByKey.get(`${p._id}-${item.variantId}`)
                // Keyed by product + variant: the same product can legitimately
                // appear twice at different pack sizes.
                return (
                  <div
                    key={`${p._id}-${item.variantId}`}
                    className={`card flex items-center gap-3 p-3 transition-colors sm:gap-4 ${
                      issue ? "border-[var(--color-danger-border)]" : ""
                    }`}
                  >
                    <Link to={`/products/${p._id}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--overlay-5)] sm:h-24 sm:w-24">
                      {/* This was the one product image in the app with no
                          fallback at all — a `{imageUrl && ...}` short-circuit
                          that left a permanently empty grey square for a
                          listing whose photo was missing or had 404'd. */}
                      <Img
                        src={imageUrl}
                        alt={tc(p, "title")}
                        imgClassName="object-cover"
                        priority
                        fallback={<ShoppingBasket size={18} className="text-[var(--color-text-muted)]" />}
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${p._id}`} className="line-clamp-2 font-medium text-[var(--color-text-primary)] hover:underline">
                        {tc(p, "title")}
                      </Link>
                      <span className="mt-1 inline-flex items-center rounded-full bg-[var(--overlay-8)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                        {t("cart.pack", { label })}
                      </span>

                      {issue ? (
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-[var(--color-danger)]">
                          <AlertTriangle size={11} />
                          {issue.reason === "no_longer_available" ? t("cart.itemUnavailable") : t("cart.stockWarning", { count: issue.available })}
                        </p>
                      ) : item.quantity >= maxQty ? (
                        <p className="mt-1.5 text-[11px] font-medium text-[var(--color-warning)]">{t("cart.stockWarning", { count: maxQty })}</p>
                      ) : null}

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xs text-[var(--color-text-muted)]">{formatCurrency(unitPrice, lang)}</span>
                          {onSale && (
                            <>
                              <span className="text-[11px] text-[var(--color-text-muted)] line-through">{formatCurrency(variant.mrp, lang)}</span>
                              <span className="rounded bg-[var(--color-danger-soft)] px-1 py-0.5 text-[10px] font-semibold text-[var(--color-danger)]">
                                {t("product.card.discountOff", { percent: discountPct })}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center rounded-lg border border-[var(--color-border)]">
                            <button
                              type="button"
                              onClick={() => changeQuantity(item, Math.max(1, item.quantity - 1))}
                              className="grid h-8 w-8 place-items-center text-[var(--color-text-secondary)]"
                              aria-label={t("cart.decreaseQuantity")}
                            >
                              −
                            </button>
                            <span className="w-6 text-center text-sm text-[var(--color-text-primary)]">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(item, item.quantity + 1)}
                              disabled={item.quantity >= maxQty}
                              className="grid h-8 w-8 place-items-center text-[var(--color-text-secondary)] disabled:opacity-30"
                              aria-label={t("cart.increaseQuantity")}
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemove(item)}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                            aria-label={t("common.remove")}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Line total — the number the buyer actually cares about
                        once quantity > 1, and previously not shown at all;
                        only the unit price was. Hidden on very narrow screens
                        where the row above already stretches tight, since it
                        duplicates unitPrice × qty a shopper can compute from
                        what's already on screen there. */}
                    <p className="hidden shrink-0 self-start text-sm font-semibold text-[var(--color-text-primary)] sm:block">
                      {formatCurrency(lineTotal, lang)}
                    </p>
                  </div>
                )
              })}

              <Link
                to="/"
                className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-brand-text)] hover:underline"
              >
                {t("cart.continueShopping")} <ChevronRight size={14} />
              </Link>
            </div>

            <div className="card h-fit space-y-4 p-5 lg:sticky lg:top-20">
              <h2 className="font-semibold text-[var(--color-text-primary)]">{t("cart.orderSummary")}</h2>

              <CouponBox
                coupon={summary?.coupon}
                applying={couponBusy}
                onApply={handleApplyCoupon}
                onRemove={handleRemoveCoupon}
                lang={lang}
                t={t}
              />

              <div className="space-y-1.5 border-t border-[var(--color-border)] pt-3.5 text-sm">
                <div className="flex justify-between text-[var(--color-text-secondary)]">
                  <span>{t("cart.subtotal")}</span>
                  <span>{formatCurrency(subtotal, lang)}</span>
                </div>
                {itemSavings > 0 && (
                  <div className="flex justify-between text-[var(--color-success)]">
                    <span>{t("cart.itemSavings")}</span>
                    <span>−{formatCurrency(itemSavings, lang)}</span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-[var(--color-success)]">
                    <span>{t("cart.couponDiscount")}</span>
                    <span>−{formatCurrency(couponDiscount, lang)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-[var(--color-text-muted)]">
                  <span>{t("cart.delivery")}</span>
                  <span>{t("cart.deliveryAtCheckout")}</span>
                </div>
              </div>

              <div className="border-t border-[var(--color-border)] pt-3.5">
                <div className="flex justify-between text-base font-semibold text-[var(--color-text-primary)]">
                  <span>{t("cart.total")}</span>
                  <span>{formatCurrency(total, lang)}</span>
                </div>
              </div>

              {totalSavings > 0 && (
                <p className="flex items-center gap-1.5 rounded-lg bg-[var(--color-success-soft)] px-3 py-2 text-xs font-medium text-[var(--color-success)]">
                  <Sparkles size={13} />
                  {t("cart.youSave", { amount: formatCurrency(totalSavings, lang) })}
                </p>
              )}

              {hasBlockingIssues && (
                <p className="flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                  {t("cart.issuesBanner")}
                </p>
              )}

              <Button className="w-full" disabled={hasBlockingIssues} onClick={() => navigate("/checkout")}>
                {t("cart.proceedToCheckout")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </StoreShell>
  )
}
