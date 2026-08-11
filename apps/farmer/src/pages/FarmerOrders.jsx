import { motion } from "framer-motion"
import { ClipboardList, Loader2, ArrowRight, X, Sparkles, Check } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { OrderStatusBadge } from "@shared/components/marketplace/OrderStatusBadge.jsx"
import { Button, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { SpotlightCard } from "@shared/components/ui/SpotlightCard.jsx"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useOrders } from "@shared/hooks/useOrders.js"
import { useOffers } from "@shared/hooks/useOffers.js"
import { useLiveFeed } from "@shared/hooks/useLiveFeed.js"
import { invalidate } from "@shared/lib/queryCache.js"
import { qk } from "@shared/lib/queryKeys.js"
import { useT, useEnumLabel, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency, formatDate } from "@shared/lib/format.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

const STATUS_FLOW = ["pending", "accepted", "packed", "out_for_delivery", "delivered"]

export function FarmerOrders() {
  const { orders, loading, updateStatus } = useOrders()
  const { offers, loading: offersLoading, updateStatus: updateOfferStatus } = useOffers()
  const { toast, confirm } = useToast()
  const { t, lang } = useT()
  const enumLabel = useEnumLabel()
  // Order lines snapshot their title at order time, translations included, so
  // they're read back through tcOrderItem() rather than off the live product.
  const { tcOrderItem } = useContentTranslation()

  // Invalidate the cache key rather than calling this page's own refresh():
  // the entry is shared, so every mounted hook watching orders or offers
  // updates from one event — and a request only goes out if something is
  // actually on screen watching it.
  useLiveFeed((event) => {
    if (event.type === "order_placed") invalidate(qk.orders)
    if (event.type === "offer_made" || event.type === "offer_accepted" || event.type === "offer_rejected") {
      invalidate(qk.offers)
    }
  })

  const pendingOffers = offers.filter((o) => o.status === "pending")

  // Accepting an offer creates a real Order server-side. This used to have to
  // reach over and call the OTHER hook's refresh() by hand, because each hook
  // owned its own private copy of its list and updateOfferStatus could only
  // ever refresh useOffers(). That coupling now lives where it belongs — in
  // useOffers.updateStatus, which invalidates orders/products/stats alongside
  // offers — so this handler is back to being purely about the toast.
  const handleOfferAction = async (offer, status) => {
    const buyerName = offer.buyer?.name || t("farmer.orders.buyerFallbackInline")

    // Declining is final server-side (an offer leaves `pending` once and can't
    // go back), so it gets a confirmation the way accepting doesn't.
    if (status === "rejected") {
      const ok = await confirm({
        title: t("farmer.orders.confirmDeclineOffer.title"),
        description: t("farmer.orders.confirmDeclineOffer.description", { name: buyerName }),
        confirmLabel: t("farmer.orders.confirmDeclineOffer.confirmLabel"),
        tone: "warning",
      })
      if (!ok) return
    }

    try {
      await updateOfferStatus(offer._id, status)
      if (status === "accepted") {
        toast.success(
          t("farmer.orders.toast.offerAccepted"),
          t("farmer.orders.toast.offerAcceptedDescription", {
            quantity: offer.quantity,
            unit: offer.unit,
            title: offer.productTitle,
            amount: formatCurrency(offer.offeredPrice * offer.quantity, lang),
          })
        )
      } else {
        toast.success(
          t("farmer.orders.toast.offerDeclined"),
          t("farmer.orders.toast.offerDeclinedDescription", {
            title: offer.productTitle,
            price: formatCurrency(offer.listedPrice, lang),
            unit: offer.unit,
          })
        )
      }
    } catch (err) {
      toast.error(
        status === "accepted"
          ? t("farmer.orders.error.acceptOffer", { name: buyerName })
          : t("farmer.orders.error.declineOffer", { name: buyerName }),
        err.message
      )
    }
  }

  const handleStatusChange = async (order, status) => {
    const buyerName = order.buyer?.name || t("farmer.orders.buyerFallbackInline")

    if (status === "rejected") {
      const ok = await confirm({
        title: t("farmer.orders.confirmRejectOrder.title"),
        description: t("farmer.orders.confirmRejectOrder.description", { name: buyerName }),
        confirmLabel: t("farmer.orders.confirmRejectOrder.confirmLabel"),
        tone: "danger",
      })
      if (!ok) return
    }

    try {
      await updateStatus(order._id, status)
      if (status === "rejected") {
        toast.success(t("farmer.orders.toast.orderRejected"), t("farmer.orders.toast.orderRejectedDescription", { name: buyerName }))
      } else {
        // One key with the status interpolated, not a sentence glued together
        // from a lowercased enum label — the label's casing and the word order
        // around it are both language-specific.
        toast.success(
          t("farmer.orders.toast.statusUpdated", { status: enumLabel("orderStatus", status) }),
          t("farmer.orders.toast.statusUpdatedDescription", { name: buyerName })
        )
      }
    } catch (err) {
      // The server rejects illegal transitions (and double-clicks on an
      // already-advanced order) with a real reason — surface it verbatim, it
      // already arrives in the caller's language via Accept-Language.
      toast.error(status === "rejected" ? t("farmer.orders.error.reject") : t("farmer.orders.error.update"), err.message)
    }
  }

  return (
    <AppShell title={t("farmer.orders.title")}>
      {!offersLoading && pendingOffers.length > 0 && (
        <div className="mb-8">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
            <Sparkles size={14} className="text-[var(--color-brand-400)]" /> {t("farmer.orders.offers.title")}
          </h2>
          <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="space-y-3">
            {pendingOffers.map((offer) => (
              <motion.div key={offer._id} variants={fadeUp}>
                <SpotlightCard className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[var(--color-text-primary)]">
                        {offer.buyer?.name || t("farmer.orders.buyerFallback")}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {t("farmer.orders.offers.line", { title: offer.productTitle, quantity: offer.quantity, unit: offer.unit })}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                      {t("farmer.orders.offers.perUnit", { price: formatCurrency(offer.offeredPrice, lang), unit: offer.unit })}
                      <span className="ml-1 font-normal text-[var(--color-text-muted)]">
                        {t("farmer.orders.offers.listed", { price: formatCurrency(offer.listedPrice, lang) })}
                      </span>
                    </p>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">{offer.reasoning}</p>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    {t("farmer.orders.deliverTo", { address: offer.deliveryAddress })}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--overlay-8)] pt-3">
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {t("farmer.orders.offers.total", { amount: formatCurrency(offer.offeredPrice * offer.quantity, lang) })}
                    </span>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => handleOfferAction(offer, "rejected")} className="text-[var(--color-danger)]">
                        <X size={14} /> {t("farmer.orders.offers.decline")}
                      </Button>
                      <Button size="sm" onClick={() => handleOfferAction(offer, "accepted")}>
                        <Check size={14} /> {t("farmer.orders.offers.accept")}
                      </Button>
                    </div>
                  </div>
                </SpotlightCard>
              </motion.div>
            ))}
          </motion.div>
        </div>
      )}

      {loading ? (
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t("farmer.orders.empty.title")} description={t("farmer.orders.empty.description")} />
      ) : (
        <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="space-y-3">
          {orders.map((order) => {
            const flowIndex = STATUS_FLOW.indexOf(order.status)
            const nextStatus = flowIndex >= 0 ? STATUS_FLOW[flowIndex + 1] : null
            const canReject = order.status === "pending"

            return (
              <motion.div key={order._id} variants={fadeUp} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[var(--color-text-primary)]">
                      {order.buyer?.name || t("farmer.orders.buyerFallback")}
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)]">{formatDate(order.createdAt, lang)}</p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>

                <div className="mt-3 space-y-1">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                      <span>{t("farmer.orders.itemLine", { title: tcOrderItem(item).title, quantity: item.quantity })}</span>
                      <span>{formatCurrency(item.price * item.quantity, lang)}</span>
                    </div>
                  ))}
                </div>

                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  {t("farmer.orders.deliverTo", { address: order.deliveryAddress })}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--overlay-8)] pt-3">
                  <span className="font-semibold text-[var(--color-text-primary)]">{formatCurrency(order.totalAmount, lang)}</span>
                  {(nextStatus || canReject) && (
                    <div className="flex gap-2">
                      {canReject && (
                        <Button variant="ghost" size="sm" onClick={() => handleStatusChange(order, "rejected")} className="text-[var(--color-danger)]">
                          <X size={14} /> {t("farmer.orders.reject")}
                        </Button>
                      )}
                      {nextStatus && (
                        // The button names the state it moves the order INTO,
                        // so the closed vocabulary is the whole label — no
                        // sentence to build, straight from enumLabel.
                        <Button size="sm" onClick={() => handleStatusChange(order, nextStatus)}>
                          {enumLabel("orderStatus", nextStatus)} <ArrowRight size={14} />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )
          })}
        </motion.div>
      )}
    </AppShell>
  )
}
