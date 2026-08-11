import { motion } from "framer-motion"
import { fadeUp } from "../../lib/animations.js"
import { SpotlightCard } from "./SpotlightCard.jsx"
import { AnimatedCounter } from "./AnimatedCounter.jsx"

export function StatCard({ icon: Icon, label, value, suffix = "", accent = false }) {
  return (
    <motion.div variants={fadeUp}>
      <SpotlightCard className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-[var(--color-text-muted)]">{label}</p>
          {Icon && (
            <div
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                accent ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]" : "bg-[var(--overlay-8)] text-[var(--color-text-secondary)]"
              }`}
            >
              <Icon size={16} />
            </div>
          )}
        </div>
        <p className="mt-3 text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">
          <AnimatedCounter value={value} suffix={suffix} />
        </p>
      </SpotlightCard>
    </motion.div>
  )
}
