import { Navigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext.jsx"
import { Spinner } from "./ui/Primitives.jsx"

// `roles` is optional — omit it for "any authenticated user," pass e.g.
// `["admin"]` or `["farmer"]` to gate a role-specific page. One component
// covers every case rather than a near-duplicate wrapper per role.
export function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[var(--color-bg-primary)]">
        <Spinner size={24} className="text-[var(--color-brand-500)]" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />
  return children
}
