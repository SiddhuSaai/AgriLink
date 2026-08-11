import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { PackageSearch, Check, X, Loader2 } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { Button, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useAdminProducts } from "@shared/hooks/useAdminProducts.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useEnumLabel, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

// Just the filter values — every tab except "all" IS a Product.status enum
// member, so its label comes from enumLabel at render time rather than a
// second, tab-only set of strings that could drift from the badge printed on
// the cards underneath.
const TABS = ["", "pending", "verified", "rejected"]

const STATUS_TONE = { pending: "warning", verified: "success", rejected: "danger" }

export function AdminProducts() {
  const [status, setStatus] = useState("pending")
  const { products, loading, error, moderate } = useAdminProducts(status)
  const { toast, confirm } = useToast()
  const { t, lang } = useT()
  const enumLabel = useEnumLabel()
  // Listing titles, units and category names are farmer-typed content, so the
  // moderator reads them in their own language too — including inside the
  // confirmation copy, which quotes the title back at them.
  const { tc } = useContentTranslation()

  // A failed list load now clears the table rather than leaving the previous
  // tab's rows under the new tab's label — so it needs to say why it's empty.
  useEffect(() => {
    if (error) toast.error(t("admin.products.loadFailed"), error)
  }, [error, toast, t])

  const approve = async (product) => {
    try {
      await moderate(product._id, "verified")
      toast.success(t("admin.products.approvedToast"), t("admin.products.approvedToastBody", { title: tc(product, "title") }))
    } catch (err) {
      toast.error(t("admin.products.approveFailed"), err.message)
    }
  }

  // Rejecting isn't scoped to this screen — it pulls the listing out of every
  // buyer's marketplace — so it gets a confirmation step that approving
  // doesn't need.
  const reject = async (product) => {
    const ok = await confirm({
      title: t("admin.products.rejectConfirmTitle", { title: tc(product, "title") }),
      description: t("admin.products.rejectConfirmBody", { seller: product.owner?.name || t("admin.products.theSeller") }),
      confirmLabel: t("admin.products.rejectConfirmLabel"),
      tone: "warning",
    })
    if (!ok) return
    try {
      await moderate(product._id, "rejected")
      toast.success(t("admin.products.rejectedToast"), t("admin.products.rejectedToastBody", { title: tc(product, "title") }))
    } catch (err) {
      toast.error(t("admin.products.rejectFailed"), err.message)
    }
  }

  return (
    <AppShell title={t("admin.products.title")}>
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setStatus(tab)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              status === tab
                ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                : "bg-[var(--overlay-5)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            {tab === "" ? t("common.all") : enumLabel("productStatus", tab)}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : products.length === 0 ? (
          <EmptyState icon={PackageSearch} title={t("admin.products.emptyTitle")} description={t("admin.products.emptyBody")} />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => {
              const imageUrl = productImageUrl(p)
              return (
                <motion.div key={p._id} variants={fadeUp} className="card p-4">
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[var(--overlay-5)]">
                      <Img
                        src={imageUrl}
                        alt={tc(p, "title")}
                        imgClassName="object-cover"
                        fallback={<PackageSearch size={16} className="text-[var(--color-text-muted)]" />}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--color-text-primary)]">{tc(p, "title")}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">{t("admin.products.bySeller", { name: p.owner?.name })}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {t("admin.products.priceLine", {
                          price: formatCurrency(p.price, lang),
                          unit: tc(p, "unit"),
                          category: tc(p, "categoryName"),
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <Badge tone={STATUS_TONE[p.status]}>{enumLabel("productStatus", p.status)}</Badge>
                    <div className="flex gap-1.5">
                      {p.status !== "verified" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => approve(p)}
                          className="text-[var(--color-success)]"
                          title={t("admin.products.approve")}
                        >
                          <Check size={14} />
                        </Button>
                      )}
                      {p.status !== "rejected" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => reject(p)}
                          className="text-[var(--color-danger)]"
                          title={t("admin.products.reject")}
                        >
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
