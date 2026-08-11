import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Package, ClipboardList, IndianRupee, AlertTriangle, Radio, TrendingUp } from "lucide-react"
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts"
import { AppShell } from "../components/layout/AppShell.jsx"
import { StatCard } from "../components/ui/StatCard.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { useDashboardStats } from "../hooks/useDashboardStats.js"
import { useLiveFeed } from "../hooks/useLiveFeed.js"
import { stagger } from "../lib/animations.js"

const EVENT_LABELS = {
  product_created: "Listed a new product",
  order_placed: "New order received",
  order_status: "Order status updated",
  login: "Logged in",
}

export function FarmerDashboard() {
  const { stats, refresh } = useDashboardStats()
  const [feed, setFeed] = useState([])

  useLiveFeed((event) => {
    setFeed((f) => [event, ...f].slice(0, 20))
    refresh()
  })

  const chartData = (stats?.activity?.last7Days || []).map((d) => ({ date: d._id.slice(5), count: d.count }))

  return (
    <AppShell title="Dashboard">
      <motion.div initial="hidden" animate="visible" variants={stagger(0.06)} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Package} label="Products listed" value={stats?.products?.total || 0} accent />
        <StatCard icon={ClipboardList} label="Orders received" value={stats?.orders?.total || 0} />
        <StatCard icon={IndianRupee} label="Revenue (delivered)" value={stats?.revenue || 0} />
        <StatCard icon={AlertTriangle} label="Pending review" value={stats?.products?.byStatus?.pending || 0} />
      </motion.div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <SpotlightCard className="p-5">
          <h2 className="font-semibold text-[var(--color-text-primary)]">Activity, last 7 days</h2>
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
                <Area type="monotone" dataKey="count" stroke="var(--color-brand-400)" strokeWidth={2} fill="url(#fillActivity)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {chartData.length === 0 && (
            <p className="mt-2 text-center text-xs text-[var(--color-text-muted)]">Activity will appear here as orders come in.</p>
          )}

          <div className="mt-5 border-t border-[var(--overlay-8)] pt-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
              <TrendingUp size={14} /> Best sellers
            </h3>
            {stats?.bestSellers?.length ? (
              <div className="space-y-1.5">
                {stats.bestSellers.map((b) => (
                  <div key={b._id} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                    <span>{b.title}</span>
                    <span>{b.unitsSold} sold</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">No sales yet.</p>
            )}
          </div>

          {stats?.products?.lowStock?.length > 0 && (
            <div className="mt-4 border-t border-[var(--overlay-8)] pt-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-danger)]">
                <AlertTriangle size={14} /> Low stock
              </h3>
              <div className="space-y-1.5">
                {stats.products.lowStock.map((p) => (
                  <div key={p._id} className="flex justify-between text-sm text-[var(--color-text-secondary)]">
                    <span>{p.title}</span>
                    <span>{p.quantity} left</span>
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
            <h2 className="font-semibold text-[var(--color-text-primary)]">Live feed</h2>
            <Radio size={14} className="ml-auto text-[var(--color-text-muted)]" />
          </div>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">Pushed by MongoDB change streams — no polling.</p>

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
                  <span className="flex-1">{EVENT_LABELS[event.type] || event.type}</span>
                  <span className="text-[var(--color-text-muted)]">{new Date(event.createdAt).toLocaleTimeString()}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {feed.length === 0 && <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">Waiting for activity...</p>}
          </div>
        </SpotlightCard>
      </div>
    </AppShell>
  )
}
