import { useState } from "react"
import { motion } from "framer-motion"
import { Plus, Pencil, Trash2, Package, CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { ProductForm } from "../components/marketplace/ProductForm.jsx"
import { Button, Badge, EmptyState } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { API_URL } from "../lib/api.js"
import { useMyProducts } from "../hooks/useMyProducts.js"
import { stagger, fadeUp } from "../lib/animations.js"

const STATUS_META = {
  pending: { label: "Pending review", icon: Clock, tone: "warning" },
  verified: { label: "Verified", icon: CheckCircle2, tone: "success" },
  rejected: { label: "Rejected", icon: XCircle, tone: "danger" },
}

export function MyProducts() {
  const { products, loading, error, create, update, remove } = useMyProducts()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setFormOpen(true)
  }

  const handleSubmit = async (fields, images) => {
    setSaving(true)
    try {
      if (editing) await update(editing._id, fields, images)
      else await create(fields, images)
      setFormOpen(false)
      setEditing(null)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm("Delete this listing?")) return
    await remove(id)
  }

  return (
    <AppShell title="My Products">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--color-text-secondary)]">
          {products.length} listing{products.length !== 1 ? "s" : ""}
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus size={16} /> Add product
        </Button>
      </div>

      {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

      {formOpen && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="card mt-4 p-4">
          <h2 className="mb-3 font-semibold text-[var(--color-text-primary)]">{editing ? "Edit product" : "New product"}</h2>
          <ProductForm
            initialValues={editing}
            onSubmit={handleSubmit}
            onCancel={() => setFormOpen(false)}
            submitLabel={editing ? "Save changes" : "Create listing"}
            loading={saving}
          />
        </motion.div>
      )}

      <div className="mt-6">
        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : products.length === 0 ? (
          <EmptyState icon={Package} title="No products listed yet" description="Add your first product to start selling on AgriLink." />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => {
              const meta = STATUS_META[p.status]
              const imageUrl = p.images?.[0] ? `${API_URL}/api/products/images/${p.images[0]}` : null
              return (
                <motion.div key={p._id} variants={fadeUp}>
                  <SpotlightCard className="flex h-full flex-col p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--overlay-5)]">
                        {imageUrl && <img src={imageUrl} alt={p.title} className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[var(--color-text-primary)]">{p.title}</p>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          ₹{p.price}/{p.unit} · {p.quantity} in stock
                        </p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <Badge tone={meta.tone}>
                        <meta.icon size={11} className="mr-1 inline" />
                        {meta.label}
                      </Badge>
                    </div>
                    <div className="mt-auto flex items-center gap-2 pt-3">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                        <Pencil size={14} /> Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(p._id)}
                        className="ml-auto text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </SpotlightCard>
                </motion.div>
              )
            })}
          </motion.div>
        )}
      </div>
    </AppShell>
  )
}
