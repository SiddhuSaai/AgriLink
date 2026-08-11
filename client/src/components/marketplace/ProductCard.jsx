import { Link } from "react-router-dom"
import { Star, Leaf } from "lucide-react"
import { API_URL } from "../../lib/api.js"
import { SpotlightCard } from "../ui/SpotlightCard.jsx"
import { Badge } from "../ui/Primitives.jsx"

export function ProductCard({ product }) {
  const imageUrl = product.images?.[0] ? `${API_URL}/api/products/images/${product.images[0]}` : null

  return (
    <Link to={`/app/products/${product._id}`}>
      <SpotlightCard className="flex h-full flex-col">
        <div className="-m-px mb-0 aspect-[4/3] w-[calc(100%+2px)] overflow-hidden rounded-t-2xl bg-[var(--overlay-5)]">
          {imageUrl ? (
            <img src={imageUrl} alt={product.title} className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center text-[var(--color-text-muted)]">
              <Leaf size={28} />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="neutral">{product.category}</Badge>
            {product.status === "pending" && <Badge tone="warning">Pending review</Badge>}
          </div>
          <p className="truncate font-medium text-[var(--color-text-primary)]">{product.title}</p>
          <div className="mt-auto flex items-center justify-between pt-2">
            <p className="text-lg font-semibold text-[var(--color-text-primary)]">
              ₹{product.price}
              <span className="text-xs font-normal text-[var(--color-text-muted)]">/{product.unit}</span>
            </p>
            {product.ratingCount > 0 && (
              <div className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                <Star size={12} className="fill-[var(--color-warning)] text-[var(--color-warning)]" />
                {product.ratingAvg.toFixed(1)}
              </div>
            )}
          </div>
        </div>
      </SpotlightCard>
    </Link>
  )
}
