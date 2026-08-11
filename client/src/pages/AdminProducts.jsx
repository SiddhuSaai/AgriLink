import { useState } from "react"
import { motion } from "framer-motion"
import { PackageSearch, Check, X, Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, Badge, EmptyState } from "../components/ui/Primitives.jsx"
import { API_URL } from "../lib/api.js"
import { useAdminProducts } from "../hooks/useAdminProducts.js"
import { stagger, fadeUp } from "../lib/animations.js"

const TABS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
]

const STATUS_TONE = { pending: "warning", verified: "success", rejected: "danger" }

export function AdminProducts() {
  const [status, setStatus] = useState("pending")
  const { products, loading, moderate } = useAdminProducts(status)

  return (
    <AppShell title="Listings">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setStatus(t.value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              status === t.value
                ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                : "bg-[var(--overlay-5)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : products.length === 0 ? (
          <EmptyState icon={PackageSearch} title="Nothing here" description="No listings match this filter." />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => {
              const imageUrl = p.images?.[0] ? `${API_URL}/api/products/images/${p.images[0]}` : null
              return (
                <motion.div key={p._id} variants={fadeUp} className="card p-4">
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[var(--overlay-5)]">
                      {imageUrl && <img src={imageUrl} alt={p.title} className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--color-text-primary)]">{p.title}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">by {p.owner?.name}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        ₹{p.price}/{p.unit} · {p.category}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
                    <div className="flex gap-1.5">
                      {p.status !== "verified" && (
                        <Button variant="ghost" size="sm" onClick={() => moderate(p._id, "verified")} className="text-[var(--color-success)]">
                          <Check size={14} />
                        </Button>
                      )}
                      {p.status !== "rejected" && (
                        <Button variant="ghost" size="sm" onClick={() => moderate(p._id, "rejected")} className="text-[var(--color-danger)]">
                          <X size={14} />
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </motion.div>
        )}
      </div>
    </AppShell>
  )
}
