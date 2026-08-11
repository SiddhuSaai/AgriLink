import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Search, Sprout, Radio, BarChart3, ShieldCheck, ShoppingBasket, ArrowRight, Sparkles, Boxes } from "lucide-react"
import { Navbar } from "../components/layout/Navbar.jsx"
import { Pill, buttonClass } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { fadeUp, stagger } from "../lib/animations.js"

const FEATURES = [
  {
    icon: ShoppingBasket,
    title: "Direct Marketplace",
    description: "Farmers list produce, buyers order directly — no middlemen, no markup along the way, fair prices on both ends.",
  },
  {
    icon: Search,
    title: "AI-Powered Search",
    description: "Natural-language product search — hybrid vector + full-text, merged with reciprocal rank fusion — plus real category and price filters.",
  },
  {
    icon: Sprout,
    title: "Farming Assistant",
    description: "Ask about fertilizer, irrigation, pest control, or harvest timing. Grounded, cited answers — runs entirely locally, zero external API key.",
  },
  {
    icon: Radio,
    title: "Live Order Tracking",
    description: "Order status updates push to the buyer's screen the moment a farmer changes them — MongoDB change streams, no polling.",
  },
  {
    icon: ShieldCheck,
    title: "Verified Sellers",
    description: "Admins verify farmers and moderate listings before they're trusted on the platform — a real verification system, not just a checkbox.",
  },
  {
    icon: BarChart3,
    title: "Sales Analytics",
    description: "Revenue, best-sellers, low-stock alerts, platform-wide stats — multi-facet aggregation pipelines, computed in a single round trip.",
  },
]

const STACK = [
  "Atlas Vector Search ($vectorSearch) — product & knowledge-base search",
  "Atlas Search ($search, full-text)",
  "Hybrid retrieval (reciprocal rank fusion)",
  "GridFS — product photos, no separate object store",
  "Change Streams → live order status",
  "Aggregation pipelines ($facet) — farmer & admin dashboards",
]

export function Landing() {
  return (
    <div className="min-h-dvh bg-[var(--color-bg-primary)]">
      <Navbar />

      <section className="relative overflow-hidden pb-20 pt-20 sm:pb-28 sm:pt-28">
        <div className="dot-grid-bg" aria-hidden="true" />
        <div className="section-container relative flex flex-col items-center text-center">
          <motion.div initial="hidden" animate="visible" variants={fadeUp}>
            <Pill>
              <Sparkles size={12} className="text-[var(--color-brand-400)]" />
              Built on MongoDB Atlas
            </Pill>
          </motion.div>

          <motion.h1
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ delay: 0.05 }}
            className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-5xl md:text-6xl"
          >
            The middleman<br />
            <span className="gradient-text">ends here.</span>
          </motion.h1>

          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ delay: 0.1 }}
            className="mt-5 max-w-xl text-balance text-base text-[var(--color-text-secondary)] sm:text-lg"
          >
            AgriLink connects farmers directly with buyers — fair prices, fresh produce, and AI-powered search, all
            running on a single MongoDB Atlas cluster.
          </motion.p>

          <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ delay: 0.15 }} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/register" className={buttonClass("primary", "lg")}>
              Get started <ArrowRight size={16} />
            </Link>
            <a href="#features" className={buttonClass("outline", "lg")}>
              See what's inside
            </a>
          </motion.div>
        </div>
      </section>

      <section id="features" className="section-container py-16 sm:py-24">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-10%" }} variants={fadeUp} className="mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">Everything wired end to end</h2>
          <p className="mt-3 text-[var(--color-text-secondary)]">No mocked features. Every card below is a real, working API route.</p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-10%" }}
          variants={stagger(0.06)}
          className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((f) => (
            <motion.div key={f.title} variants={fadeUp}>
              <SpotlightCard className="h-full p-6">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
                  <f.icon size={20} />
                </div>
                <h3 className="mt-4 font-semibold text-[var(--color-text-primary)]">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{f.description}</p>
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
              The stack
            </Pill>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">
              MongoDB replaces the rest of the stack
            </h2>
            <p className="mt-3 max-w-md text-[var(--color-text-secondary)]">
              No Pinecone, no Elasticsearch, no S3, no Redis pub/sub, no separate warehouse. One cluster, one
              connection string, every capability below.
            </p>
          </motion.div>

          <motion.ul
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-10%" }}
            variants={stagger(0.06)}
            className="space-y-3"
          >
            {STACK.map((item) => (
              <motion.li key={item} variants={fadeUp} className="card flex items-center gap-3 px-4 py-3.5 text-sm text-[var(--color-text-secondary)]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-brand-400)]" />
                {item}
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </section>

      <section className="section-container py-16 text-center sm:py-24">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">Ready to sell or shop smarter?</h2>
          <p className="mx-auto mt-3 max-w-md text-[var(--color-text-secondary)]">Join as a farmer to list your harvest, or as a buyer to order fresh, direct from the source.</p>
          <Link to="/register" className={`${buttonClass("primary", "lg")} mt-8`}>
            Get started <ArrowRight size={16} />
          </Link>
        </motion.div>
      </section>

      <footer className="border-t border-[var(--color-border)] py-8">
        <div className="section-container flex flex-col items-center justify-between gap-4 text-sm text-[var(--color-text-muted)] sm:flex-row">
          <span>AgriLink — MERN + MongoDB Atlas</span>
          <span>DSCE × SmartBridge Hackathon</span>
        </div>
      </footer>
    </div>
  )
}
