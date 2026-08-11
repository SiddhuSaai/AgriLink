import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, Textarea } from "../components/ui/Primitives.jsx"
import { useCart } from "../hooks/useCart.js"
import { useOrders } from "../hooks/useOrders.js"

export function Checkout() {
  const { cart, loading } = useCart()
  const { checkout } = useOrders()
  const navigate = useNavigate()
  const [address, setAddress] = useState("")
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState("")

  const handlePlaceOrder = async (e) => {
    e.preventDefault()
    setPlacing(true)
    setError("")
    try {
      await checkout(address)
      navigate("/app/orders")
    } catch (err) {
      setError(err.message)
      setPlacing(false)
    }
  }

  if (loading || !cart) {
    return (
      <AppShell title="Checkout">
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      </AppShell>
    )
  }

  const items = cart.items.filter((i) => i.product)
  const total = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0)
  const farmerCount = new Set(items.map((i) => String(i.product.owner))).size

  return (
    <AppShell title="Checkout">
      <div className="mx-auto max-w-lg">
        <div className="card p-5">
          <h2 className="font-semibold text-[var(--color-text-primary)]">Order summary</h2>
          <div className="mt-3 space-y-2">
            {items.map((i) => (
              <div key={i.product._id} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                <span>
                  {i.product.title} × {i.quantity}
                </span>
                <span>₹{i.product.price * i.quantity}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between border-t border-[var(--color-border)] pt-3 font-semibold text-[var(--color-text-primary)]">
            <span>Total</span>
            <span>₹{total}</span>
          </div>
          {farmerCount > 1 && (
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              Items are from {farmerCount} different farmers — this will create {farmerCount} separate orders.
            </p>
          )}
        </div>

        <form onSubmit={handlePlaceOrder} className="card mt-4 p-5">
          <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">Delivery address</label>
          <Textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House / street, city, state, PIN code"
            rows={3}
            required
          />
          {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}
          <Button type="submit" loading={placing} className="mt-4 w-full">
            Place Order — ₹{total}
          </Button>
          <p className="mt-3 text-center text-xs text-[var(--color-text-muted)]">
            Demo checkout — creates a real order in the database, no payment is processed.
          </p>
        </form>
      </div>
    </AppShell>
  )
}
