import { Link, useNavigate } from "react-router-dom"
import { Trash2, ShoppingBasket, Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, EmptyState, buttonClass } from "../components/ui/Primitives.jsx"
import { API_URL } from "../lib/api.js"
import { useCart } from "../hooks/useCart.js"

export function Cart() {
  const { cart, loading, updateItem, removeItem } = useCart()
  const navigate = useNavigate()

  if (loading || !cart) {
    return (
      <AppShell title="Cart">
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      </AppShell>
    )
  }

  const items = cart.items.filter((i) => i.product)
  const total = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0)

  return (
    <AppShell title="Cart">
      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingBasket}
          title="Your cart is empty"
          description="Browse the marketplace and add something fresh."
          action={
            <Link to="/app" className={buttonClass("primary", "sm")}>
              Go to Marketplace
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-3">
            {items.map((item) => {
              const p = item.product
              const imageUrl = p.images?.[0] ? `${API_URL}/api/products/images/${p.images[0]}` : null
              return (
                <div key={p._id} className="card flex items-center gap-4 p-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--overlay-5)]">
                    {imageUrl && <img src={imageUrl} alt={p.title} className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-[var(--color-text-primary)]">{p.title}</p>
                    <p className="text-sm text-[var(--color-text-muted)]">
                      ₹{p.price} / {p.unit}
                    </p>
                  </div>
                  <div className="flex items-center rounded-lg border border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={() => updateItem(p._id, Math.max(1, item.quantity - 1))}
                      className="grid h-9 w-9 place-items-center text-[var(--color-text-secondary)]"
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-sm text-[var(--color-text-primary)]">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateItem(p._id, item.quantity + 1)}
                      className="grid h-9 w-9 place-items-center text-[var(--color-text-secondary)]"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(p._id)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                    aria-label="Remove"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )
            })}
          </div>

          <div className="card h-fit p-5">
            <h2 className="font-semibold text-[var(--color-text-primary)]">Order summary</h2>
            <div className="mt-4 flex justify-between text-sm text-[var(--color-text-secondary)]">
              <span>Subtotal</span>
              <span>₹{total}</span>
            </div>
            <div className="mt-1 flex justify-between text-xs text-[var(--color-text-muted)]">
              <span>Delivery</span>
              <span>Calculated at checkout</span>
            </div>
            <div className="mt-3 border-t border-[var(--color-border)] pt-3">
              <div className="flex justify-between font-semibold text-[var(--color-text-primary)]">
                <span>Total</span>
                <span>₹{total}</span>
              </div>
            </div>
            <Button className="mt-4 w-full" onClick={() => navigate("/app/checkout")}>
              Proceed to Checkout
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  )
}
