import { useEffect } from "react"
import { motion } from "framer-motion"
import { Users, ShieldCheck, ShieldOff, Loader2 } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { Button, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { useAdminUsers } from "@shared/hooks/useAdminUsers.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT } from "@shared/i18n/index.js"
import { formatPhone } from "@shared/lib/format.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

export function AdminFarmers() {
  const { users, loading, error, verifyFarmer } = useAdminUsers("farmer")
  const { toast, confirm } = useToast()
  const { t } = useT()

  // Without this a failed load renders the "No farmers yet" empty state,
  // asserting there are none rather than that the request failed.
  useEffect(() => {
    if (error) toast.error(t("admin.farmers.loadFailed"), error)
  }, [error, toast, t])

  const setVerified = async (user, verified) => {
    // Revoking is visible to buyers — the "Verified farmer" badge disappears
    // from every listing this seller has — so it confirms first. Granting is
    // additive and doesn't need the interruption.
    if (!verified) {
      const ok = await confirm({
        title: t("admin.farmers.revokeConfirmTitle", { name: user.name }),
        description: t("admin.farmers.revokeConfirmBody"),
        confirmLabel: t("admin.farmers.revoke"),
        tone: "warning",
      })
      if (!ok) return
    }

    try {
      await verifyFarmer(user._id, verified)
      if (verified) toast.success(t("admin.farmers.verifiedToast", { name: user.name }), t("admin.farmers.verifiedToastBody"))
      else toast.success(t("admin.farmers.revokedToast", { name: user.name }))
    } catch (err) {
      toast.error(
        verified ? t("admin.farmers.verifyFailed", { name: user.name }) : t("admin.farmers.revokeFailed", { name: user.name }),
        err.message
      )
    }
  }

  return (
    <AppShell title={t("admin.farmers.title")}>
      {loading ? (
        <div className="grid place-items-center py-24">
          <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
        </div>
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title={t("admin.farmers.emptyTitle")} description={t("admin.farmers.emptyBody")} />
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
                  <p className="text-xs text-[var(--color-text-muted)]">{formatPhone(u.phone)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={u.verified ? "success" : "warning"}>
                  {u.verified ? t("admin.farmers.verified") : t("admin.farmers.unverified")}
                </Badge>
                {u.verified ? (
                  <Button variant="outline" size="sm" onClick={() => setVerified(u, false)}>
                    <ShieldOff size={14} /> {t("admin.farmers.revoke")}
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setVerified(u, true)}>
                    <ShieldCheck size={14} /> {t("admin.farmers.verify")}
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
