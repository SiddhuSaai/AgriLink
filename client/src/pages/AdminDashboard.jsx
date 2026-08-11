import { motion } from "framer-motion"
import { Users, Package, ShoppingBag, IndianRupee, UserCheck } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { StatCard } from "../components/ui/StatCard.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { useAdminStats } from "../hooks/useAdminStats.js"
import { stagger } from "../lib/animations.js"

function BreakdownList({ title, data }) {
  const entries = Object.entries(data || {})
  return (
    <SpotlightCard className="p-5">
      <h2 className="mb-3 font-semibold text-[var(--color-text-primary)]">{title}</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No data yet.</p>
      ) : (
        <div className="space-y-2">
          {entries.map(([key, count]) => (
            <div key={key} className="flex items-center justify-between text-sm">
              <span className="capitalize text-[var(--color-text-secondary)]">{key.replace(/_/g, " ")}</span>
              <span className="font-medium text-[var(--color-text-primary)]">{count}</span>
            </div>
          ))}
        </div>
      )}
    </SpotlightCard>
  )
}

export function AdminDashboard() {
  const { stats } = useAdminStats()

  return (
    <AppShell title="Platform Dashboard">
      <motion.div initial="hidden" animate="visible" variants={stagger(0.06)} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Farmers" value={stats?.users?.byRole?.farmer || 0} accent />
        <StatCard icon={UserCheck} label="Unverified farmers" value={stats?.users?.unverifiedFarmers || 0} />
        <StatCard icon={Package} label="Products listed" value={stats?.products?.total || 0} />
        <StatCard icon={ShoppingBag} label="Orders placed" value={stats?.orders?.total || 0} />
      </motion.div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Buyers" value={stats?.users?.byRole?.buyer || 0} />
        <StatCard icon={IndianRupee} label="Gross merchandise value" value={stats?.gmv || 0} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <BreakdownList title="Products by status" data={stats?.products?.byStatus} />
        <BreakdownList title="Products by category" data={stats?.products?.byCategory} />
        <BreakdownList title="Orders by status" data={stats?.orders?.byStatus} />
      </div>
    </AppShell>
  )
}
