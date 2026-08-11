import { useMemo, useState } from "react"
import { Package, MapPin, Sprout, AlertCircle, Info } from "lucide-react"
import { Input, Textarea, Select, Button, Spinner } from "../ui/Primitives.jsx"
import { VariantEditor, blankVariant } from "./VariantEditor.jsx"
import { ImageManager } from "./ImageManager.jsx"
import { useCategories } from "../../hooks/useCategories.js"
import {
  IRRIGATION_METHODS,
  FERTILIZER_TYPES,
  PESTICIDE_STATUSES,
  CERTIFICATIONS,
  INDIAN_STATES,
} from "../../lib/constants.js"
import { useT, useContentTranslation, useEnumLabel } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"

// Local YYYY-MM-DD for a Date/date-string, for the <input type="date"> value —
// harvestDate arrives as an ISO datetime from the API, but a date input only
// accepts the plain date portion.
function toDateInputValue(value) {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  return d.toISOString().slice(0, 10)
}

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-4">
      <header className="mb-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
          <Icon size={14} className="text-[var(--color-brand-400)]" />
          {title}
        </h3>
        {description && <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{description}</p>}
      </header>
      {children}
    </section>
  )
}

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{hint}</p>}
    </div>
  )
}

// Existing variants arrive from the API as subdocuments; the form works in
// strings (inputs are always strings) and carries `_id` through so an edit
// preserves variant identity — cart lines and pending offers point at those ids.
function toFormVariants(variants) {
  if (!variants?.length) return [blankVariant()]
  return variants.map((v) => ({
    _id: v._id,
    label: v.label ?? "",
    price: v.price ?? "",
    mrp: v.mrp ?? "",
    quantity: v.quantity ?? "",
  }))
}

// `submitLabel` has no default in the signature any more — a default can't call
// a hook, so the "Save" fallback is resolved at render time instead.
export function ProductForm({ initialValues, onSubmit, onCancel, submitLabel, loading }) {
  const { t, lang } = useT()
  const { tc } = useContentTranslation()
  const enumLabel = useEnumLabel()
  const { categories, loading: categoriesLoading } = useCategories()

  const [fields, setFields] = useState({
    title: initialValues?.title || "",
    description: initialValues?.description || "",
    // `category` may arrive populated ({_id, name}) or as a raw id.
    category: initialValues?.category?._id || initialValues?.category || "",
    farmName: initialValues?.farmName || "",
    village: initialValues?.village || "",
    district: initialValues?.district || "",
    state: initialValues?.state || "",
    harvestDate: toDateInputValue(initialValues?.harvestDate) || toDateInputValue(new Date()),
    irrigationMethod: initialValues?.irrigationMethod || IRRIGATION_METHODS[0],
    fertilizerUsed: initialValues?.fertilizerUsed || FERTILIZER_TYPES[0],
    pesticideStatus: initialValues?.pesticideStatus || PESTICIDE_STATUSES[0],
    certification: initialValues?.certification || CERTIFICATIONS[0],
    shelfLifeDays: initialValues?.shelfLifeDays ?? "",
    storageAdvice: initialValues?.storageAdvice || "",
  })

  const [variants, setVariants] = useState(() => toFormVariants(initialValues?.variants))
  const [existingImages, setExistingImages] = useState(initialValues?.images || [])
  const [removedImages, setRemovedImages] = useState([])
  const [pendingFiles, setPendingFiles] = useState([])
  const [error, setError] = useState("")

  const handleChange = (e) => setFields((f) => ({ ...f, [e.target.name]: e.target.value }))

  // Live headline preview — the seller sees exactly what the storefront tile
  // will advertise ("from ₹50 / 1 kg") rather than having to guess which of
  // their pack sizes becomes the shown price.
  const preview = useMemo(() => {
    const priced = variants
      .filter((v) => String(v.label).trim() && Number(v.price) > 0)
      .map((v) => ({ label: String(v.label).trim(), price: Number(v.price), mrp: Number(v.mrp) || 0 }))
    if (!priced.length) return null
    const cheapest = priced.reduce((min, v) => (v.price < min.price ? v : min), priced[0])
    const stock = variants.reduce((sum, v) => sum + (Number(v.quantity) || 0), 0)
    const pct = cheapest.mrp > cheapest.price ? Math.round(((cheapest.mrp - cheapest.price) / cheapest.mrp) * 100) : 0
    return { ...cheapest, stock, pct, count: priced.length }
  }, [variants])

  const removeExistingImage = (id) => {
    setExistingImages((imgs) => imgs.filter((i) => String(i) !== String(id)))
    setRemovedImages((r) => [...r, String(id)])
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setError("")

    if (!fields.category) {
      setError(t("sellerForm.errors.categoryRequired"))
      return
    }

    // Mirrors the server's validation so the seller gets the message inline
    // instead of as a rejected request after a full upload round trip.
    //
    // Each message is one whole key with {number}/{label} placeholders rather
    // than a "Pack N" prefix glued onto a clause — word order differs enough
    // across ta/hi/te that a concatenated sentence reads as broken.
    for (const [i, v] of variants.entries()) {
      const where = { number: i + 1, label: v.label }
      if (!String(v.label).trim()) return setError(t("sellerForm.errors.variantLabelRequired", where))
      if (!(Number(v.price) > 0)) return setError(t("sellerForm.errors.variantPriceInvalid", where))
      if (!Number.isInteger(Number(v.quantity)) || Number(v.quantity) < 0) {
        return setError(t("sellerForm.errors.variantStockInvalid", where))
      }
      if (v.mrp !== "" && v.mrp != null && Number(v.mrp) <= Number(v.price)) {
        return setError(t("sellerForm.errors.variantMrpInvalid", where))
      }
    }
    const labels = variants.map((v) => String(v.label).trim().toLowerCase())
    if (new Set(labels).size !== labels.length) {
      return setError(t("sellerForm.errors.duplicateVariantLabels"))
    }

    // Variants travel as JSON: this is a multipart request (it carries the
    // image files) and form data has no way to express an array of objects.
    const payload = {
      ...fields,
      variants: JSON.stringify(
        variants.map((v) => ({
          ...(v._id ? { _id: v._id } : {}),
          label: String(v.label).trim(),
          price: Number(v.price),
          mrp: v.mrp === "" || v.mrp == null ? undefined : Number(v.mrp),
          quantity: Number(v.quantity),
        }))
      ),
      ...(removedImages.length ? { removeImages: removedImages.join(",") } : {}),
    }

    onSubmit(payload, pendingFiles)
  }

  if (categoriesLoading) {
    return (
      <div className="grid place-items-center py-12">
        <Spinner size={22} className="text-[var(--color-brand-500)]" />
      </div>
    )
  }

  // Categories are admin-managed, so a seller can genuinely hit an empty list
  // on a brand-new platform. Saying so plainly beats rendering an empty
  // dropdown that silently fails validation on submit.
  if (!categories.length) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--color-border)] p-4">
        <Info size={16} className="mt-0.5 shrink-0 text-[var(--color-warning)]" />
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">{t("sellerForm.noCategories.title")}</p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t("sellerForm.noCategories.body")}</p>
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="mt-3">
              {t("common.close")}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Section icon={Package} title={t("sellerForm.basics.title")} description={t("sellerForm.basics.description")}>
        <div className="space-y-3">
          {/* The seller types in English on purpose (see CLAUDE.md) — the note
              says so plainly rather than letting a Tamil-reading seller guess
              whether they're supposed to type their own language here. */}
          <Field label={t("sellerForm.fields.title")} hint={t("sellerForm.fields.translationNote")}>
            <Input
              name="title"
              value={fields.title}
              onChange={handleChange}
              placeholder={t("sellerForm.fields.titlePlaceholder")}
              required
            />
          </Field>
          <Field label={t("sellerForm.fields.description")} hint={t("sellerForm.fields.descriptionHint")}>
            <Textarea
              name="description"
              value={fields.description}
              onChange={handleChange}
              placeholder={t("sellerForm.fields.descriptionPlaceholder")}
              rows={3}
              required
            />
          </Field>
          <Field label={t("sellerForm.fields.category")}>
            <Select name="category" value={fields.category} onChange={handleChange} required>
              <option value="" disabled>
                {t("sellerForm.fields.categoryPlaceholder")}
              </option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {tc(c, "name")}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>

      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-4">
        <VariantEditor variants={variants} onChange={setVariants} />

        {preview && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--overlay-5)] px-3 py-2.5">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
              {t("sellerForm.preview.label")}
            </span>
            <span className="flex items-baseline gap-1.5">
              {preview.count > 1 && (
                <span className="text-xs text-[var(--color-text-muted)]">{t("sellerForm.preview.from")}</span>
              )}
              <span className="text-base font-bold text-[var(--color-text-primary)]">
                {formatCurrency(preview.price, lang)}
              </span>
              {/* The pack label is live form state — what the seller is typing
                  right now — so it renders raw, never through tcVariant(). */}
              <span className="text-[11px] text-[var(--color-text-muted)]">/{preview.label}</span>
              {preview.pct > 0 && (
                <>
                  <span className="text-[11px] text-[var(--color-text-muted)] line-through">
                    {formatCurrency(preview.mrp, lang)}
                  </span>
                  <span className="rounded-full bg-[var(--color-danger)] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                    {t("sellerForm.percentOff", { percent: preview.pct })}
                  </span>
                </>
              )}
            </span>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t("sellerForm.preview.summary", { count: preview.count, stock: preview.stock })}
            </span>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-4">
        <ImageManager
          existing={existingImages}
          pendingFiles={pendingFiles}
          onPendingChange={setPendingFiles}
          onRemoveExisting={removeExistingImage}
        />
      </div>

      <Section icon={MapPin} title={t("sellerForm.location.title")} description={t("sellerForm.location.description")}>
        <div className="space-y-3">
          <Field label={t("sellerForm.fields.farmName")} hint={t("sellerForm.fields.farmNameHint")}>
            <Input
              name="farmName"
              value={fields.farmName}
              onChange={handleChange}
              placeholder={t("sellerForm.fields.farmNamePlaceholder")}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label={t("sellerForm.fields.village")}>
              <Input
                name="village"
                value={fields.village}
                onChange={handleChange}
                placeholder={t("sellerForm.fields.villagePlaceholder")}
                required
              />
            </Field>
            <Field label={t("sellerForm.fields.district")}>
              <Input
                name="district"
                value={fields.district}
                onChange={handleChange}
                placeholder={t("sellerForm.fields.districtPlaceholder")}
                required
              />
            </Field>
            <Field label={t("sellerForm.fields.state")}>
              {/* Every <option value> below stays the raw English enum — it's
                  what the server validates and what's stored. Only the visible
                  text goes through enumLabel(). */}
              <Select name="state" value={fields.state} onChange={handleChange} required>
                <option value="" disabled>
                  {t("sellerForm.fields.statePlaceholder")}
                </option>
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {enumLabel("state", s)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </Section>

      <Section icon={Sprout} title={t("sellerForm.growing.title")} description={t("sellerForm.growing.description")}>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t("sellerForm.fields.harvestDate")} hint={t("sellerForm.fields.harvestDateHint")}>
              <Input
                name="harvestDate"
                type="date"
                value={fields.harvestDate}
                onChange={handleChange}
                max={toDateInputValue(new Date())}
                required
              />
            </Field>
            <Field label={t("sellerForm.fields.irrigationMethod")}>
              <Select name="irrigationMethod" value={fields.irrigationMethod} onChange={handleChange}>
                {IRRIGATION_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {enumLabel("irrigation", m)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t("sellerForm.fields.fertilizerUsed")}>
              <Select name="fertilizerUsed" value={fields.fertilizerUsed} onChange={handleChange}>
                {FERTILIZER_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {enumLabel("fertilizer", f)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("sellerForm.fields.pesticideStatus")}>
              <Select name="pesticideStatus" value={fields.pesticideStatus} onChange={handleChange}>
                {PESTICIDE_STATUSES.map((p) => (
                  <option key={p} value={p}>
                    {enumLabel("pesticide", p)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t("sellerForm.fields.certification")}>
              <Select name="certification" value={fields.certification} onChange={handleChange}>
                {CERTIFICATIONS.map((c) => (
                  <option key={c} value={c}>
                    {enumLabel("certification", c)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("sellerForm.fields.shelfLifeDays")} hint={t("sellerForm.fields.shelfLifeDaysHint")}>
              <Input
                name="shelfLifeDays"
                type="number"
                min="0"
                step="1"
                value={fields.shelfLifeDays}
                onChange={handleChange}
                placeholder="7"
              />
            </Field>
          </div>
          <Field label={t("sellerForm.fields.storageAdvice")} hint={t("sellerForm.fields.storageAdviceHint")}>
            <Input
              name="storageAdvice"
              value={fields.storageAdvice}
              onChange={handleChange}
              placeholder={t("sellerForm.fields.storageAdvicePlaceholder")}
            />
          </Field>
        </div>
      </Section>

      {error && (
        <p className="flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <div className="sticky bottom-0 -mx-1 flex gap-2 border-t border-[var(--color-border)] bg-[color-mix(in_oklch,var(--color-bg-primary)_95%,transparent)] px-1 py-3 backdrop-blur">
        <Button type="submit" loading={loading} className="flex-1">
          {submitLabel || t("common.save")}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
        )}
      </div>
    </form>
  )
}
