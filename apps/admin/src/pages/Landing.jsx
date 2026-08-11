import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { ShieldCheck, ArrowRight } from "lucide-react"
import { buttonClass } from "@shared/components/ui/Primitives.jsx"
import { useT } from "@shared/i18n/index.js"
import { fadeUp } from "@shared/lib/animations.js"

// Deliberately bare — admin accounts are seed-provisioned, not marketed to
// or self-registered, so this is a signpost to /login, not a pitch page.
export function Landing() {
  const { t } = useT()

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[var(--color-bg-primary)] px-4 text-center">
      <div className="dot-grid-bg" aria-hidden="true" />
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="relative">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
          <ShieldCheck size={24} />
        </span>
        <h1 className="mt-5 text-2xl font-semibold text-[var(--color-text-primary)]">{t("admin.landing.title")}</h1>
        <p className="mt-2 max-w-sm text-sm text-[var(--color-text-secondary)]">{t("admin.landing.subtitle")}</p>
        <Link to="/login" className={`${buttonClass("primary", "lg")} mt-6`}>
          {t("admin.auth.title")} <ArrowRight size={16} />
        </Link>
      </motion.div>
    </div>
  )
}
