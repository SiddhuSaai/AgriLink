import { AnimatePresence, motion } from "framer-motion"
import { Link } from "react-router-dom"
import { X } from "lucide-react"
import { buttonClass } from "../ui/Primitives.jsx"

export function MobileMenu({ open, onClose, links, user }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/60 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed inset-y-0 right-0 z-50 flex w-[82vw] max-w-sm flex-col gap-1 border-l border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 md:hidden"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="font-semibold text-[var(--color-text-primary)]">Menu</span>
              <button
                type="button"
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-primary)]"
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>

            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={onClose}
                className="rounded-lg px-3 py-3 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
              >
                {link.label}
              </a>
            ))}

            <div className="mt-auto flex flex-col gap-2 pt-4">
              {user ? (
                <Link to="/app" onClick={onClose} className={buttonClass("primary", "md", "w-full")}>
                  Open App
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={onClose} className={buttonClass("outline", "md", "w-full")}>
                    Log in
                  </Link>
                  <Link to="/register" onClick={onClose} className={buttonClass("primary", "md", "w-full")}>
                    Get started
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
