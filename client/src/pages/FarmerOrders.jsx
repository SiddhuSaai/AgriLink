import { motion } from "framer-motion"
import { ClipboardList, Loader2, ArrowRight, X } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { OrderStatusBadge, ORDER_STATUS_META } from "../components/marketplace/OrderStatusBadge.jsx"
import { Button, EmptyState } from "../components/ui/Primitives.jsx"
import { useOrders } from "../hooks/useOrders.js"
import { useLiveFeed } from "../hooks/useLiveFeed.js"
import { stagger, fadeUp } from "../lib/animations.js"

const STATUS_FLOW = ["pending", "accepted", "packed", "out_for_delivery", "delivered"]

export function FarmerOrders() {
  const { orders, loading, updateStatus, refresh } = useOrders()

  useLiveFeed((event) => {
    if (event.type === "order_placed") refresh()
  })

  return (
    <AppShell title="Orders">
      {loading ? (
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No orders yet" description="Orders placed for your products will show up here." />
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
                    <p className="text-sm font-medium text-[var(--color-text-primary)]">{order.buyer?.name || "Buyer"}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">{new Date(order.createdAt).toLocaleDateString()}</p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>

                <div className="mt-3 space-y-1">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                      <span>
                        {item.title} × {item.quantity}
                      </span>
                      <span>₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>

                <p className="mt-2 text-xs text-[var(--color-text-muted)]">Deliver to: {order.deliveryAddress}</p>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--overlay-8)] pt-3">
                  <span className="font-semibold text-[var(--color-text-primary)]">₹{order.totalAmount}</span>
                  {(nextStatus || canReject) && (
                    <div className="flex gap-2">
                      {canReject && (
                        <Button variant="ghost" size="sm" onClick={() => updateStatus(order._id, "rejected")} className="text-[var(--color-danger)]">
                          <X size={14} /> Reject
                        </Button>
                      )}
                      {nextStatus && (
                        <Button size="sm" onClick={() => updateStatus(order._id, nextStatus)}>
                          {ORDER_STATUS_META[nextStatus].label} <ArrowRight size={14} />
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
