import { Button, Input, Select } from "@shared/components/ui/Primitives.jsx"
import { INDIAN_STATES } from "@shared/lib/constants.js"
import { useEnumLabel, useT } from "@shared/i18n/index.js"

// `value` is what's stored on the address subdocument and must stay English —
// the label is free text at the schema level, so a translated value would make
// every existing address unmatchable against this list.
export const ADDRESS_LABELS = [
  { value: "Home", labelKey: "address.labelHome" },
  { value: "Work", labelKey: "address.labelWork" },
  { value: "Other", labelKey: "address.labelOther" },
]

export const EMPTY_ADDRESS = { label: "Home", line1: "", line2: "", city: "", state: "", pincode: "", phone: "" }

// Shared by Profile (edit an existing address book) and Checkout (add one
// inline, mid-purchase) — same fields, same validation, one place to fix a
// bug instead of two forms drifting apart.
export function AddressForm({ value, onChange, onSubmit, saving, submitLabel }) {
  const { t } = useT()
  const enumLabel = useEnumLabel()
  const set = (patch) => onChange({ ...value, ...patch })

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.label")}</label>
        <Select value={value.label} onChange={(e) => set({ label: e.target.value })}>
          {ADDRESS_LABELS.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.labelKey)}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.line1")}</label>
        <Input value={value.line1} onChange={(e) => set({ line1: e.target.value })} placeholder={t("address.line1Placeholder")} required />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.line2")}</label>
        <Input value={value.line2} onChange={(e) => set({ line2: e.target.value })} placeholder={t("address.line2Placeholder")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.city")}</label>
          <Input value={value.city} onChange={(e) => set({ city: e.target.value })} required />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.pincode")}</label>
          <Input
            value={value.pincode}
            onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
            inputMode="numeric"
            maxLength={6}
            required
          />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.state")}</label>
        <Select value={value.state} onChange={(e) => set({ state: e.target.value })} required>
          <option value="" disabled>
            {t("address.selectState")}
          </option>
          {/* The stored value stays the English state name — only the visible
              label is localised. */}
          {INDIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {enumLabel("state", s)}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("address.contactPhone")}</label>
        <Input
          value={value.phone}
          onChange={(e) => set({ phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
          inputMode="numeric"
          placeholder={t("address.contactPhonePlaceholder")}
        />
      </div>
      <Button type="submit" loading={saving} className="w-full">
        {submitLabel}
      </Button>
    </form>
  )
}
