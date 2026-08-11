import { motion } from "framer-motion"
import { Users, ShieldCheck, ShieldOff, Loader2 } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Button, Badge, EmptyState } from "../components/ui/Primitives.jsx"
import { useAdminUsers } from "../hooks/useAdminUsers.js"
import { stagger, fadeUp } from "../lib/animations.js"

export function AdminFarmers() {
  const { users, loading, verifyFarmer } = useAdminUsers("farmer")

  return (
    <AppShell title="Farmers">
      {loading ? (
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No farmers yet" description="Farmer accounts will show up here once people register." />
      ) : (
        <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="space-y-3">
          {users.map((u) => (
            <motion.div key={u._id} variants={fadeUp} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-brand-500)] text-sm font-semibold text-[var(--color-on-brand)]">
                  {u.name[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-[var(--color-text-primary)]">{u.name}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">{u.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={u.verified ? "success" : "warning"}>{u.verified ? "Verified" : "Unverified"}</Badge>
                {u.verified ? (
                  <Button variant="outline" size="sm" onClick={() => verifyFarmer(u._id, false)}>
                    <ShieldOff size={14} /> Revoke
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => verifyFarmer(u._id, true)}>
                    <ShieldCheck size={14} /> Verify
                  </Button>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </AppShell>
  )
}
