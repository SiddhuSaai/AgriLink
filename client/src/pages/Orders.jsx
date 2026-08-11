import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Package, Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { OrderStatusBadge } from "../components/marketplace/OrderStatusBadge.jsx"
import { EmptyState } from "../components/ui/Primitives.jsx"
import { useOrders } from "../hooks/useOrders.js"
import { useLiveFeed } from "../hooks/useLiveFeed.js"
import { stagger, fadeUp } from "../lib/animations.js"

export function Orders() {
  const { orders, loading, refresh } = useOrders()

  useLiveFeed((event) => {
    if (event.type === "order_status" || event.type === "order_placed") refresh()
  })

  return (
    <AppShell title="Your Orders">
      {loading ? (
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState icon={Package} title="No orders yet" description="Once you check out, your orders and their delivery status will show up here." />
      ) : (
        <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="space-y-3">
          {orders.map((order) => (
            <motion.div key={order._id} variants={fadeUp} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">{order.farmer?.name || "Farmer"}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">{new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>

              <div className="mt-3 space-y-1">
                {order.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                    <span>
                      {item.title} × {item.quantity}
                      {order.status === "delivered" && (
                        <Link to={`/app/products/${item.product}`} className="ml-2 text-xs text-[var(--color-brand-400)] hover:underline">
                          Review
                        </Link>
                      )}
                    </span>
                    <span>₹{item.price * item.quantity}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex justify-between border-t border-[var(--overlay-8)] pt-3 text-sm font-semibold text-[var(--color-text-primary)]">
                <span>Total</span>
                <span>₹{order.totalAmount}</span>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </AppShell>
  )
}
