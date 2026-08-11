import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Package, ClipboardList, IndianRupee, AlertTriangle, Radio, TrendingUp } from "lucide-react"
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { StatCard } from "@shared/components/ui/StatCard.jsx"
import { SpotlightCard } from "@shared/components/ui/SpotlightCard.jsx"
import { useDashboardStats } from "@shared/hooks/useDashboardStats.js"
import { useLiveFeed } from "@shared/hooks/useLiveFeed.js"
import { invalidate } from "@shared/lib/queryCache.js"
import { qk } from "@shared/lib/queryKeys.js"
import { useT, useContentTranslation } from "@shared/i18n/index.js"
import { formatDate } from "@shared/lib/format.js"
import { stagger } from "@shared/lib/animations.js"

// A module-level constant can't call a hook, so it carries the KEY and the row
// resolves it at render time — same convention as the nav item labelKey.
// Anything not in this map still falls through to the raw event type, which is
// a far more useful thing to see than a missing-key path.
const EVENT_LABEL_KEYS = {
  product_created: "farmer.dashboard.event.productCreated",
  order_placed: "farmer.dashboard.event.orderPlaced",
  order_status: "farmer.dashboard.event.orderStatus",
  login: "farmer.dashboard.event.login",
}

// Only these change a number on this page. Anything else is feed-only noise.
const STATS_MOVING_EVENTS = new Set([
  "product_created",
  "product_updated",
  "product_deleted",
  "order_placed",
  "order_status",
  "offer_accepted",
])

export function FarmerDashboard() {
  const { stats } = useDashboardStats()
  const { t, lang } = useT()
  // Best-seller and low-stock rows carry farmer-typed product titles — content,
  // not UI copy. The $facet projections in stats.controller.js don't currently
  // carry the i18n sub-document through, so these fall back to the English
  // source until they do; routing them through tc()/tcOrderItem() now means
  // that's a one-line server fix rather than another pass over this page.
  const { tc, tcOrderItem } = useContentTranslation()
  const [feed, setFeed] = useState([])

  // The live activity strip shows EVERY event — that's what makes it feel
  // live. The stats behind it are a $facet aggregation over orders and
  // products, and only some events can move those numbers. Re-running it on
  // `search` and `chat` events (which the feed also carries) was three
  // aggregation stages of work to produce byte-identical output.
  useLiveFeed((event) => {
    setFeed((f) => [event, ...f].slice(0, 20))
    if (STATS_MOVING_EVENTS.has(event.type)) invalidate(qk.stats)
  })

  const chartData = (stats?.activity?.last7Days || []).map((d) => ({ date: d._id.slice(5), count: d.count }))

  return (
    <AppShell title={t("farmer.dashboard.title")}>
      <motion.div initial="hidden" animate="visible" variants={stagger(0.06)} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Package} label={t("farmer.dashboard.stat.products")} value={stats?.products?.total || 0} accent />
        <StatCard icon={ClipboardList} label={t("farmer.dashboard.stat.orders")} value={stats?.orders?.total || 0} />
        <StatCard icon={IndianRupee} label={t("farmer.dashboard.stat.revenue")} value={stats?.revenue || 0} />
        <StatCard icon={AlertTriangle} label={t("farmer.dashboard.stat.pendingReview")} value={stats?.products?.byStatus?.pending || 0} />
      </motion.div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-text-primary)]">{t("farmer.dashboard.activity.title")}</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="fillActivity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--overlay-8)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--color-text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-text-muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} width={28} />
                <Tooltip
                  contentStyle={{ background: "var(--color-bg-elevated)", border: "1px solid var(--color-border)", borderRadius: 12, fontSize: 13 }}
                  labelStyle={{ color: "var(--color-text-secondary)" }}
                />
                {/* Without an explicit `name` recharts labels the tooltip row
                    with the raw dataKey — an untranslated "count" leaking into
                    the UI in every language. */}
                <Area
                  type="monotone"
                  dataKey="count"
                  name={t("farmer.dashboard.activity.seriesName")}
                  stroke="var(--color-brand-400)"
                  strokeWidth={2}
                  fill="url(#fillActivity)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {chartData.length === 0 && (
            <p className="mt-2 text-center text-xs text-[var(--color-text-muted)]">{t("farmer.dashboard.activity.empty")}</p>
          )}

          <div className="mt-5 border-t border-[var(--overlay-8)] pt-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
              <TrendingUp size={14} /> {t("farmer.dashboard.bestSellers.title")}
            </h3>
            {stats?.bestSellers?.length ? (
              <div className="space-y-1.5">
                {stats.bestSellers.map((b) => (
                  <div key={b._id} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                    <span>{tcOrderItem(b).title}</span>
                    <span>{t("farmer.dashboard.bestSellers.sold", { count: b.unitsSold })}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">{t("farmer.dashboard.bestSellers.empty")}</p>
            )}
          </div>

          {stats?.products?.lowStock?.length > 0 && (
            <div className="mt-4 border-t border-[var(--overlay-8)] pt-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-danger)]">
                <AlertTriangle size={14} /> {t("farmer.dashboard.lowStock.title")}
              </h3>
              <div className="space-y-1.5">
                {stats.products.lowStock.map((p) => (
                  <div key={p._id} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                    <span>{tc(p, "title")}</span>
                    <span>{t("farmer.dashboard.lowStock.left", { count: p.quantity })}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SpotlightCard>

        <SpotlightCard className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-brand-400)] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--color-brand-400)]" />
            </span>
            <h2 className="font-semibold text-[var(--color-text-primary)]">{t("farmer.dashboard.liveFeed.title")}</h2>
            <Radio size={14} className="ml-auto text-[var(--color-text-muted)]" />
          </div>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t("farmer.dashboard.liveFeed.subtitle")}</p>

          <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
            <AnimatePresence initial={false}>
              {feed.map((event) => (
                <motion.div
                  key={event._id}
                  initial={{ opacity: 0, y: -8, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-2 rounded-lg bg-[var(--overlay-5)] px-3 py-2 text-xs text-[var(--color-text-secondary)]"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-brand-400)]" />
                  <span className="flex-1">{EVENT_LABEL_KEYS[event.type] ? t(EVENT_LABEL_KEYS[event.type]) : event.type}</span>
                  <span className="text-[var(--color-text-muted)]">
                    {formatDate(event.createdAt, lang, { hour: "numeric", minute: "2-digit", second: "2-digit" })}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
            {feed.length === 0 && <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">{t("farmer.dashboard.liveFeed.waiting")}</p>}
          </div>
        </SpotlightCard>
      </div>
    </AppShell>
  )
}
