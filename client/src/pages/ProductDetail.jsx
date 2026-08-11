import { useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Star, ShoppingCart, Leaf, Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, Badge, Textarea } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { API_URL } from "../lib/api.js"
import { useAuth } from "../context/AuthContext.jsx"
import { useProduct } from "../hooks/useProduct.js"
import { useReviews } from "../hooks/useReviews.js"
import { useCart } from "../hooks/useCart.js"
import { useOrders } from "../hooks/useOrders.js"

function StarPicker({ value, onChange }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={`${n} stars`}>
          <Star size={22} className={n <= value ? "fill-[var(--color-warning)] text-[var(--color-warning)]" : "text-[var(--overlay-25)]"} />
        </button>
      ))}
    </div>
  )
}

export function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { product, loading } = useProduct(id)
  const { reviews, create: createReview } = useReviews(id)
  const { addItem } = useCart()
  const { orders } = useOrders()

  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" })
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState("")

  const isBuyer = user?.role === "buyer"
  const reviewableOrder = orders.find((o) => o.status === "delivered" && o.items.some((i) => String(i.product) === id))
  const alreadyReviewed = reviews.some((r) => String(r.buyer?._id) === String(user?.id))

  const handleAddToCart = async () => {
    setAdding(true)
    try {
      await addItem(id, quantity)
      setAdded(true)
      setTimeout(() => setAdded(false), 2000)
    } finally {
      setAdding(false)
    }
  }

  const handleReviewSubmit = async (e) => {
    e.preventDefault()
    setSubmittingReview(true)
    setReviewError("")
    try {
      await createReview({ orderId: reviewableOrder._id, rating: reviewForm.rating, comment: reviewForm.comment })
      setReviewForm({ rating: 5, comment: "" })
    } catch (err) {
      setReviewError(err.message)
    } finally {
      setSubmittingReview(false)
    }
  }

  if (loading || !product) {
    return (
      <AppShell title="Product">
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      </AppShell>
    )
  }

  const imageUrl = product.images?.[0] ? `${API_URL}/api/products/images/${product.images[0]}` : null

  return (
    <AppShell title={product.title}>
      <button onClick={() => navigate(-1)} className="mb-4 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
        ← Back
      </button>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[var(--overlay-5)]">
          {imageUrl ? (
            <img src={imageUrl} alt={product.title} className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center text-[var(--color-text-muted)]">
              <Leaf size={48} />
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <Badge tone="neutral">{product.category}</Badge>
            {product.ratingCount > 0 && (
              <div className="flex items-center gap-1 text-sm text-[var(--color-text-muted)]">
                <Star size={14} className="fill-[var(--color-warning)] text-[var(--color-warning)]" />
                {product.ratingAvg.toFixed(1)} ({product.ratingCount})
              </div>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-[var(--color-text-primary)]">{product.title}</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Sold by {product.owner?.name || "a local farmer"}</p>
          <p className="mt-4 text-3xl font-semibold text-[var(--color-text-primary)]">
            ₹{product.price}
            <span className="text-base font-normal text-[var(--color-text-muted)]"> / {product.unit}</span>
          </p>
          <p className="mt-4 leading-relaxed text-[var(--color-text-secondary)]">{product.description}</p>
          <p className="mt-3 text-xs text-[var(--color-text-muted)]">{product.quantity} {product.unit} available</p>

          {isBuyer && (
            <div className="mt-6 flex items-center gap-3">
              <div className="flex items-center rounded-xl border border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="grid h-11 w-11 place-items-center text-[var(--color-text-secondary)]"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-medium text-[var(--color-text-primary)]">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.quantity, q + 1))}
                  className="grid h-11 w-11 place-items-center text-[var(--color-text-secondary)]"
                >
                  +
                </button>
              </div>
              <Button onClick={handleAddToCart} loading={adding} disabled={product.quantity < 1} className="flex-1">
                <ShoppingCart size={16} /> {added ? "Added!" : "Add to Cart"}
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">Reviews ({reviews.length})</h2>

        {isBuyer && reviewableOrder && !alreadyReviewed && (
          <SpotlightCard className="mb-4 p-4">
            <p className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">You bought this — leave a review</p>
            <form onSubmit={handleReviewSubmit} className="space-y-3">
              <StarPicker value={reviewForm.rating} onChange={(rating) => setReviewForm((f) => ({ ...f, rating }))} />
              <Textarea
                value={reviewForm.comment}
                onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                placeholder="How was it?"
                rows={2}
              />
              {reviewError && <p className="text-sm text-[var(--color-danger)]">{reviewError}</p>}
              <Button type="submit" size="sm" loading={submittingReview}>
                Submit review
              </Button>
            </form>
          </SpotlightCard>
        )}

        {reviews.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No reviews yet.</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r._id} className="card p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">{r.buyer?.name || "Buyer"}</p>
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={13} className={i < r.rating ? "fill-[var(--color-warning)] text-[var(--color-warning)]" : "text-[var(--overlay-16)]"} />
                    ))}
                  </div>
                </div>
                {r.comment && <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  )
}
