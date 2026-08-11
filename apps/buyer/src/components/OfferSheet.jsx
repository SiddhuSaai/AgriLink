import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, CheckCircle2, HandCoins, Leaf, MapPin, Minus, Plus, Sparkles, TrendingDown } from "lucide-react"
import { Button, Badge, Input } from "@shared/components/ui/Primitives.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useAddresses } from "@shared/hooks/useAddresses.js"
import { peek } from "@shared/lib/queryCache.js"
import { qk } from "@shared/lib/queryKeys.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useContentTranslation, useT } from "@shared/i18n/index.js"
import { formatCurrency, formatPhone } from "@shared/lib/format.js"
import { BottomSheet } from "./BottomSheet.jsx"
import { AddressForm, EMPTY_ADDRESS } from "./AddressForm.jsx"

// Discount presets. A buyer opening a negotiation almost never wants to type
// an exact rupee figure first — they want "a bit less than that". The chips
// make the common case one tap and still write a real number into the field,
// so the input stays the single source of truth.
const QUICK_DISCOUNTS = [5, 10, 15]

// Deliberately identical to Checkout.jsx's formatDeliveryAddress. Both write
// the same free-text snapshot field (Order.deliveryAddress / Offer.
// deliveryAddress) and a farmer sees offers and orders side by side in the
// same list, so the two must not render an address two different ways. Kept
// as a copy rather than an import because Checkout defines it privately; if a
// third caller appears, hoist it to lib/format.js.
function formatAddress(a) {
  const base = [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")
  return a.phone ? `${base} (Contact: ${formatPhone(a.phone)})` : base
}

// The Fair Price Negotiator, as a proper slide-up sheet.
//
// It used to be an inline <form> that expanded underneath a text link, pushing
// the Crop Passport and reviews down the page as it opened, with the resulting
// AI reasoning landing in a separate card somewhere else entirely. As a sheet
// the whole negotiation — what you're bidding on, what you're offering, what
// the server thought of it — is one focused surface that dismisses cleanly.
//
// The success state stays INSIDE the sheet on purpose. The reasoning string is
// the payoff of the whole feature (a real $avg aggregation over comparable
// listings, composed server-side), so it should be the thing the buyer is
// looking at when it arrives, not something they have to go find.
export function OfferSheet({ open, onClose, product, variant, unitLabel, user, onSubmit, submitting, sentOffer, lang }) {
  const { t } = useT()
  const { tc, tcVariant } = useContentTranslation()
  // enabled is gated on `open`: the sheet is mounted (closed) on every product
  // page, and an address-book fetch for a sheet nobody opened is exactly the
  // kind of request the caching work removed everywhere else.
  const { addresses, createAddress } = useAddresses(open && !!user)
  const { toast } = useToast()

  const listed = variant?.price ?? product?.price ?? 0
  const maxQty = variant?.quantity ?? 1

  const [price, setPrice] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [addressId, setAddressId] = useState(null)
  // "offer" | "address" — rendered exclusively, never both. AddressForm brings
  // its own <form>, and a form inside a form is invalid HTML that browsers
  // silently unnest, which would submit the offer when the buyer meant to save
  // an address.
  const [step, setStep] = useState("offer")
  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS)
  const [savingAddress, setSavingAddress] = useState(false)

  // Reset every time the sheet opens, so a dismissed half-finished offer never
  // reappears pre-filled with stale numbers from a different pack size.
  useEffect(() => {
    if (!open) return
    setPrice("")
    setQuantity(1)
    setStep("offer")
    setNewAddress(EMPTY_ADDRESS)
  }, [open, variant?._id])

  // Default to the saved default address once the book loads. Only while
  // nothing is selected — a background refetch must never swap the buyer's
  // choice out from under them mid-offer (same rule Checkout follows).
  useEffect(() => {
    if (!open || !addresses.length) return
    setAddressId((current) => current ?? String((addresses.find((a) => a.isDefault) || addresses[0])._id))
  }, [open, addresses])

  const handleSaveAddress = async (e) => {
    e.preventDefault()
    setSavingAddress(true)
    try {
      await createAddress(newAddress)
      toast.success(t("address.added"))
      setNewAddress(EMPTY_ADDRESS)
      // createAddress writes the server's response into the shared cache before
      // resolving (useAddresses.js), so the new address is already the last
      // entry there. Selecting it explicitly rather than clearing the
      // selection: falling back to the default-picking effect would quietly
      // choose the buyer's DEFAULT address instead of the one they just typed
      // for this delivery.
      const updated = peek(qk.addressList()) || []
      const created = updated[updated.length - 1]
      if (created) setAddressId(String(created._id))
      setStep("offer")
    } catch (err) {
      toast.error(t("address.addFailed"), err.message)
    } finally {
      setSavingAddress(false)
    }
  }

  const numericPrice = Number(price)
  const validPrice = Number.isFinite(numericPrice) && numericPrice > 0
  const discountPct = validPrice && listed > 0 ? Math.round(((listed - numericPrice) / listed) * 100) : 0

  const selectedAddress = useMemo(
    () => addresses.find((a) => String(a._id) === String(addressId)) || null,
    [addresses, addressId]
  )
  const deliveryAddress = selectedAddress ? formatAddress(selectedAddress) : ""

  const total = validPrice ? numericPrice * quantity : 0

  const applyDiscount = (pct) => setPrice(String(Math.max(1, Math.round(listed * (1 - pct / 100)))))

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit({ offeredPrice: numericPrice, quantity, deliveryAddress })
  }

  const addingAddress = step === "address"

  return (
    <BottomSheet open={open} onClose={onClose} title={sentOffer ? t("product.offer.sheetSentTitle") : t("product.offer.sheetTitle")}>
      {/* What's being negotiated. Kept at the top in both states so the
          reasoning below is never read against the wrong pack size. */}
      <div className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-2.5">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--overlay-5)]">
          <Img
            src={productImageUrl(product)}
            alt=""
            imgClassName="object-cover"
            fallback={<Leaf size={16} className="text-[var(--color-text-muted)]" />}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{tc(product, "title")}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t("product.offer.listedAt", {
              pack: variant ? tcVariant(variant) : unitLabel,
              price: formatCurrency(listed, lang),
            })}
          </p>
        </div>
      </div>

      {addingAddress && !sentOffer ? (
        // ------------------------------------------------------- adding address
        // A distinct step rather than a second sheet stacked on this one:
        // AddressForm owns a <form>, and the offer body owns another.
        <div className="mt-4">
          {addresses.length > 0 && (
            <button
              type="button"
              onClick={() => setStep("offer")}
              className="mb-3 inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            >
              <ArrowLeft size={15} /> {t("common.back")}
            </button>
          )}
          <AddressForm
            value={newAddress}
            onChange={setNewAddress}
            onSubmit={handleSaveAddress}
            saving={savingAddress}
            submitLabel={t("address.add")}
          />
        </div>
      ) : sentOffer ? (
        // ---------------------------------------------------------------- sent
        <div className="mt-4 space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-[var(--color-success-soft)] px-3 py-2.5 text-[var(--color-success)]">
            <CheckCircle2 size={16} className="shrink-0" />
            <p className="text-sm font-medium">{t("product.offer.sentBody")}</p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] p-3.5">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
                <Sparkles size={14} />
              </span>
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">{t("product.offer.negotiatorTitle")}</p>
            </div>
            {/* Composed server-side by lib/fairPrice.js from a live $avg over
                comparable listings, and already in the caller's language —
                rendered verbatim, never re-translated here. */}
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">{sentOffer.reasoning}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
            <span>
              {t("product.offer.yourOfferSummary", {
                price: formatCurrency(sentOffer.offeredPrice, lang),
                unit: sentOffer.unit || unitLabel,
              })}
            </span>
            <Badge tone="warning">{t("product.offer.awaitingResponse")}</Badge>
          </div>

          <Button variant="outline" className="w-full" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      ) : (
        // ------------------------------------------------------------ composing
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">
              {t("product.offer.yourOfferLabel", { unit: unitLabel })}
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_DISCOUNTS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyDiscount(pct)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-brand-500)] hover:text-[var(--color-brand-text)]"
                >
                  <TrendingDown size={12} />
                  {t("product.offer.quickDiscount", { percent: pct })}
                </button>
              ))}
            </div>
            <Input
              type="number"
              min="1"
              step="0.01"
              required
              autoFocus
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={String(listed)}
            />
            {/* Live read-out of what the number actually means relative to the
                listing. A bare rupee figure gives a buyer no sense of whether
                they are being reasonable, which is the whole question here. */}
            {validPrice && (
              <p
                className={`mt-1.5 text-xs font-medium ${
                  discountPct > 0 ? "text-[var(--color-success)]" : "text-[var(--color-text-muted)]"
                }`}
              >
                {discountPct > 0
                  ? t("product.offer.belowListed", { percent: discountPct })
                  : discountPct === 0
                    ? t("product.offer.sameAsListed")
                    : t("product.offer.aboveListed", { percent: Math.abs(discountPct) })}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">
              {t("product.offer.quantityLabel")}
            </label>
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded-xl border border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="grid h-11 w-11 place-items-center text-[var(--color-text-secondary)]"
                  aria-label={t("product.detail.decreaseQuantity")}
                >
                  <Minus size={15} />
                </button>
                <span className="w-9 text-center text-sm font-medium tabular-nums text-[var(--color-text-primary)]">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="grid h-11 w-11 place-items-center text-[var(--color-text-secondary)]"
                  aria-label={t("product.detail.increaseQuantity")}
                >
                  <Plus size={15} />
                </button>
              </div>
              {validPrice && (
                <p className="text-sm text-[var(--color-text-muted)]">
                  {t("product.offer.totalIfAccepted", { total: formatCurrency(total, lang) })}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">
              {t("product.offer.addressLabel")}
            </label>
            {/* An accepted offer becomes an order immediately — it skips
                checkout — so the address has to be collected here. Reusing the
                saved address book means the common case is one tap, not
                retyping what Profile already knows. */}
            {addresses.length > 0 && (
              <div className="mb-2 space-y-1.5">
                {addresses.map((a) => {
                  const active = String(a._id) === String(addressId)
                  return (
                    <button
                      key={a._id}
                      type="button"
                      onClick={() => setAddressId(String(a._id))}
                      className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                        active
                          ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10"
                          : "border-[var(--color-border)] hover:border-[var(--color-border-hover)]"
                      }`}
                    >
                      <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-[var(--color-text-primary)]">{a.label}</span>
                        <span className="block truncate text-[11px] text-[var(--color-text-muted)]">{formatAddress(a)}</span>
                      </span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={() => setStep("address")}
                  className="w-full rounded-xl border border-dashed border-[var(--color-border)] px-3 py-2 text-left text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-hover)]"
                >
                  {t("product.offer.useAnotherAddress")}
                </button>
              </div>
            )}
            {/* No saved addresses yet — send them straight into the same form
                Checkout and Profile use, rather than a free-text box whose
                output the farmer would then have to parse by eye. */}
            {addresses.length === 0 && (
              <Button type="button" variant="outline" className="w-full" onClick={() => setStep("address")}>
                <MapPin size={15} /> {t("product.offer.addAddress")}
              </Button>
            )}
          </div>

          <Button type="submit" loading={submitting} disabled={!validPrice || !deliveryAddress.trim()} className="w-full">
            <HandCoins size={15} /> {t("product.offer.submit")}
          </Button>
          <p className="text-center text-[11px] leading-snug text-[var(--color-text-muted)]">
            {t("product.offer.disclaimer")}
          </p>
        </form>
      )}
    </BottomSheet>
  )
}
