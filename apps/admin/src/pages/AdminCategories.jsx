import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import * as Icons from "lucide-react"
import { Shapes, Plus, Trash2, Pencil, Loader2, ImagePlus, X, Eye, EyeOff, Sparkles, AlertCircle } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { Button, Input, Textarea, Select, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { useAdminCategories, categoryImageUrl } from "@shared/hooks/useCategories.js"
import { Img } from "@shared/components/ui/Img.jsx"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useContentTranslation, TRANSLATION_TARGETS, getLanguage } from "@shared/i18n/index.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

// A curated shortlist rather than every lucide icon — the point is a sensible
// fallback tile when no image is uploaded, not an icon browser.
const ICON_CHOICES = [
  "Leaf", "Apple", "Carrot", "Wheat", "Milk", "Sprout", "Flame", "Grape",
  "Cherry", "Egg", "Fish", "Nut", "Salad", "Soup", "Beef", "Croissant",
]

// Tamil / Hindi / Telugu, each labelled in its own script. The native label is
// data rather than a t() key on purpose: it has to read the same whatever
// language the admin has the app in, because the whole point of the row is
// "this is what a Tamil buyer will see".
const TRANSLATION_LANGS = TRANSLATION_TARGETS.map((code) => getLanguage(code))

function CategoryIcon({ name, size = 20, className = "" }) {
  const Icon = Icons[name] || Icons.Leaf
  return <Icon size={size} className={className} />
}

const emptyForm = { name: "", description: "", icon: "Leaf", sortOrder: 0, active: true }

function CategoryForm({ initial, onSubmit, onCancel, submitting }) {
  const { t } = useT()
  // Name/description stay the RAW English the admin typed — this is the form
  // they're editing, so translating the values back at them would make the
  // field impossible to correct.
  const [fields, setFields] = useState(() => ({
    name: initial?.name || "",
    description: initial?.description || "",
    icon: initial?.icon || "Leaf",
    sortOrder: initial?.sortOrder ?? 0,
    active: initial?.active ?? true,
    // Manual translation overrides ride along as flat multipart fields in the
    // same FormData the image already uses. They start EMPTY rather than
    // pre-filled with the stored translation: empty means "keep whatever the
    // server generates", and the stored value is shown as the placeholder so
    // the admin can see exactly what they'd be overriding.
    ...Object.fromEntries(TRANSLATION_LANGS.map((l) => [`i18n_${l.code}_name`, ""])),
  }))
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [removeImage, setRemoveImage] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const existingUrl = !removeImage && !file ? categoryImageUrl(initial) : null
  const shownImage = preview || existingUrl

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFields((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    // Blank override fields are dropped instead of being sent as "": the hook's
    // FormData builder appends anything that isn't undefined, and an untouched
    // form must never blank out a translation the server already generated.
    const payload = { ...fields }
    for (const target of TRANSLATION_LANGS) {
      const key = `i18n_${target.code}_name`
      if (!String(payload[key] ?? "").trim()) delete payload[key]
    }
    onSubmit({ ...payload, ...(removeImage ? { removeImage: "true" } : {}) }, file)
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleSubmit}
      className="card space-y-3 p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        {/* Tile image. Optional by design — a category is usable the moment
            it's created, and the icon below is the fallback. */}
        <div className="shrink-0">
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.categories.form.tileImage")}
          </label>
          <div className="relative h-24 w-24 overflow-hidden rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--overlay-5)]">
            {/* Handles both the local object-URL preview of a just-picked file
                and the saved GridFS URL, and falls back to the same icon the
                storefront tile uses if the saved image has gone missing. */}
            <Img
              src={shownImage}
              alt=""
              imgClassName="object-cover"
              priority
              fallback={<CategoryIcon name={fields.icon} size={26} className="text-[var(--color-text-muted)]" />}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 grid place-items-center bg-black/50 text-white opacity-0 transition-opacity hover:opacity-100"
            >
              <ImagePlus size={20} />
            </button>
            {shownImage && (
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setRemoveImage(true)
                }}
                aria-label={t("admin.categories.form.removeImage")}
                className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white"
              >
                <X size={11} />
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              if (f) {
                setFile(f)
                setRemoveImage(false)
              }
            }}
          />
        </div>

        <div className="flex-1 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
              {t("admin.categories.form.name")}
            </label>
            <Input
              name="name"
              value={fields.name}
              onChange={handleChange}
              placeholder={t("admin.categories.form.namePlaceholder")}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
              {t("admin.categories.form.description")}
            </label>
            <Textarea
              name="description"
              value={fields.description}
              onChange={handleChange}
              rows={2}
              placeholder={t("admin.categories.form.descriptionPlaceholder")}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.categories.form.fallbackIcon")}
          </label>
          <Select name="icon" value={fields.icon} onChange={handleChange}>
            {ICON_CHOICES.map((i) => (
              <option key={i} value={i}>
                {i}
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
        <div className="flex items-end">
          <label className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3 text-sm text-[var(--color-text-primary)]">
            <input type="checkbox" name="active" checked={fields.active} onChange={handleChange} className="accent-[var(--color-brand-500)]" />
            {t("admin.categories.form.visible")}
          </label>
        </div>
      </div>

      {/* Category names are the most-read dynamic text in the storefront — the
          home rail, the drawer grid, every seller's dropdown. They're
          auto-translated on save; these three fields are the escape hatch for
          when the glossary gets one wrong, which for a two-dozen-row taxonomy
          is worth the two minutes it costs to fix by hand. */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-3">
        <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
          {t("admin.categories.form.translations")}
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">{t("admin.categories.form.translationsHint")}</p>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {TRANSLATION_LANGS.map((target) => (
            <div key={target.code}>
              <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]" lang={target.code}>
                {target.nativeLabel}{" "}
                <span className="font-normal text-[var(--color-text-muted)]">({t("common.optional")})</span>
              </label>
              <Input
                name={`i18n_${target.code}_name`}
                value={fields[`i18n_${target.code}_name`]}
                onChange={handleChange}
                lang={target.code}
                placeholder={initial?.i18n?.[target.code]?.name || t("admin.categories.form.translationAuto")}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" loading={submitting}>
          {initial ? t("admin.common.saveChanges") : t("admin.categories.form.create")}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </motion.form>
  )
}

export function AdminCategories() {
  const { categories, loading, error, create, update, remove, addStarterSet } = useAdminCategories()
  const { toast, confirm } = useToast()
  const { t } = useT()
  const { tc } = useContentTranslation()
  const [editing, setEditing] = useState(null) // category object, or "new"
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

  const handleStarterSet = async () => {
    setSubmitting(true)
    try {
      const { created } = await addStarterSet()
      setEditing(null)
      // The endpoint is idempotent — it skips names that already exist, so a
      // count of zero is a real outcome to report, not a failure.
      if (created > 0) toast.success(t("admin.categories.toast.starterAdded", { count: created }))
      else toast.info(t("admin.categories.toast.starterNothing"), t("admin.categories.toast.starterNothingBody"))
    } catch (err) {
      toast.error(t("admin.categories.toast.starterFailed"), err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (category) => {
    const ok = await confirm({
      title: t("admin.categories.confirmDelete.title", { name: tc(category, "name") }),
      description: t("admin.categories.confirmDelete.body"),
      confirmLabel: t("common.delete"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await remove(category._id)
      toast.success(t("admin.categories.toast.deleted", { name: tc(category, "name") }))
    } catch (err) {
      // The server refuses to delete a category products still reference and
      // spells out how many and what to do instead — that message IS the
      // guidance, so pass it through verbatim rather than a generic failure.
      toast.error(t("admin.categories.toast.deleteFailed"), err.message)
    }
  }

  const toggleActive = async (category) => {
    const next = !category.active
    try {
      // `name` goes back as the stored English source, never the localised
      // display string — this is a write, and the server slugifies it.
      await update(category._id, { name: category.name, active: String(next) })
      toast.success(
        next
          ? t("admin.categories.toast.shown", { name: tc(category, "name") })
          : t("admin.categories.toast.hidden", { name: tc(category, "name") }),
        next ? undefined : t("admin.categories.toast.hiddenBody")
      )
    } catch (err) {
      toast.error(t("admin.categories.toast.visibilityFailed"), err.message)
    }
  }

  return (
    <AppShell title={t("admin.categories.title")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">{t("admin.categories.subtitle")}</p>
          {categories.length > 0 && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t("admin.categories.count", { count: categories.length })} ·{" "}
              {t("admin.categories.visibleCount", { count: categories.filter((c) => c.active).length })}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {categories.length === 0 && (
            <Button variant="outline" onClick={handleStarterSet} loading={submitting}>
              <Sparkles size={15} /> {t("admin.categories.starterSet")}
            </Button>
          )}
          <Button onClick={() => setEditing("new")}>
            <Plus size={15} /> {t("admin.categories.new")}
          </Button>
        </div>
      </div>

      {/* Load failures stay on the page — unlike an action's outcome, this one
          is a persistent state ("the list you're looking at is wrong"), not a
          transient acknowledgement. Action outcomes go through toasts. */}
      {error && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      {editing === "new" && (
        <div className="mt-4">
          <CategoryForm
            onSubmit={(fields, file) =>
              run(() => create(fields, file), {
                // `fields.name` is what the admin just typed, so it's shown
                // back verbatim rather than through the content translator.
                success: t("admin.categories.toast.created", { name: fields.name }),
                description: fields.active ? undefined : t("admin.categories.toast.createdHidden"),
                failure: t("admin.categories.toast.createFailed"),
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
        ) : categories.length === 0 ? (
          <EmptyState
            icon={Shapes}
            title={t("admin.categories.empty.title")}
            description={t("admin.categories.empty.body")}
            action={
              <div className="flex gap-2">
                <Button onClick={handleStarterSet} loading={submitting}>
                  <Sparkles size={15} /> {t("admin.categories.starterSet")}
                </Button>
                <Button variant="outline" onClick={() => setEditing("new")}>
                  <Plus size={15} /> {t("admin.common.createOne")}
                </Button>
              </div>
            }
          />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.03)} className="space-y-2.5">
            {categories.map((c) =>
              editing?._id === c._id ? (
                <CategoryForm
                  key={c._id}
                  initial={c}
                  onSubmit={(fields, file) =>
                    run(() => update(c._id, fields, file), {
                      success: t("admin.categories.toast.saved", { name: fields.name }),
                      failure: t("admin.categories.toast.saveFailed"),
                    })
                  }
                  onCancel={() => setEditing(null)}
                  submitting={submitting}
                />
              ) : (
                <motion.div key={c._id} variants={fadeUp} className="card flex items-center gap-3 p-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--overlay-5)]">
                    <Img
                      src={categoryImageUrl(c)}
                      alt=""
                      imgClassName="object-cover"
                      fallback={<CategoryIcon name={c.icon} className="text-[var(--color-text-muted)]" />}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium text-[var(--color-text-primary)]">{tc(c, "name")}</p>
                      {!c.active && <Badge tone="neutral">{t("admin.common.hidden")}</Badge>}
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {t("admin.categories.meta", { slug: c.slug, count: c.productCount })}
                      {c.description ? ` · ${tc(c, "description")}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleActive(c)}
                      title={c.active ? t("admin.categories.actions.hide") : t("admin.categories.actions.show")}
                    >
                      {c.active ? <Eye size={14} /> : <EyeOff size={14} />}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(c)} title={t("common.edit")}>
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(c)}
                      className="text-[var(--color-danger)]"
                      title={c.productCount ? t("admin.categories.actions.inUse", { count: c.productCount }) : t("common.delete")}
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
