import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Package, Sprout, Radio, BarChart3, ShieldCheck, IndianRupee, ArrowRight, Sparkles, Boxes } from "lucide-react"
import { Navbar } from "@shared/components/layout/Navbar.jsx"
import { Pill, buttonClass } from "@shared/components/ui/Primitives.jsx"
import { SpotlightCard } from "@shared/components/ui/SpotlightCard.jsx"
import { fadeUp, stagger } from "@shared/lib/animations.js"
import { LanguageSwitcher, useT } from "@shared/i18n/index.js"

// Module scope can't call a hook, so the copy is carried as KEYS and resolved
// with t() down in the render. Named titleKey/descriptionKey rather than
// title/description so it's obvious at the call site that they need t() —
// same contract as nav.js. See CLAUDE.md.
const FEATURES = [
  {
    icon: IndianRupee,
    titleKey: "farmer.landing.feature.sellDirect.title",
    descriptionKey: "farmer.landing.feature.sellDirect.description",
  },
  {
    icon: Package,
    titleKey: "farmer.landing.feature.inventory.title",
    descriptionKey: "farmer.landing.feature.inventory.description",
  },
  {
    icon: BarChart3,
    titleKey: "farmer.landing.feature.analytics.title",
    descriptionKey: "farmer.landing.feature.analytics.description",
  },
  {
    icon: Radio,
    titleKey: "farmer.landing.feature.liveOrders.title",
    descriptionKey: "farmer.landing.feature.liveOrders.description",
  },
  {
    icon: Sprout,
    titleKey: "farmer.landing.feature.assistant.title",
    descriptionKey: "farmer.landing.feature.assistant.description",
  },
  {
    icon: ShieldCheck,
    titleKey: "farmer.landing.feature.verified.title",
    descriptionKey: "farmer.landing.feature.verified.description",
  },
]

// Keys rather than the strings themselves, which also makes the React `key`
// prop below stable across a language switch instead of remounting every row.
const STACK_KEYS = [
  "farmer.landing.stack.item.vectorSearch",
  "farmer.landing.stack.item.textSearch",
  "farmer.landing.stack.item.hybrid",
  "farmer.landing.stack.item.gridfs",
  "farmer.landing.stack.item.changeStreams",
  "farmer.landing.stack.item.aggregation",
]

// alt stays "AgriLink" — it's the brand name, the one string that reads the
// same in every language.
const LOGO = <img src="/logo/agri_logo.png" alt="AgriLink" className="h-9 w-auto rounded-md" />

export function Landing() {
  const { t } = useT()

  return (
    <div className="min-h-dvh bg-[var(--color-bg-primary)]">
      <Navbar logo={LOGO} />

      <section className="relative overflow-hidden pb-20 pt-20 sm:pb-28 sm:pt-28">
        <div className="dot-grid-bg" aria-hidden="true" />
        {/* The escape hatch has to be reachable before the farmer reads a word
            of this page, and it can't live in the shared Navbar: everything in
            that header collapses into a hamburger below md, which is exactly
            the viewport this audience is on. Absolutely positioned inside the
            hero's existing top padding so it costs the layout nothing. */}
        <div className="absolute right-4 top-4 z-10 sm:right-6">
          <LanguageSwitcher />
        </div>
        <div className="section-container relative flex flex-col items-center text-center">
          <motion.div initial="hidden" animate="visible" variants={fadeUp}>
            <Pill>
              <Sparkles size={12} className="text-[var(--color-brand-400)]" />
              {t("farmer.landing.hero.eyebrow")}
            </Pill>
          </motion.div>

          <motion.h1
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ delay: 0.05 }}
            className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-5xl md:text-6xl"
          >
            {/* Two independent sentences, not one sentence split across a
                <br /> — the second line carries the gradient treatment, so each
                has to be its own key for a translator to reorder them freely. */}
            {t("farmer.landing.hero.titleLine1")}<br />
            <span className="gradient-text">{t("farmer.landing.hero.titleLine2")}</span>
          </motion.h1>

          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ delay: 0.1 }}
            className="mt-5 max-w-xl text-balance text-base text-[var(--color-text-secondary)] sm:text-lg"
          >
            {t("farmer.landing.hero.subtitle")}
          </motion.p>

          <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ delay: 0.15 }} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/register" className={buttonClass("primary", "lg")}>
              {t("farmer.landing.cta.startSelling")} <ArrowRight size={16} />
            </Link>
            <a href="#features" className={buttonClass("outline", "lg")}>
              {t("farmer.landing.hero.secondaryCta")}
            </a>
          </motion.div>
        </div>
      </section>

      <section id="features" className="section-container py-16 sm:py-24">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-10%" }} variants={fadeUp} className="mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">{t("farmer.landing.features.title")}</h2>
          <p className="mt-3 text-[var(--color-text-secondary)]">{t("farmer.landing.features.subtitle")}</p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-10%" }}
          variants={stagger(0.06)}
          className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((f) => (
            <motion.div key={f.titleKey} variants={fadeUp}>
              <SpotlightCard className="h-full p-6">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
                  <f.icon size={20} />
                </div>
                <h3 className="mt-4 font-semibold text-[var(--color-text-primary)]">{t(f.titleKey)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{t(f.descriptionKey)}</p>
              </SpotlightCard>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section id="stack" className="border-y border-[var(--color-border)] bg-[var(--color-bg-secondary)] py-16 sm:py-24">
        <div className="section-container grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-10%" }} variants={fadeUp}>
            <Pill>
              <Boxes size={12} className="text-[var(--color-brand-400)]" />
              {t("farmer.landing.stack.eyebrow")}
            </Pill>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">
              {t("farmer.landing.stack.title")}
            </h2>
            <p className="mt-3 max-w-md text-[var(--color-text-secondary)]">
              {t("farmer.landing.stack.subtitle")}
            </p>
          </motion.div>

          <motion.ul
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-10%" }}
            variants={stagger(0.06)}
            className="space-y-3"
          >
            {STACK_KEYS.map((itemKey) => (
              <motion.li key={itemKey} variants={fadeUp} className="card flex items-center gap-3 px-4 py-3.5 text-sm text-[var(--color-text-secondary)]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-brand-400)]" />
                {t(itemKey)}
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </section>

      <section className="section-container py-16 text-center sm:py-24">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">{t("farmer.landing.cta.title")}</h2>
          <p className="mx-auto mt-3 max-w-md text-[var(--color-text-secondary)]">{t("farmer.landing.cta.subtitle")}</p>
          <Link to="/register" className={`${buttonClass("primary", "lg")} mt-8`}>
            {t("farmer.landing.cta.startSelling")} <ArrowRight size={16} />
          </Link>
        </motion.div>
      </section>

      <footer className="border-t border-[var(--color-border)] py-8">
        <div className="section-container flex flex-col items-center justify-between gap-4 text-sm text-[var(--color-text-muted)] sm:flex-row">
          <span>{t("farmer.landing.footer.stack")}</span>
          <span>{t("farmer.landing.footer.event")}</span>
        </div>
      </footer>
    </div>
  )
}
