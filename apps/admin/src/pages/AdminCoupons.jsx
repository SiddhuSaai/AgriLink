import { useState } from "react"
import { motion } from "framer-motion"
import { Ticket, Plus, Trash2, Pencil, Loader2, Eye, EyeOff, AlertCircle, Percent, IndianRupee } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { Button, Input, Textarea, Select, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { useCoupons } from "@shared/hooks/useCoupons.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT } from "@shared/i18n/index.js"
import { formatCurrency, formatDate } from "@shared/lib/format.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

// Local YYYY-MM-DD for the <input type="date"> value — expiresAt arrives as an
// ISO datetime from the API, but a date input only accepts the plain date part.
function toDateInputValue(value) {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  return d.toISOString().slice(0, 10)
}

function CouponForm({ initial, onSubmit, onCancel, submitting }) {
  const { t } = useT()
  const [fields, setFields] = useState(() => ({
    code: initial?.code || "",
    description: initial?.description || "",
    type: initial?.type || "percent",
    value: initial?.value ?? "",
    minOrderValue: initial?.minOrderValue || "",
    maxDiscount: initial?.maxDiscount ?? "",
    usageLimit: initial?.usageLimit ?? "",
    expiresAt: toDateInputValue(initial?.expiresAt),
    active: initial?.active ?? true,
  }))

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFields((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    // On an edit, an empty optional field could mean either "leave it alone"
    // or "clear it" — the server can't tell those apart from an absent vs.
    // empty-string body value alone, so a blanked field sends an explicit
    // clearX flag instead of just omitting the key.
    const payload = { ...fields }
    if (initial) {
      if (fields.maxDiscount === "") payload.clearMaxDiscount = "true"
      if (fields.usageLimit === "") payload.clearUsageLimit = "true"
      if (fields.expiresAt === "") payload.clearExpiresAt = "true"
    }
    onSubmit(payload)
  }

  return (
    <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} onSubmit={handleSubmit} className="card space-y-3 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.coupons.form.code")}
          </label>
          <Input
            name="code"
            value={fields.code}
            onChange={handleChange}
            placeholder={t("admin.coupons.form.codePlaceholder")}
            className="uppercase placeholder:normal-case"
            maxLength={20}
            required
          />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{t("admin.coupons.form.codeHint")}</p>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.coupons.form.type")}
          </label>
          <Select name="type" value={fields.type} onChange={handleChange}>
            <option value="percent">{t("admin.coupons.typePercent")}</option>
            <option value="flat">{t("admin.coupons.typeFlat")}</option>
          </Select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
          {t("admin.coupons.form.description")}
        </label>
        <Textarea
          name="description"
          value={fields.description}
          onChange={handleChange}
          rows={2}
          placeholder={t("admin.coupons.form.descriptionPlaceholder")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.coupons.form.value")}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]">
              {fields.type === "percent" ? <Percent size={14} /> : <IndianRupee size={14} />}
            </span>
            <Input
              name="value"
              type="number"
              min="1"
              max={fields.type === "percent" ? 90 : undefined}
              step={fields.type === "percent" ? 1 : 1}
              value={fields.value}
              onChange={handleChange}
              className="pl-9"
              required
            />
          </div>
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
            {fields.type === "percent" ? t("admin.coupons.form.valuePercentHint") : t("admin.coupons.form.valueFlatHint")}
          </p>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.coupons.form.minOrderValue")}
          </label>
          <Input name="minOrderValue" type="number" min="0" value={fields.minOrderValue} onChange={handleChange} placeholder="0" />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{t("admin.coupons.form.minOrderHint")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.type === "percent" && (
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
              {t("admin.coupons.form.maxDiscount")}
            </label>
            <Input name="maxDiscount" type="number" min="1" value={fields.maxDiscount} onChange={handleChange} placeholder={t("common.optional")} />
            <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{t("admin.coupons.form.maxDiscountHint")}</p>
          </div>
        )}
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.coupons.form.usageLimit")}
          </label>
          <Input name="usageLimit" type="number" min="1" step="1" value={fields.usageLimit} onChange={handleChange} placeholder={t("common.optional")} />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{t("admin.coupons.form.usageLimitHint")}</p>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[var(--color-text-secondary)]">
            {t("admin.coupons.form.expiresAt")}
          </label>
          <Input name="expiresAt" type="date" value={fields.expiresAt} onChange={handleChange} min={toDateInputValue(new Date())} />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{t("admin.coupons.form.expiresAtHint")}</p>
        </div>
      </div>

      <label className="flex h-11 w-fit cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3 text-sm text-[var(--color-text-primary)]">
        <input type="checkbox" name="active" checked={fields.active} onChange={handleChange} className="accent-[var(--color-brand-500)]" />
        {t("admin.coupons.form.active")}
      </label>

      <div className="flex gap-2">
        <Button type="submit" loading={submitting}>
          {initial ? t("admin.common.saveChanges") : t("admin.coupons.form.create")}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </motion.form>
  )
}

export function AdminCoupons() {
  const { coupons, loading, error, create, update, remove } = useCoupons()
  const { toast, confirm } = useToast()
  const { t, lang } = useT()

  const [editing, setEditing] = useState(null) // coupon object, or "new"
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

  const handleDelete = async (coupon) => {
    const ok = await confirm({
      title: t("admin.coupons.confirmDelete.title"),
      description: t("admin.coupons.confirmDelete.body"),
      confirmLabel: t("common.delete"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await remove(coupon._id)
      toast.success(t("admin.coupons.toast.deleted"))
    } catch (err) {
      toast.error(t("admin.coupons.toast.deleteFailed"), err.message)
    }
  }

  const toggleActive = async (coupon) => {
    const next = !coupon.active
    try {
      await update(coupon._id, { active: String(next) })
      toast.success(
        next ? t("admin.coupons.toast.activated") : t("admin.coupons.toast.deactivated"),
        t("admin.coupons.toast.visibilityBody")
      )
    } catch (err) {
      toast.error(t("admin.coupons.toast.visibilityFailed"), err.message)
    }
  }

  const valueLabel = (c) => (c.type === "percent" ? `${c.value}%` : formatCurrency(c.value, lang))

  return (
    <AppShell title={t("admin.coupons.title")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="max-w-2xl text-sm text-[var(--color-text-secondary)]">{t("admin.coupons.subtitle")}</p>
          {coupons.length > 0 && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t("admin.coupons.count", { count: coupons.length })} ·{" "}
              {t("admin.coupons.activeCount", { count: coupons.filter((c) => c.active).length })}
            </p>
          )}
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus size={15} /> {t("admin.coupons.new")}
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
          <CouponForm
            onSubmit={(fields) =>
              run(() => create(fields), {
                success: t("admin.coupons.toast.created"),
                description: fields.active !== false ? t("admin.coupons.toast.createdActive") : t("admin.coupons.toast.createdHidden"),
                failure: t("admin.coupons.toast.createFailed"),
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
        ) : coupons.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title={t("admin.coupons.empty.title")}
            description={t("admin.coupons.empty.body")}
            action={
              <Button onClick={() => setEditing("new")}>
                <Plus size={15} /> {t("admin.common.createOne")}
              </Button>
            }
          />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.03)} className="space-y-2.5">
            {coupons.map((c) => {
              const expired = c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()
              const exhausted = c.usageLimit != null && c.timesUsed >= c.usageLimit

              return editing?._id === c._id ? (
                <CouponForm
                  key={c._id}
                  initial={c}
                  onSubmit={(fields) =>
                    run(() => update(c._id, fields), {
                      success: t("admin.coupons.toast.saved"),
                      failure: t("admin.coupons.toast.saveFailed"),
                    })
                  }
                  onCancel={() => setEditing(null)}
                  submitting={submitting}
                />
              ) : (
                <motion.div key={c._id} variants={fadeUp} className="card flex flex-wrap items-center gap-3 p-3.5">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--overlay-5)] text-[var(--color-brand-text)]">
                    {c.type === "percent" ? <Percent size={18} /> : <IndianRupee size={18} />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-mono text-sm font-semibold tracking-wide text-[var(--color-text-primary)]">{c.code}</p>
                      <Badge tone="success">{valueLabel(c)}</Badge>
                      {!c.active && <Badge tone="neutral">{t("admin.common.hidden")}</Badge>}
                      {expired && <Badge tone="danger">{t("admin.coupons.expiredBadge")}</Badge>}
                      {exhausted && <Badge tone="warning">{t("admin.coupons.exhaustedBadge")}</Badge>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">
                      {c.description && <>{c.description} · </>}
                      {c.minOrderValue > 0 && <>{t("admin.coupons.minOrderMeta", { amount: formatCurrency(c.minOrderValue, lang) })} · </>}
                      {c.usageLimit != null
                        ? t("admin.coupons.usageMeta", { used: c.timesUsed, limit: c.usageLimit, count: c.usageLimit })
                        : t("admin.coupons.usageMetaUnlimited", { used: c.timesUsed })}
                      {c.expiresAt && <> · {t("admin.coupons.expiresMeta", { date: formatDate(c.expiresAt, lang) })}</>}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleActive(c)}
                      title={c.active ? t("admin.coupons.actions.hide") : t("admin.coupons.actions.show")}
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
                      title={t("common.delete")}
                    >
                      <Trash2 size={14} />
                    </Button>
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
