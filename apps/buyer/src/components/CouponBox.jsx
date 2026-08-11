import { useState } from "react"
import { Tag, X, AlertTriangle } from "lucide-react"
import { Button, Input } from "@shared/components/ui/Primitives.jsx"
import { formatCurrency } from "@shared/lib/format.js"

// Shared by Cart and Checkout — a coupon typed on either page has to be
// visible and editable on the other, since they read/write the same cart
// document. Three states, not two: no code applied (an input), a code
// applied and honoured (a success chip with the saving), and a code that's
// STORED but has stopped qualifying (e.g. an item was removed and the order
// fell under the coupon's minimum) — that third state is deliberately not
// silently dropped server-side (see cart.controller.js) so it has to be
// rendered here rather than treated as "no coupon".
export function CouponBox({ coupon, applying, onApply, onRemove, lang, t }) {
  const [code, setCode] = useState("")

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!code.trim()) return
    onApply(code.trim())
  }

  if (coupon && !coupon.invalid) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success-soft)] px-3.5 py-2.5">
        <Tag size={15} className="shrink-0 text-[var(--color-success)]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
            {t("cart.coupon.applied", { code: coupon.code })}
          </p>
          <p className="text-xs text-[var(--color-success)]">{t("cart.coupon.savedAmount", { amount: formatCurrency(coupon.discount, lang) })}</p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("cart.coupon.removeAria")}
          className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--overlay-8)] hover:text-[var(--color-danger)]"
        >
          <X size={15} />
        </button>
      </div>
    )
  }

  if (coupon?.invalid) {
    const message =
      coupon.reason === "belowMinimum"
        ? t("cart.coupon.invalidBelowMinimum", {
            code: coupon.code,
            shortfall: formatCurrency(coupon.shortfall, lang),
            minOrderValue: formatCurrency(coupon.minOrderValue, lang),
          })
        : t("cart.coupon.invalidGeneric", { code: coupon.code })
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-warning-border,var(--color-warning))]/30 bg-[var(--color-warning-soft)] px-3.5 py-2.5">
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--color-warning)]" />
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">{message}</p>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("cart.coupon.removeAria")}
          className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--overlay-8)] hover:text-[var(--color-danger)]"
        >
          <X size={15} />
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <div className="relative flex-1">
        <Tag size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={t("cart.coupon.placeholder")}
          className="pl-9 uppercase placeholder:normal-case"
          maxLength={20}
        />
      </div>
      <Button type="submit" variant="outline" loading={applying} disabled={!code.trim()}>
        {t("common.apply")}
      </Button>
    </form>
  )
}
