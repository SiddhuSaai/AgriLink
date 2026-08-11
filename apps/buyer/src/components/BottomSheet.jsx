import { AnimatePresence, motion } from "framer-motion"
import { X } from "lucide-react"
import { useT } from "@shared/i18n/index.js"

// Generic slide-up sheet for "edit this thing" flows (profile, address) —
// mobile-native ecommerce pattern rather than inline forms or a plain modal.
// Rendered as a sibling wherever it's mounted, same backdrop-blur containing-
// block reasoning as StoreShell's drawer/search overlay (see CLAUDE.md
// "Known gotchas"): never nest this inside a blurred ancestor.
// `title` arrives already-translated from the caller — it's the sheet's
// subject ("Edit address"), which only the page opening it knows.
export function BottomSheet({ open, onClose, title, children }) {
  const { t } = useT()

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-b-0 border-[var(--color-border)] bg-[var(--color-bg-secondary)] pb-[env(safe-area-inset-bottom)] sm:bottom-4 sm:rounded-3xl sm:border-b"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-[var(--overlay-16)] sm:hidden" />
            <div className="flex items-center justify-between px-5 pb-1 pt-4">
              <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
                aria-label={t("common.close")}
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 pt-3">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
