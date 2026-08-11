import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Save } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, Input } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { useAuth } from "../context/AuthContext.jsx"
import { useProfile } from "../hooks/useProfile.js"

export function Settings() {
  const { user } = useAuth()
  const { saving, error, updateName, deleteAccount } = useProfile()
  const navigate = useNavigate()
  const [name, setName] = useState(user?.name || "")
  const [saved, setSaved] = useState(false)

  const handleSave = async (e) => {
    e.preventDefault()
    setSaved(false)
    try {
      await updateName(name)
      setSaved(true)
    } catch {
      // error is surfaced by the hook
    }
  }

  const handleDelete = async () => {
    if (!confirm("Delete your account? This permanently removes your documents, conversations, and messages.")) return
    await deleteAccount()
    navigate("/")
  }

  return (
    <AppShell title="Settings">
      <div className="mx-auto max-w-lg space-y-6">
        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-text-primary)]">Profile</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{user?.email}</p>

          <form onSubmit={handleSave} className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            {error && <p className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}
            {saved && <p className="rounded-lg bg-[var(--color-success-soft)] px-3 py-2 text-sm text-[var(--color-success)]">Saved.</p>}

            <Button type="submit" size="sm" loading={saving}>
              <Save size={14} /> Save changes
            </Button>
          </form>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-danger)]">Danger zone</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Permanently delete your account and everything in it — documents, chunks, conversations, messages.
          </p>
          <Button type="button" variant="danger" size="sm" onClick={handleDelete} className="mt-4">
            Delete account
          </Button>
        </SpotlightCard>
      </div>
    </AppShell>
  )
}
