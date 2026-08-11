import { motion } from "framer-motion"
import { Users, Package, ShoppingBag, IndianRupee, UserCheck } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { StatCard } from "@shared/components/ui/StatCard.jsx"
import { SpotlightCard } from "@shared/components/ui/SpotlightCard.jsx"
import { useAdminStats } from "@shared/hooks/useAdminStats.js"
import { useT, useEnumLabel } from "@shared/i18n/index.js"
import { formatNumber } from "@shared/lib/format.js"
import { stagger } from "@shared/lib/animations.js"

// `enumNamespace` is what turns an aggregation's raw group key into a label:
// the status breakdowns group by a schema enum, so their rows go through
// useEnumLabel rather than the cosmetic underscore-stripping that's left as
// the fallback for the category breakdown (grouped by a Category ref, which
// has no closed vocabulary to look up).
function BreakdownList({ title, data, enumNamespace }) {
  const { t, lang } = useT()
  const enumLabel = useEnumLabel()
  const entries = Object.entries(data || {})
  return (
    <SpotlightCard className="p-5">
      <h2 className="mb-3 font-semibold text-[var(--color-text-primary)]">{title}</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{t("admin.dashboard.noData")}</p>
      ) : (
        <div className="space-y-2">
          {entries.map(([key, count]) => (
            <div key={key} className="flex items-center justify-between text-sm">
              <span className="capitalize text-[var(--color-text-secondary)]">
                {enumNamespace ? enumLabel(enumNamespace, key) : key.replace(/_/g, " ")}
              </span>
              <span className="font-medium text-[var(--color-text-primary)]">{formatNumber(count, lang)}</span>
            </div>
          ))}
        </div>
      )}
    </SpotlightCard>
  )
}

export function AdminDashboard() {
  const { stats } = useAdminStats()
  const { t } = useT()

  return (
    <AppShell title={t("admin.dashboard.title")}>
      <motion.div initial="hidden" animate="visible" variants={stagger(0.06)} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label={t("admin.dashboard.stat.farmers")} value={stats?.users?.byRole?.farmer || 0} accent />
        <StatCard icon={UserCheck} label={t("admin.dashboard.stat.unverifiedFarmers")} value={stats?.users?.unverifiedFarmers || 0} />
        <StatCard icon={Package} label={t("admin.dashboard.stat.products")} value={stats?.products?.total || 0} />
        <StatCard icon={ShoppingBag} label={t("admin.dashboard.stat.orders")} value={stats?.orders?.total || 0} />
      </motion.div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label={t("admin.dashboard.stat.buyers")} value={stats?.users?.byRole?.buyer || 0} />
        <StatCard icon={IndianRupee} label={t("admin.dashboard.stat.gmv")} value={stats?.gmv || 0} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <BreakdownList
          title={t("admin.dashboard.breakdown.productsByStatus")}
          data={stats?.products?.byStatus}
          enumNamespace="productStatus"
        />
        <BreakdownList title={t("admin.dashboard.breakdown.productsByCategory")} data={stats?.products?.byCategory} />
        <BreakdownList title={t("admin.dashboard.breakdown.ordersByStatus")} data={stats?.orders?.byStatus} enumNamespace="orderStatus" />
      </div>
    </AppShell>
  )
}
