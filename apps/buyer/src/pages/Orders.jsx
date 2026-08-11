import { Link } from "react-router-dom"
import { Package, Loader2, Sparkles, MapPin, XCircle, ShoppingBasket } from "lucide-react"
import { OrderStatusBadge } from "@shared/components/marketplace/OrderStatusBadge.jsx"
import { Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useOrders } from "@shared/hooks/useOrders.js"
import { useOffers } from "@shared/hooks/useOffers.js"
import { useLiveFeed } from "@shared/hooks/useLiveFeed.js"
import { invalidate } from "@shared/lib/queryCache.js"
import { qk } from "@shared/lib/queryKeys.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useEnumLabel, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency, formatDate } from "@shared/lib/format.js"
import { StoreShell } from "../components/StoreShell.jsx"

// Plain CSS animation (.animate-result-in, defined in index.css), not
// framer-motion's initial="hidden" animate="visible" mount transition — that
// variant doesn't reliably fire after a Fast Refresh cycle in dev, which
// leaves every card stuck at opacity:0 (fully laid out, fully invisible).
// A CSS keyframe fires unconditionally on DOM insertion instead. See
// CLAUDE.md "Known gotchas".

const OFFER_STATUS_TONE = { pending: "warning", accepted: "success", rejected: "danger" }
// Deliberately NOT enumLabel("offerStatus", …): these are the buyer's own
// reading of the state ("Awaiting farmer response"), longer and warmer than
// the bare schema label the farmer app shows. Module scope can't call a hook,
// so the map carries KEYS resolved at render time — see CLAUDE.md / the i18n
// contract for why the property is named *_KEY.
const OFFER_STATUS_LABEL_KEY = {
  pending: "offers.status.awaitingFarmer",
  accepted: "offers.status.acceptedOrderPlaced",
  rejected: "offers.status.declined",
}

// The forward path a non-cancelled order actually walks (mirrors
// server/models/Order.js ALLOWED_TRANSITIONS). "rejected" is a branch OFF
// this line, not a position ON it, so it gets its own banner in OrderProgress
// rather than a stepper slot that would misleadingly rank it "after" packed.
const PROGRESS_STEPS = ["pending", "accepted", "packed", "out_for_delivery", "delivered"]

function OrderProgress({ status }) {
  const enumLabel = useEnumLabel()
  const { t } = useT()

  if (status === "rejected") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-[var(--color-danger-soft)] px-3 py-2.5 text-xs font-medium text-[var(--color-danger)]">
        <XCircle size={14} className="shrink-0" />
        {t("orders.rejectedNotice")}
      </div>
    )
  }

  const activeIndex = Math.max(0, PROGRESS_STEPS.indexOf(status))

  return (
    <div className="flex items-start">
      {PROGRESS_STEPS.map((step, i) => {
        const done = i <= activeIndex
        return (
          <div key={step} className="contents">
            <div className="flex shrink-0 flex-col items-center gap-1.5">
              <span
                className={`h-[10px] w-[10px] shrink-0 rounded-full border-2 transition-colors duration-500 ${
                  done
                    ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)]"
                    : "border-[var(--overlay-16)] bg-[var(--color-bg-card)]"
                }`}
              />
              <span
                className={`w-12 text-center text-[9px] font-medium leading-tight ${
                  done ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-muted)]"
                }`}
              >
                {enumLabel("orderStatus", step)}
              </span>
            </div>
            {i < PROGRESS_STEPS.length - 1 && (
              <div
                className={`mt-1 h-0.5 flex-1 transition-colors duration-500 ${
                  i < activeIndex ? "bg-[var(--color-brand-500)]" : "bg-[var(--overlay-10)]"
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function Orders() {
  const { orders, loading } = useOrders()
  const { offers, loading: offersLoading } = useOffers()
  const { toast } = useToast()
  const { t, lang } = useT()
  const enumLabel = useEnumLabel()
  const { tc, tcOrderItem } = useContentTranslation()

  // These arrive over the change-stream feed while the buyer is just sitting
  // on the page — without an announcement a card silently rewrites itself
  // and there's nothing to tell them the farmer acted.
  // Data refresh and user-facing toast are kept strictly separate here. The
  // toasts stay in this handler because they're a reaction to the EVENT, and
  // must fire exactly once per event; the data side is expressed as cache
  // invalidation so it can't accidentally re-enter this handler and announce
  // the same delivery twice. An accepted offer becomes a real order, so it
  // invalidates both — previously that was two hand-written refresh() calls,
  // i.e. two requests, for one event.
  useLiveFeed((event) => {
    if (event.type === "order_status" || event.type === "order_placed") invalidate(qk.orders)
    if (event.type === "offer_accepted" || event.type === "offer_rejected") {
      invalidate([qk.offers, qk.orders])
    }

    if (event.type === "order_status") {
      const status = event.meta?.status
      const label = enumLabel("orderStatus", status)
      if (status === "delivered") toast.success(t("orders.toast.deliveredTitle"), t("orders.toast.deliveredBody"))
      else if (status === "rejected") toast.warning(t("orders.toast.rejectedTitle"), t("orders.toast.rejectedBody"))
      // Lowercased because the label lands mid-sentence. Safe across all four
      // languages: Tamil, Hindi and Telugu are caseless, so this is a no-op
      // there and only does real work in English.
      else if (label) toast.info(t("orders.toast.updateTitle"), t("orders.toast.updateBody", { status: label.toLowerCase() }))
    }
    if (event.type === "offer_accepted") toast.success(t("offers.toast.acceptedTitle"), t("offers.toast.acceptedBody"))
    if (event.type === "offer_rejected") toast.warning(t("offers.toast.rejectedTitle"), t("offers.toast.rejectedBody"))
  })

  const pendingOffers = offers.filter((o) => o.status === "pending")

  return (
    <StoreShell>
      <div className="section-container py-4 sm:py-6">
        <h1 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">{t("orders.title")}</h1>

        {!offersLoading && pendingOffers.length > 0 && (
          <div className="mb-8">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
              <Sparkles size={14} className="text-[var(--color-brand-400)]" /> {t("offers.yourOffers")}
            </h2>
            <div className="space-y-4">
              {pendingOffers.map((offer) => {
                const imageUrl = productImageUrl(offer.product)
                const title = tc(offer, "productTitle")
                return (
                  <div key={offer._id} className="card overflow-hidden animate-result-in">
                    {/* The one visual element that marks this as an AI-negotiated
                        offer rather than a confirmed order — a solid accent
                        strip, not a translucent tint on .card's own border
                        (which sets border-color on all four sides via the
                        shorthand and would silently win the cascade over a
                        same-specificity border-l-* utility). A new element's
                        own background-color can't lose that fight. */}
                    <div className="h-1 bg-[var(--color-brand-500)]" />

                    <div className="flex flex-wrap items-start justify-between gap-3 p-4 pb-0">
                      <div className="flex items-center gap-2.5">
                        {offer.product ? (
                          <Link
                            to={`/products/${offer.product._id}`}
                            className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[var(--overlay-5)]"
                          >
                            <Img
                              src={imageUrl}
                              alt={title}
                              imgClassName="object-cover"
                              fallback={<Sparkles size={14} className="text-[var(--color-brand-400)]" />}
                            />
                          </Link>
                        ) : (
                          <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--overlay-5)]">
                            <Sparkles size={14} className="text-[var(--color-brand-400)]" />
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-[var(--color-text-primary)]">{title}</p>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            {formatDate(offer.createdAt, lang)} ·{" "}
                            {t("offers.quantityUnit", { quantity: offer.quantity, unit: tc(offer, "unit") })}
                          </p>
                        </div>
                      </div>
                      <Badge tone={OFFER_STATUS_TONE[offer.status]}>{t(OFFER_STATUS_LABEL_KEY[offer.status])}</Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 px-4 py-4">
                      <div className="rounded-xl bg-[var(--overlay-3)] px-2 py-2 text-center">
                        <p className="text-[10px] text-[var(--color-text-muted)]">{t("offers.offeredLabel")}</p>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--color-text-primary)]">
                          {formatCurrency(offer.offeredPrice, lang)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[var(--overlay-3)] px-2 py-2 text-center">
                        <p className="text-[10px] text-[var(--color-text-muted)]">{t("offers.listedLabel")}</p>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--color-text-secondary)] line-through">
                          {formatCurrency(offer.listedPrice, lang)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[color-mix(in_oklch,var(--color-brand-500)_12%,transparent)] px-2 py-2 text-center">
                        <p className="text-[10px] text-[var(--color-brand-400)]">{t("offers.fairLabel")}</p>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--color-brand-400)]">
                          {formatCurrency(offer.fairPrice, lang)}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-[var(--overlay-8)] px-4 py-3">
                      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                        <Sparkles size={10} /> {t("offers.aiReasoning")}
                      </p>
                      {/* Fair Price reasoning is generated server-side and comes
                          back already translated (every request carries
                          Accept-Language), so it is rendered raw, not via t(). */}
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">{offer.reasoning}</p>
                    </div>

                    <div className="flex items-start gap-2 border-t border-[var(--overlay-8)] px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
                      <div>
                        <p className="font-medium text-[var(--color-text-primary)]">{t("checkout.deliveryAddress")}</p>
                        <p className="mt-0.5 leading-relaxed">{offer.deliveryAddress}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid place-items-center py-24">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState icon={Package} title={t("orders.empty.title")} description={t("orders.empty.description")} />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              // Savings across the whole order — real data (mrp is
              // snapshotted per item at checkout, same as price), not a
              // recomputation against today's listing.
              const savings = order.items.reduce(
                (sum, item) => sum + (item.mrp > item.price ? (item.mrp - item.price) * item.quantity : 0),
                0
              )
              return (
                <div key={order._id} className="card overflow-hidden animate-result-in">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4 pb-0">
                    <div className="flex items-center gap-2.5">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--overlay-5)] text-[var(--color-text-secondary)]">
                        <Package size={16} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--color-text-primary)]">
                          {order.farmer?.name || t("orders.farmerFallback")}
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {formatDate(order.createdAt, lang)} ·{" "}
                          {t(order.items.length === 1 ? "orders.itemsCount_one" : "orders.itemsCount_other", {
                            count: order.items.length,
                          })}
                        </p>
                      </div>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="px-4 pb-4 pt-4">
                    <OrderProgress status={order.status} />
                  </div>

                  <div className="space-y-3 border-t border-[var(--overlay-8)] px-4 py-4">
                    {order.items.map((item, i) => {
                      const localized = tcOrderItem(item)
                      const imageUrl = productImageUrl(item.product)
                      const onSale = item.mrp > item.price
                      return (
                        <div key={i} className="flex items-center gap-3">
                          {item.product ? (
                            <Link
                              to={`/products/${item.product._id}`}
                              className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[var(--overlay-5)]"
                            >
                              <Img
                                src={imageUrl}
                                alt={localized.title}
                                imgClassName="object-cover"
                                fallback={<ShoppingBasket size={16} className="text-[var(--color-text-muted)]" />}
                              />
                            </Link>
                          ) : (
                            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--overlay-5)]">
                              <ShoppingBasket size={16} className="text-[var(--color-text-muted)]" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{localized.title}</p>
                            {localized.variantLabel && (
                              <p className="text-xs text-[var(--color-text-muted)]">
                                {t("cart.pack", { label: localized.variantLabel })}
                              </p>
                            )}
                            <p className="text-xs text-[var(--color-text-muted)]">
                              {formatCurrency(item.price, lang)} {t("cart.timesQuantity", { count: item.quantity })}
                            </p>
                            {order.status === "delivered" && item.product && (
                              <Link
                                to={`/products/${item.product._id}`}
                                className="text-xs font-medium text-[var(--color-brand-400)] hover:underline"
                              >
                                {t("reviews.reviewLink")}
                              </Link>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                              {formatCurrency(item.price * item.quantity, lang)}
                            </p>
                            {onSale && (
                              <p className="text-[11px] text-[var(--color-text-muted)] line-through">
                                {formatCurrency(item.mrp * item.quantity, lang)}
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex items-start gap-2 border-t border-[var(--overlay-8)] px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
                    <div>
                      <p className="font-medium text-[var(--color-text-primary)]">{t("checkout.deliveryAddress")}</p>
                      <p className="mt-0.5 leading-relaxed">{order.deliveryAddress}</p>
                    </div>
                  </div>

                  <div className="space-y-1 border-t border-[var(--overlay-8)] bg-[var(--overlay-3)] px-4 py-3 text-sm">
                    <div className="flex justify-between text-[var(--color-text-secondary)]">
                      <span>{t("cart.subtotal")}</span>
                      <span>{formatCurrency(order.totalAmount, lang)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--color-text-secondary)]">
                      <span>{t("cart.delivery")}</span>
                      <span>{t("orders.deliveryFree")}</span>
                    </div>
                    {savings > 0 && (
                      <p className="flex items-center gap-1 pt-0.5 text-[var(--color-success)]">
                        <Sparkles size={12} className="shrink-0" />
                        {t("orders.savedAmount", { amount: formatCurrency(savings, lang) })}
                      </p>
                    )}
                    <div className="flex justify-between border-t border-[var(--overlay-8)] pt-2 font-semibold text-[var(--color-text-primary)]">
                      <span>{t("orders.total")}</span>
                      <span>{formatCurrency(order.totalAmount, lang)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </StoreShell>
  )
}
