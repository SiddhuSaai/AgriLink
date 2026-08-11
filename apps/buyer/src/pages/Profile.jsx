import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Pencil, Plus, MapPin, Mail, Phone, Trash2, Package, ChevronRight, Loader2 } from "lucide-react"
import { useAuth } from "@shared/context/AuthContext.jsx"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useProfile } from "@shared/hooks/useProfile.js"
import { useAddresses } from "@shared/hooks/useAddresses.js"
import { Button, Input, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { SpotlightCard } from "@shared/components/ui/SpotlightCard.jsx"
import { useEnumLabel, useT } from "@shared/i18n/index.js"
import { formatPhone } from "@shared/lib/format.js"
import { StoreShell } from "../components/StoreShell.jsx"
import { BottomSheet } from "../components/BottomSheet.jsx"
import { AddressForm, ADDRESS_LABELS, EMPTY_ADDRESS } from "../components/AddressForm.jsx"

export function Profile() {
  const { user } = useAuth()
  const { saving: savingProfile, updateProfile, deleteAccount } = useProfile()
  const { addresses, loading: addressesLoading, createAddress, updateAddress, setDefaultAddress, removeAddress } = useAddresses()
  const { toast, confirm } = useToast()
  const { t } = useT()
  const enumLabel = useEnumLabel()
  const navigate = useNavigate()

  const [editOpen, setEditOpen] = useState(false)
  const [name, setName] = useState(user?.name || "")
  const [email, setEmail] = useState(user?.email || "")

  const [addressSheetOpen, setAddressSheetOpen] = useState(false)
  const [editingAddressId, setEditingAddressId] = useState(null)
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS)
  const [addressSaving, setAddressSaving] = useState(false)

  // The three labels are a fixed UI vocabulary, but the schema field is free
  // text — fall back to the stored value so anything outside the list still
  // renders as itself rather than as a missing key.
  const labelText = (value) => {
    const option = ADDRESS_LABELS.find((o) => o.value === value)
    return option ? t(option.labelKey) : value
  }

  const openEditProfile = () => {
    setName(user?.name || "")
    setEmail(user?.email || "")
    setEditOpen(true)
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    try {
      await updateProfile(name, email)
      setEditOpen(false)
      toast.success(t("profile.updated"))
    } catch (err) {
      // The sheet stays open on failure so the entered values aren't lost.
      toast.error(t("profile.updateFailed"), err.message)
    }
  }

  const openAddAddress = () => {
    setEditingAddressId(null)
    setAddressForm(EMPTY_ADDRESS)
    setAddressSheetOpen(true)
  }

  const openEditAddress = (address) => {
    setEditingAddressId(address._id)
    setAddressForm({
      label: address.label,
      line1: address.line1,
      line2: address.line2 || "",
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      phone: address.phone || "",
    })
    setAddressSheetOpen(true)
  }

  const handleSaveAddress = async (e) => {
    e.preventDefault()
    setAddressSaving(true)
    try {
      if (editingAddressId) await updateAddress(editingAddressId, addressForm)
      else await createAddress(addressForm)
      setAddressSheetOpen(false)
      toast.success(editingAddressId ? t("address.updated") : t("address.added"))
    } catch (err) {
      toast.error(editingAddressId ? t("address.updateFailed") : t("address.addFailed"), err.message)
    } finally {
      setAddressSaving(false)
    }
  }

  const handleSetDefault = async (address) => {
    try {
      await setDefaultAddress(address._id)
      toast.success(t("address.defaultUpdated"), t("address.defaultUpdatedDetail", { label: labelText(address.label) }))
    } catch (err) {
      toast.error(t("address.defaultFailed"), err.message)
    }
  }

  const handleDeleteAddress = async (address) => {
    const ok = await confirm({
      title: t("address.removeConfirmTitle"),
      // Naming the address matters here: the confirm fires from a row of
      // identical-looking trash icons.
      description: t("address.removeConfirmDescription", {
        label: labelText(address.label),
        line1: address.line1,
        city: address.city,
      }),
      confirmLabel: t("common.remove"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await removeAddress(address._id)
      toast.success(t("address.removed"))
    } catch (err) {
      toast.error(t("address.removeFailed"), err.message)
    }
  }

  const handleDeleteAccount = async () => {
    const ok = await confirm({
      title: t("profile.deleteConfirmTitle"),
      description: t("profile.deleteConfirmDescription"),
      confirmLabel: t("profile.deleteAccount"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await deleteAccount()
      toast.success(t("profile.accountDeleted"), t("profile.accountDeletedDetail"))
      navigate("/")
    } catch (err) {
      toast.error(t("profile.accountDeleteFailed"), err.message)
    }
  }

  return (
    <StoreShell>
      <div className="section-container max-w-2xl py-4 sm:py-6">
        <h1 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">{t("profile.title")}</h1>

        <SpotlightCard className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[var(--color-brand-500)] text-lg font-semibold text-[var(--color-on-brand)]">
                {user?.name?.[0]?.toUpperCase() || "?"}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-[var(--color-text-primary)]">{user?.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[var(--color-text-muted)]">
                  <Phone size={13} className="shrink-0" /> {formatPhone(user?.phone)}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-[var(--color-text-muted)]">
                  <Mail size={13} className="shrink-0" /> {user?.email || t("profile.noEmail")}
                </p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={openEditProfile} className="shrink-0">
              <Pencil size={13} /> {t("common.edit")}
            </Button>
          </div>
        </SpotlightCard>

        <Link
          to="/orders"
          className="mt-4 flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-4 transition-colors hover:border-[var(--color-border-hover)]"
        >
          <span className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-secondary)]">
              <Package size={18} />
            </span>
            <span>
              <span className="block text-sm font-medium text-[var(--color-text-primary)]">{t("profile.yourOrders")}</span>
              <span className="block text-xs text-[var(--color-text-muted)]">{t("profile.yourOrdersDetail")}</span>
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-[var(--color-text-muted)]" />
        </Link>

        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{t("address.savedTitle")}</h2>
          <Button type="button" variant="ghost" size="sm" onClick={openAddAddress}>
            <Plus size={14} /> {t("address.addNew")}
          </Button>
        </div>

        {addressesLoading ? (
          <div className="grid place-items-center py-10">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : addresses.length === 0 ? (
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
        ) : (
          // Plain CSS animation (.animate-result-in), not framer-motion's
          // initial="hidden" animate="visible" mount transition — this list
          // mounts asynchronously after the address fetch resolves, which is
          // exactly the mount-variant pattern that leaves cards stuck at
          // opacity:0 after a Fast Refresh cycle. See CLAUDE.md "Known
          // gotchas" and Orders.jsx.
          <div className="mt-3 space-y-3">
            {addresses.map((a) => (
              <div key={a._id} className="card animate-result-in p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-[var(--color-text-primary)]">{labelText(a.label)}</p>
                      {a.isDefault && <Badge tone="success">{t("address.default")}</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {enumLabel("state", a.state)} {a.pincode}
                    </p>
                    {a.phone && (
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t("address.contactLine", { phone: a.phone })}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditAddress(a)}
                      className="grid h-8 w-8 place-items-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
                      aria-label={t("address.edit")}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(a)}
                      className="grid h-8 w-8 place-items-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                      aria-label={t("address.remove")}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {!a.isDefault && (
                  <button type="button" onClick={() => handleSetDefault(a)} className="mt-3 text-xs font-medium text-[var(--color-brand-400)]">
                    {t("address.setDefault")}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 card p-5">
          <h2 className="font-semibold text-[var(--color-danger)]">{t("profile.dangerZone")}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("profile.dangerZoneDescription")}</p>
          <Button type="button" variant="danger" size="sm" onClick={handleDeleteAccount} className="mt-4">
            {t("profile.deleteAccount")}
          </Button>
        </div>
      </div>

      <BottomSheet open={editOpen} onClose={() => setEditOpen(false)} title={t("profile.editTitle")}>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("profile.mobileNumber")}</label>
            <div className="flex h-11 items-center rounded-xl border border-[var(--color-border)] bg-[var(--overlay-8)] px-3.5 text-sm text-[var(--color-text-muted)]">
              {formatPhone(user?.phone)}
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t("profile.mobileNumberHint")}</p>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("profile.fullName")}</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("profile.email")}</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("profile.emailPlaceholder")}
            />
          </div>
          <Button type="submit" loading={savingProfile} className="w-full">
            {t("common.saveChanges")}
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet
        open={addressSheetOpen}
        onClose={() => setAddressSheetOpen(false)}
        title={editingAddressId ? t("address.edit") : t("address.add")}
      >
        <AddressForm
          value={addressForm}
          onChange={setAddressForm}
          onSubmit={handleSaveAddress}
          saving={addressSaving}
          submitLabel={editingAddressId ? t("common.saveChanges") : t("address.add")}
        />
      </BottomSheet>
    </StoreShell>
  )
}
