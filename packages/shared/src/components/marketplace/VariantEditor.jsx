import { Plus, Trash2, Tag, AlertCircle } from "lucide-react"
import { Input, Button } from "../ui/Primitives.jsx"
import { MAX_VARIANTS } from "../../lib/constants.js"
import { useT } from "@shared/i18n/index.js"

// Pack sizes — the actual units of sale. Each row carries its own price, stock
// and optional "was" price, because "Carrot 1 kg at ₹50" and "Carrot 2 kg at
// ₹90" are different things to buy with different inventory.
//
// The discount percentage is computed and shown live per row rather than being
// another field to fill in: a seller thinks in "what did it cost / what does it
// cost now", and a percentage they typed themselves could disagree with the two
// prices next to it.
const blankVariant = () => ({ label: "", price: "", mrp: "", quantity: "" })

function discountPct(price, mrp) {
  const p = Number(price)
  const m = Number(mrp)
  if (!Number.isFinite(p) || !Number.isFinite(m) || m <= p || p <= 0) return 0
  return Math.round(((m - p) / m) * 100)
}

export function VariantEditor({ variants, onChange, error }) {
  const { t } = useT()

  const update = (index, patch) => {
    onChange(variants.map((v, i) => (i === index ? { ...v, ...patch } : v)))
  }

  const add = () => {
    if (variants.length >= MAX_VARIANTS) return
    onChange([...variants, blankVariant()])
  }

  const removeAt = (index) => {
    // Never drop to zero — a listing with no pack size has no price and can't
    // be bought, and the server rejects it anyway.
    if (variants.length <= 1) return
    onChange(variants.filter((_, i) => i !== index))
  }

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
            <Tag size={14} className="text-[var(--color-brand-400)]" />
            {t("sellerForm.variants.title")}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{t("sellerForm.variants.subtitle")}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={variants.length >= MAX_VARIANTS}>
          <Plus size={14} /> {t("sellerForm.variants.add")}
        </Button>
      </header>

      {error && (
        <p className="flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
          <AlertCircle size={13} className="mt-px shrink-0" />
          {error}
        </p>
      )}

      <div className="space-y-2.5">
        {variants.map((variant, i) => {
          const pct = discountPct(variant.price, variant.mrp)
          const badMrp = variant.mrp !== "" && variant.mrp != null && Number(variant.mrp) <= Number(variant.price)

          return (
            <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                  {t("sellerForm.variants.packNumber", { number: i + 1 })}
                </span>
                <div className="flex items-center gap-2">
                  {pct > 0 && (
                    <span className="rounded-full bg-[var(--color-danger)] px-2 py-0.5 text-[10px] font-semibold text-white">
                      {t("sellerForm.percentOff", { percent: pct })}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAt(i)}
                    disabled={variants.length <= 1}
                    title={
                      variants.length <= 1
                        ? t("sellerForm.variants.removeDisabled")
                        : t("sellerForm.variants.removeThis")
                    }
                    className="rounded-lg p-1 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--overlay-8)] hover:text-[var(--color-danger)] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                    {t("sellerForm.variants.label")}
                  </label>
                  <Input
                    value={variant.label}
                    onChange={(e) => update(i, { label: e.target.value })}
                    placeholder={t("sellerForm.variants.labelPlaceholder")}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                    {t("sellerForm.variants.price")}
                  </label>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    value={variant.price}
                    onChange={(e) => update(i, { price: e.target.value })}
                    placeholder="50"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                    {t("sellerForm.variants.mrp")}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={variant.mrp ?? ""}
                    onChange={(e) => update(i, { mrp: e.target.value })}
                    placeholder={t("common.optional")}
                    className={badMrp ? "border-[var(--color-danger)]" : ""}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                    {t("sellerForm.variants.stock")}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={variant.quantity}
                    onChange={(e) => update(i, { quantity: e.target.value })}
                    placeholder="20"
                    required
                  />
                </div>
              </div>

              {badMrp && (
                <p className="mt-1.5 text-[11px] text-[var(--color-danger)]">{t("sellerForm.variants.mrpTooLow")}</p>
              )}
            </div>
          )
        })}
      </div>

      <p className="text-[11px] text-[var(--color-text-muted)]">
        {/* `used`, not `count` — `count` would route this through the plural
            resolver, and the plural here is governed by MAX_VARIANTS (always
            6), not by how many rows the seller has filled in. */}
        {t("sellerForm.variants.countHint", { used: variants.length, max: MAX_VARIANTS })}
      </p>
    </section>
  )
}

export { blankVariant }
