import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ShieldCheck, ArrowRight } from "lucide-react"
import { useAuth } from "@shared/context/AuthContext.jsx"
import { Button, Input } from "@shared/components/ui/Primitives.jsx"
import { useT } from "@shared/i18n/index.js"
import { fadeUp } from "@shared/lib/animations.js"

// Admin is seed-only, never self-registered (see server/src/scripts/seed.js)
// — so unlike the farmer/buyer apps, there's no registration flow here, and
// it stays on plain email+password rather than phone/OTP.
export function Auth() {
  const { loginAdmin } = useAuth()
  const { t } = useT()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      await loginAdmin(email, password)
      navigate("/app")
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[var(--color-bg-primary)] px-4 py-12">
      <div className="dot-grid-bg" aria-hidden="true" />
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="relative w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2 font-semibold text-[var(--color-text-primary)]">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
            <ShieldCheck size={16} />
          </span>
          AgriLink <span className="text-[var(--color-text-muted)]">{t("admin.auth.brandSuffix")}</span>
        </div>

        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">{t("admin.auth.title")}</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("admin.auth.subtitle")}</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("admin.auth.email")}</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder={t("admin.auth.emailPlaceholder")}
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("admin.auth.password")}</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" />
            </div>

            {error && <p className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

            <Button type="submit" loading={loading} className="w-full">
              {t("common.login")} {!loading && <ArrowRight size={16} />}
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  )
}
