import { useState } from "react"
import { motion } from "framer-motion"
import { Plus, Pencil, Trash2, Package, CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { ProductForm } from "@shared/components/marketplace/ProductForm.jsx"
import { Button, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { SpotlightCard } from "@shared/components/ui/SpotlightCard.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useMyProducts } from "@shared/hooks/useMyProducts.js"
import { useT, useEnumLabel, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

// Icon and tone only. The visible label is a closed vocabulary the server model
// already owns, so it comes from enumLabel("productStatus", …) at render time
// rather than being a second, untranslatable source of truth here.
const STATUS_META = {
  pending: { icon: Clock, tone: "warning" },
  verified: { icon: CheckCircle2, tone: "success" },
  rejected: { icon: XCircle, tone: "danger" },
}

export function MyProducts() {
  const { products, loading, error, create, update, remove } = useMyProducts()
  const { toast, confirm } = useToast()
  const { t, lang } = useT()
  const enumLabel = useEnumLabel()
  // Titles and units are farmer-typed CONTENT — read-only display goes through
  // tc(), while the value handed to the form and echoed back in a save toast
  // stays the raw English the seller actually typed.
  const { tc } = useContentTranslation()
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
    // Deliberately the raw typed title, not tc() — this echoes back what the
    // seller just entered in the form, which is the string they're looking at.
    const title = fields.title?.trim() || editing?.title || t("farmer.products.fallbackTitle")
    try {
      if (editing) {
        await update(editing._id, fields, images)
        toast.success(t("farmer.products.toast.saved"), t("farmer.products.toast.savedDescription", { title }))
      } else {
        await create(fields, images)
        toast.success(t("farmer.products.toast.published"), t("farmer.products.toast.publishedDescription", { title }))
      }
      setFormOpen(false)
      setEditing(null)
    } catch (err) {
      // The form deliberately stays open on failure so a long Crop Passport
      // entry isn't lost to a network blip — the toast is the only signal.
      // err.message is server prose and already arrives translated (every API
      // call carries Accept-Language), so it isn't wrapped in t().
      toast.error(
        editing ? t("farmer.products.error.save", { title }) : t("farmer.products.error.publish", { title }),
        err.message
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (product) => {
    const title = tc(product, "title")
    const ok = await confirm({
      title: t("farmer.products.confirmDelete.title", { title }),
      description: t("farmer.products.confirmDelete.description"),
      confirmLabel: t("farmer.products.deleteListing"),
      tone: "danger",
    })
    if (!ok) return

    try {
      await remove(product._id)
      toast.success(t("farmer.products.toast.deleted"), t("farmer.products.toast.deletedDescription", { title }))
    } catch (err) {
      toast.error(t("farmer.products.error.delete", { title }), err.message)
    }
  }

  return (
    <AppShell title={t("farmer.products.title")}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--color-text-secondary)]">{t("farmer.products.count", { count: products.length })}</p>
        <Button size="sm" onClick={openCreate}>
          <Plus size={16} /> {t("farmer.products.add")}
        </Button>
      </div>

      {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

      {formOpen && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="card mt-4 p-4">
          <h2 className="mb-3 font-semibold text-[var(--color-text-primary)]">
            {editing ? t("farmer.products.form.editTitle") : t("farmer.products.form.newTitle")}
          </h2>
          <ProductForm
            initialValues={editing}
            onSubmit={handleSubmit}
            onCancel={() => setFormOpen(false)}
            submitLabel={editing ? t("farmer.products.form.save") : t("farmer.products.form.create")}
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
          <EmptyState icon={Package} title={t("farmer.products.empty.title")} description={t("farmer.products.empty.description")} />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => {
              const meta = STATUS_META[p.status]
              const imageUrl = productImageUrl(p)
              return (
                <motion.div key={p._id} variants={fadeUp}>
                  <SpotlightCard className="flex h-full flex-col p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--overlay-5)]">
                        <Img
                          src={imageUrl}
                          alt={tc(p, "title")}
                          imgClassName="object-cover"
                          fallback={<Package size={16} className="text-[var(--color-text-muted)]" />}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[var(--color-text-primary)]">{tc(p, "title")}</p>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {t("farmer.products.priceAndStock", {
                            price: formatCurrency(p.price, lang),
                            unit: tc(p, "unit"),
                            count: p.quantity,
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <Badge tone={meta.tone}>
                        <meta.icon size={11} className="mr-1 inline" />
                        {enumLabel("productStatus", p.status)}
                      </Badge>
                    </div>
                    <div className="mt-auto flex items-center gap-2 pt-3">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                        <Pencil size={14} /> {t("common.edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(p)}
                        aria-label={t("farmer.products.deleteListing")}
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
