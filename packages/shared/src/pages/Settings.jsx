import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Save } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, Input } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { useAuth } from "../context/AuthContext.jsx"
import { useProfile } from "../hooks/useProfile.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { LanguageChoiceGrid, useT } from "@shared/i18n/index.js"
import { formatPhone } from "@shared/lib/format.js"

export function Settings() {
  const { user } = useAuth()
  const { saving, updateName, deleteAccount } = useProfile()
  const { toast, confirm } = useToast()
  const { t } = useT()
  const navigate = useNavigate()
  const [name, setName] = useState(user?.name || "")

  const handleSave = async (e) => {
    e.preventDefault()
    try {
      await updateName(name)
      toast.success(t("settings.profileUpdated"))
    } catch (err) {
      toast.error(t("settings.profileSaveFailed"), err.message)
    }
  }

  const handleDelete = async () => {
    const ok = await confirm({
      title: t("settings.deleteConfirmTitle"),
      description: t("settings.deleteConfirmDescription"),
      confirmLabel: t("settings.deleteAccount"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await deleteAccount()
      toast.success(t("settings.accountDeleted"), t("settings.accountDeletedDetail"))
      navigate("/")
    } catch (err) {
      // Previously an unguarded await: a failure here logged nothing and left
      // the user staring at a page that looked like it had done nothing.
      toast.error(t("settings.accountDeleteFailed"), err.message)
    }
  }

  return (
    <AppShell title={t("settings.title")}>
      <div className="mx-auto max-w-lg space-y-6">
        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-text-primary)]">{t("settings.profile")}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{user?.phone ? formatPhone(user.phone) : user?.email}</p>

          <form onSubmit={handleSave} className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("settings.name")}</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <Button type="submit" size="sm" loading={saving}>
              <Save size={14} /> {t("common.save")}
            </Button>
          </form>
        </SpotlightCard>

        {/* Every option inside LanguageChoiceGrid is labelled in its own script
            and never translated, so a farmer who has landed in a language they
            can't read can still find their way back out of this card. */}
        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-text-primary)]">{t("language.name")}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("settings.languageDescription")}</p>
          <div className="mt-4">
            <LanguageChoiceGrid />
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-danger)]">{t("settings.dangerZone")}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("settings.dangerDescription")}</p>
          <Button type="button" variant="danger" size="sm" onClick={handleDelete} className="mt-4">
            {t("settings.deleteAccount")}
          </Button>
        </SpotlightCard>
      </div>
    </AppShell>
  )
}
