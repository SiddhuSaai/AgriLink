import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Image, Plus, Trash2, Pencil, Loader2, ImagePlus, Eye, EyeOff, AlertCircle, Link2Off } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { Button, Input, Select, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { useAdminBanners, bannerImageUrl } from "@shared/hooks/useBanners.js"
import { useProducts } from "@shared/hooks/useProducts.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { useT, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"
import { productImageUrl } from "@shared/lib/images.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

function BannerForm({ initial, products, productsLoading, onSubmit, onCancel, submitting }) {
  const { t, lang } = useT()
  const { tc } = useContentTranslation()
  const [fields, setFields] = useState(() => ({
    product: initial?.product?._id || initial?.product || "",
    sortOrder: initial?.sortOrder ?? 0,
    active: initial?.active ?? true,
  }))
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const fileRef = useRef(null)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const shownImage = preview || (initial ? bannerImageUrl(initial) : null)

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFields((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit(fields, file)
  }

  return (
    <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} onSubmit={handleSubmit} className="card space-y-3 p-4">
      <div>
        <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
          {t("admin.banners.form.image")} {!initial && <span className="text-[var(--color-danger)]">*</span>}
        </label>
        <div className="relative aspect-[16/9] w-full max-w-md overflow-hidden rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--overlay-5)]">
          {/* `shownImage` is either a local object-URL preview of a file the
              admin just picked or the saved GridFS URL. Img handles both, and
              routing the saved case through it means a banner whose image has
              gone missing shows the same empty-state icon as "no image yet"
              rather than a broken-image glyph. */}
          <Img
            src={shownImage}
            alt=""
            imgClassName="object-cover"
            priority
            fallback={<ImagePlus size={24} className="text-[var(--color-text-muted)]" />}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="absolute inset-0 grid place-items-center bg-black/50 text-white opacity-0 transition-opacity hover:opacity-100"
          >
            <ImagePlus size={22} />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ""
            if (f) setFile(f)
          }}
        />
        <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{t("admin.banners.form.imageHint")}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.banners.form.linksTo")}
          </label>
          {/* Only the option TEXT is localised — the value stays the product's
              ObjectId, which is what the server stores. */}
          <Select name="product" value={fields.product} onChange={handleChange} disabled={productsLoading}>
            <option value="">{t("admin.banners.form.noProduct")}</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {t("admin.banners.form.productOption", {
                  title: tc(p, "title"),
                  price: formatCurrency(p.price, lang),
                  unit: tc(p, "unit"),
                })}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.common.sortOrder")}
          </label>
          <Input name="sortOrder" type="number" value={fields.sortOrder} onChange={handleChange} />
        </div>
      </div>

      <label className="flex h-11 w-fit cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3 text-sm text-[var(--color-text-primary)]">
        <input type="checkbox" name="active" checked={fields.active} onChange={handleChange} className="accent-[var(--color-brand-500)]" />
        {t("admin.banners.form.live")}
      </label>

      <div className="flex gap-2">
        <Button type="submit" loading={submitting} disabled={!initial && !file}>
          {initial ? t("admin.common.saveChanges") : t("admin.banners.form.create")}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </motion.form>
  )
}

export function AdminBanners() {
  const { banners, loading, error, create, update, remove } = useAdminBanners()
  // Verified, in-stock-or-not listings across every seller — a banner should
  // only ever be able to point at something a buyer could actually land on.
  const { products, loading: productsLoading } = useProducts({ limit: 100 })
  const { toast, confirm } = useToast()
  const { t, lang } = useT()
  const { tc } = useContentTranslation()

  const [editing, setEditing] = useState(null) // banner object, or "new"
  const [submitting, setSubmitting] = useState(false)

  const run = async (fn, { success, description, failure }) => {
    setSubmitting(true)
    try {
      await fn()
      setEditing(null)
      toast.success(success, description)
    } catch (err) {
      toast.error(failure, err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (banner) => {
    const ok = await confirm({
      title: t("admin.banners.confirmDelete.title"),
      description: t("admin.banners.confirmDelete.body"),
      confirmLabel: t("common.delete"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await remove(banner._id)
      toast.success(t("admin.banners.toast.deleted"))
    } catch (err) {
      toast.error(t("admin.banners.toast.deleteFailed"), err.message)
    }
  }

  const toggleActive = async (banner) => {
    const next = !banner.active
    try {
      await update(banner._id, { active: String(next) })
      toast.success(
        next ? t("admin.banners.toast.live") : t("admin.banners.toast.hidden"),
        t("admin.banners.toast.visibilityBody")
      )
    } catch (err) {
      toast.error(t("admin.banners.toast.visibilityFailed"), err.message)
    }
  }

  return (
    <AppShell title={t("admin.banners.title")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">{t("admin.banners.subtitle")}</p>
          {banners.length > 0 && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t("admin.banners.count", { count: banners.length })} ·{" "}
              {t("admin.banners.liveCount", { count: banners.filter((b) => b.active).length })}
            </p>
          )}
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus size={15} /> {t("admin.banners.new")}
        </Button>
      </div>

      {/* Only the list-load failure renders here: it's a persistent state, not
          an action outcome. Create/update/delete results go through toasts. */}
      {error && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      {editing === "new" && (
        <div className="mt-4">
          <BannerForm
            products={products}
            productsLoading={productsLoading}
            onSubmit={(fields, file) =>
              run(() => create(fields, file), {
                success: t("admin.banners.toast.created"),
                description: fields.active
                  ? t("admin.banners.toast.createdLive")
                  : t("admin.banners.toast.createdHidden"),
                failure: t("admin.banners.toast.createFailed"),
              })
            }
            onCancel={() => setEditing(null)}
            submitting={submitting}
          />
        </div>
      )}

      <div className="mt-5">
        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : banners.length === 0 ? (
          <EmptyState
            icon={Image}
            title={t("admin.banners.empty.title")}
            description={t("admin.banners.empty.body")}
            action={
              <Button onClick={() => setEditing("new")}>
                <Plus size={15} /> {t("admin.common.createOne")}
              </Button>
            }
          />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.03)} className="space-y-2.5">
            {banners.map((b) =>
              editing?._id === b._id ? (
                <BannerForm
                  key={b._id}
                  initial={b}
                  products={products}
                  productsLoading={productsLoading}
                  onSubmit={(fields, file) =>
                    run(() => update(b._id, fields, file), {
                      success: t("admin.banners.toast.saved"),
                      failure: t("admin.banners.toast.saveFailed"),
                    })
                  }
                  onCancel={() => setEditing(null)}
                  submitting={submitting}
                />
              ) : (
                <motion.div key={b._id} variants={fadeUp} className="card flex items-center gap-3 p-3">
                  <div className="h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--overlay-5)]">
                    {/* This had no null guard, so a banner with no image
                        rendered literally src="null" and the browser's broken
                        glyph. Img treats a null src as the empty state. */}
                    <Img
                      src={bannerImageUrl(b)}
                      alt=""
                      imgClassName="object-cover"
                      fallback={<Image size={16} className="text-[var(--color-text-muted)]" />}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium text-[var(--color-text-primary)]">
                        {b.product ? tc(b.product, "title") : t("admin.banners.noProductLinked")}
                      </p>
                      {!b.active && <Badge tone="neutral">{t("admin.common.hidden")}</Badge>}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                      {b.product ? (
                        <>
                          {formatCurrency(b.product.price, lang)}
                          {/* Both elements are spans because this thumbnail sits
                              inside a <p>: Img's default <div> wrapper would make
                              the browser close the paragraph early and break the
                              row. The outer span owns the size and the Img fills
                              it, rather than passing sizing through className —
                              that would collide with Img's own h-full/w-full on
                              the same element. */}
                          {b.product.images?.[0] && (
                            <span className="ml-1.5 inline-block h-4 w-4 overflow-hidden rounded align-middle">
                              <Img as="span" src={productImageUrl(b.product)} alt="" imgClassName="object-cover" />
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <Link2Off size={11} /> {t("admin.banners.imageOnly")}
                        </>
                      )}
                      {" · "}
                      {t("admin.banners.sortMeta", { order: b.sortOrder })}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleActive(b)}
                      title={b.active ? t("admin.banners.actions.hide") : t("admin.banners.actions.show")}
                    >
                      {b.active ? <Eye size={14} /> : <EyeOff size={14} />}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(b)} title={t("common.edit")}>
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(b)}
                      className="text-[var(--color-danger)]"
                      title={t("common.delete")}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </motion.div>
              )
            )}
          </motion.div>
        )}
      </div>
    </AppShell>
  )
}
