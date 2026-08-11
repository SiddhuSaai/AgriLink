import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowLeft, Loader2, MapPin, Plus, Banknote, CreditCard, Truck, ShoppingBasket, Check, AlertTriangle, Sparkles,
} from "lucide-react"
import { Button, EmptyState, Badge } from "@shared/components/ui/Primitives.jsx"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { peek } from "@shared/lib/queryCache.js"
import { qk } from "@shared/lib/queryKeys.js"
import { useCart } from "@shared/hooks/useCart.js"
import { useOrders } from "@shared/hooks/useOrders.js"
import { useAddresses } from "@shared/hooks/useAddresses.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useContentTranslation, useEnumLabel } from "@shared/i18n/index.js"
import { formatCurrency, formatPhone } from "@shared/lib/format.js"
import { StoreShell } from "../components/StoreShell.jsx"
import { BottomSheet } from "../components/BottomSheet.jsx"
import { AddressForm, ADDRESS_LABELS, EMPTY_ADDRESS } from "../components/AddressForm.jsx"
import { CouponBox } from "../components/CouponBox.jsx"

// Composed once, at submit time, from whichever saved address the buyer has
// selected. Deliberately English-at-rest, same as the state value it's built
// from — this is a free-text snapshot field on Order (see server/src/models/
// Order.js), not a translated document field, so there's nothing to localise.
function formatDeliveryAddress(a) {
  const parts = [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean)
  const base = parts.join(", ")
  return a.phone ? `${base} (Contact: ${formatPhone(a.phone)})` : base
}

export function Checkout() {
  // `summary` is the server-computed money breakdown attached to the cart
  // (subtotal, item-level MRP savings, coupon validity/discount, issues,
  // total) — see useCart.js. It's the same object Cart.jsx renders from, so
  // reading it here (instead of re-summing `cart.items` locally, which is
  // what this page used to do) is what keeps a coupon applied on the Cart
  // page reflected in the Checkout summary instead of silently ignored.
  const { cart, summary, loading: cartLoading, applyCoupon, removeCoupon } = useCart()
  // enabled=false: this page only ever CALLS checkout(), it never reads the
  // order list — see the original note this replaced.
  const { checkout } = useOrders(false)
  const { addresses, loading: addressesLoading, createAddress } = useAddresses()
  const { toast } = useToast()
  const { t, lang } = useT()
  const { tc, tcVariant } = useContentTranslation()
  const enumLabel = useEnumLabel()
  const navigate = useNavigate()

  const [selectedAddressId, setSelectedAddressId] = useState(null)
  const [addressSheetOpen, setAddressSheetOpen] = useState(false)
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS)
  const [addressSaving, setAddressSaving] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [couponBusy, setCouponBusy] = useState(false)

  // Preselects the buyer's default address the first time the address book
  // loads, falling back to the first saved one. Only fires while nothing is
  // selected yet — once a buyer has picked (or just added) an address, a
  // background refetch of the same list must never silently swap it out from
  // under them.
  useEffect(() => {
    if (selectedAddressId || !addresses.length) return
    const defaultAddress = addresses.find((a) => a.isDefault)
    setSelectedAddressId((defaultAddress || addresses[0])._id)
  }, [addresses, selectedAddressId])

  const labelText = (value) => {
    const option = ADDRESS_LABELS.find((o) => o.value === value)
    return option ? t(option.labelKey) : value
  }

  const openAddAddress = () => {
    setAddressForm(EMPTY_ADDRESS)
    setAddressSheetOpen(true)
  }

  const handleSaveAddress = async (e) => {
    e.preventDefault()
    setAddressSaving(true)
    try {
      await createAddress(addressForm)
      // createAddress writes the server's response straight into the shared
      // cache before its promise resolves (see useAddresses.js), so the new
      // address is already the last entry here — reading it back this way,
      // rather than waiting on this component's own re-render, is what lets
      // "just added" become "now selected" in the same tick as the toast.
      const updated = peek(qk.addressList()) || []
      const created = updated[updated.length - 1]
      if (created) setSelectedAddressId(created._id)
      setAddressSheetOpen(false)
      toast.success(t("address.added"))
    } catch (err) {
      toast.error(t("address.addFailed"), err.message)
    } finally {
      setAddressSaving(false)
    }
  }

  const handleApplyCoupon = async (code) => {
    setCouponBusy(true)
    try {
      // applyCoupon resolves with the fresh {...cart, summary} it just wrote
      // into the cache — read the discount off THAT, not the `summary` this
      // component closed over, which is still last render's value here.
      const result = await applyCoupon(code)
      toast.success(t("cart.coupon.toast.applied"), t("cart.coupon.toast.appliedBody", { amount: formatCurrency(result.summary.discount, lang) }))
    } catch (err) {
      toast.error(t("cart.coupon.toast.applyFailed"), err.message)
    } finally {
      setCouponBusy(false)
    }
  }

  const handleRemoveCoupon = async () => {
    try {
      await removeCoupon()
      toast.success(t("cart.coupon.toast.removed"))
    } catch (err) {
      toast.error(t("cart.coupon.toast.removeFailed"), err.message)
    }
  }

  const handlePlaceOrder = async () => {
    const selected = addresses.find((a) => a._id === selectedAddressId)
    if (!selected) {
      toast.error(t("checkout.selectAddressRequired"))
      return
    }
    setPlacing(true)
    try {
      const placed = await checkout(formatDeliveryAddress(selected))
      // This page unmounts on the redirect, so the toast is the only
      // confirmation the buyer gets that the order actually went through —
      // the orders list alone doesn't distinguish "just placed" from "was
      // already there". The title varies by count through the plural engine
      // rather than a ternary over two separate strings; the body only exists
      // for the split case, so it stays a ternary.
      toast.success(
        t("checkout.toast.placed", { count: placed.length }),
        placed.length > 1 ? t("checkout.toast.splitByFarmer") : undefined
      )
      navigate("/orders")
    } catch (err) {
      toast.error(t("checkout.error.placeOrder"), err.message)
      setPlacing(false)
    }
  }

  if (cartLoading || !cart) {
    return (
      <StoreShell>
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      </StoreShell>
    )
  }

  const items = cart.items.filter((i) => i.product)
  // Priced off the chosen pack size, exactly like Cart.jsx — product.price
  // alone would charge the "from" rollup (the cheapest pack) regardless of
  // what was actually selected. This is only for the itemized rows below —
  // the money totals (subtotal/savings/coupon/total) come from `summary`,
  // the same server-computed breakdown Cart.jsx reads, not a local re-sum.
  const lines = items.map((i) => {
    const variant = (i.product.variants || []).find((v) => String(v._id) === String(i.variantId))
    const unitPrice = variant?.price ?? i.product.price
    return { item: i, variant, unitPrice, lineTotal: unitPrice * i.quantity }
  })
  const subtotal = summary?.subtotal ?? lines.reduce((sum, l) => sum + l.lineTotal, 0)
  const itemSavings = summary?.savings || 0
  const couponDiscount = summary?.coupon && !summary.coupon.invalid ? summary.discount : 0
  const total = summary?.total ?? subtotal - couponDiscount
  const totalSavings = itemSavings + couponDiscount
  const issues = summary?.issues || []
  const hasBlockingIssues = issues.length > 0
  const farmerCount = new Set(items.map((i) => String(i.product.owner))).size
  const canPlaceOrder = !!selectedAddressId && !placing && !hasBlockingIssues

  return (
    <StoreShell>
      <div className="section-container py-4 sm:py-6">
        <Link
          to="/cart"
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
        >
          <ArrowLeft size={15} /> {t("checkout.backToCart")}
        </Link>
        <h1 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)] sm:text-xl">{t("checkout.title")}</h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
          {/* Left: delivery address + payment/delivery options */}
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                  <MapPin size={17} className="text-[var(--color-text-muted)]" />
                  {t("checkout.addressSectionTitle")}
                </h2>
                {addresses.length > 0 && (
                  <Link to="/profile" className="text-xs font-medium text-[var(--color-brand-text)] hover:underline">
                    {t("checkout.manageAddresses")}
                  </Link>
                )}
              </div>

              {addressesLoading ? (
                <div className="grid place-items-center py-8">
                  <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
                </div>
              ) : addresses.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={MapPin}
                    title={t("address.emptyTitle")}
                    description={t("address.emptyDescription")}
                    action={
                      <Button type="button" size="sm" onClick={openAddAddress}>
                        <Plus size={14} /> {t("address.add")}
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  {/* Plain CSS animation (.animate-result-in), not framer-motion's
                      initial="hidden" animate="visible" mount transition — this
                      list mounts asynchronously (after the address fetch, or right
                      after adding one), which is exactly the mount-variant pattern
                      that leaves cards stuck at opacity:0 after a Fast Refresh
                      cycle. See CLAUDE.md "Known gotchas" and Orders.jsx. */}
                  <div className="mt-4 space-y-2.5">
                    {addresses.map((a) => {
                      const selected = a._id === selectedAddressId
                      return (
                        <button
                          key={a._id}
                          type="button"
                          onClick={() => setSelectedAddressId(a._id)}
                          aria-pressed={selected}
                          className={`animate-result-in flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                            selected
                              ? "border-[var(--color-brand-500)] bg-[var(--color-success-soft)]"
                              : "border-[var(--color-border)] hover:border-[var(--color-border-hover)]"
                          }`}
                        >
                          <span
                            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                              selected
                                ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                                : "border-[var(--color-border-hover)]"
                            }`}
                          >
                            {selected && <Check size={12} strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="font-medium text-[var(--color-text-primary)]">{labelText(a.label)}</span>
                              {a.isDefault && <Badge tone="success">{t("address.default")}</Badge>}
                            </span>
                            <span className="mt-1 block text-sm text-[var(--color-text-secondary)]">
                              {a.line1}
                              {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {enumLabel("state", a.state)} {a.pincode}
                            </span>
                            {a.phone && (
                              <span className="mt-1 block text-xs text-[var(--color-text-muted)]">
                                {t("address.contactLine", { phone: formatPhone(a.phone) })}
                              </span>
                            )}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={openAddAddress}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--color-border)] py-3 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]"
                  >
                    <Plus size={15} /> {t("address.add")}
                  </button>
                </>
              )}
            </div>

            <div className="card p-5">
              <h2 className="font-semibold text-[var(--color-text-primary)]">{t("checkout.paymentSectionTitle")}</h2>
              <div className="mt-4 space-y-2.5">
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-brand-500)] bg-[var(--color-success-soft)] p-4">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-[var(--color-brand-500)] bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-secondary)]">
                    <Banknote size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-[var(--color-text-primary)]">{t("checkout.codTitle")}</span>
                    <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{t("checkout.codDescription")}</span>
                  </span>
                </div>
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] p-4 opacity-50">
                  <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-[var(--color-border-hover)]" />
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-secondary)]">
                    <CreditCard size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-[var(--color-text-primary)]">{t("checkout.onlinePaymentTitle")}</span>
                  </span>
                  <Badge>{t("checkout.comingSoon")}</Badge>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[var(--overlay-3)] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-success-soft)] text-[var(--color-success)]">
                  <Truck size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-[var(--color-text-primary)]">{t("checkout.freeDeliveryTitle")}</span>
                  <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{t("checkout.freeDeliveryDescription")}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right: order summary, sticky on desktop */}
          <div className="card h-fit p-5 lg:sticky lg:top-20">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-[var(--color-text-primary)]">{t("checkout.orderSummary")}</h2>
              <span className="text-xs text-[var(--color-text-muted)]">{t("orders.itemsCount", { count: items.length })}</span>
            </div>

            <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1">
              {lines.map(({ item, variant, lineTotal }) => {
                const p = item.product
                const label = tcVariant(variant) || tc(p, "unit")
                return (
                  <div key={`${p._id}-${item.variantId}`} className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--overlay-5)]">
                      <Img
                        src={productImageUrl(p)}
                        alt={tc(p, "title")}
                        imgClassName="object-cover"
                        fallback={<ShoppingBasket size={14} className="text-[var(--color-text-muted)]" />}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{tc(p, "title")}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {t("cart.pack", { label })} · {t("cart.timesQuantity", { count: item.quantity })}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-medium text-[var(--color-text-primary)]">{formatCurrency(lineTotal, lang)}</p>
                  </div>
                )
              })}
            </div>

            {/* Same CouponBox Cart.jsx uses — a code applied (or removed) here
                writes through to the shared cart, and vice versa, so the two
                pages can never disagree about which coupon is active. */}
            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              <CouponBox
                coupon={summary?.coupon}
                applying={couponBusy}
                onApply={handleApplyCoupon}
                onRemove={handleRemoveCoupon}
                lang={lang}
                t={t}
              />
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[var(--color-border)] pt-3 text-sm">
              <div className="flex justify-between text-[var(--color-text-secondary)]">
                <span>{t("cart.subtotal")}</span>
                <span>{formatCurrency(subtotal, lang)}</span>
              </div>
              {itemSavings > 0 && (
                <div className="flex justify-between text-[var(--color-success)]">
                  <span>{t("cart.itemSavings")}</span>
                  <span>−{formatCurrency(itemSavings, lang)}</span>
                </div>
              )}
              {couponDiscount > 0 && (
                <div className="flex justify-between text-[var(--color-success)]">
                  <span>{t("cart.couponDiscount")}</span>
                  <span>−{formatCurrency(couponDiscount, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-[var(--color-text-secondary)]">
                <span>{t("cart.delivery")}</span>
                <span className="font-medium text-[var(--color-success)]">{t("orders.deliveryFree")}</span>
              </div>
              <div className="flex justify-between border-t border-[var(--color-border)] pt-2 font-semibold text-[var(--color-text-primary)]">
                <span>{t("checkout.total")}</span>
                <span>{formatCurrency(total, lang)}</span>
              </div>
            </div>

            {totalSavings > 0 && (
              <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-[var(--color-success-soft)] px-3 py-2 text-xs font-medium text-[var(--color-success)]">
                <Sparkles size={13} />
                {t("cart.youSave", { amount: formatCurrency(totalSavings, lang) })}
              </p>
            )}

            {farmerCount > 1 && (
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">{t("checkout.multiFarmerNotice", { count: farmerCount })}</p>
            )}

            {hasBlockingIssues && (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                {t("cart.issuesBanner")}
              </p>
            )}

            <Button className="mt-4 w-full" disabled={!canPlaceOrder} loading={placing} onClick={handlePlaceOrder}>
              {t("checkout.placeOrder", { amount: formatCurrency(total, lang) })}
            </Button>
            {!selectedAddressId && addresses.length > 0 && (
              <p className="mt-2 text-center text-xs text-[var(--color-danger)]">{t("checkout.selectAddressRequired")}</p>
            )}
            <p className="mt-3 text-center text-xs text-[var(--color-text-muted)]">{t("checkout.demoNotice")}</p>
          </div>
        </div>
      </div>

      <BottomSheet open={addressSheetOpen} onClose={() => setAddressSheetOpen(false)} title={t("address.add")}>
        <AddressForm
          value={addressForm}
          onChange={setAddressForm}
          onSubmit={handleSaveAddress}
          saving={addressSaving}
          submitLabel={t("address.add")}
        />
      </BottomSheet>
    </StoreShell>
  )
}
