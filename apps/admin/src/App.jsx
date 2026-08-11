import { Routes, Route, Link } from "react-router-dom"
import { ProtectedRoute } from "@shared/components/ProtectedRoute.jsx"
import { NavConfigProvider } from "@shared/context/NavConfigContext.jsx"
import { buttonClass } from "@shared/components/ui/Primitives.jsx"
import { useT } from "@shared/i18n/index.js"
import { Landing } from "./pages/Landing.jsx"
import { Auth } from "./pages/Auth.jsx"
import { AdminDashboard } from "./pages/AdminDashboard.jsx"
import { AdminFarmers } from "./pages/AdminFarmers.jsx"
import { AdminProducts } from "./pages/AdminProducts.jsx"
import { AdminKnowledge } from "./pages/AdminKnowledge.jsx"
import { AdminCategories } from "./pages/AdminCategories.jsx"
import { AdminBanners } from "./pages/AdminBanners.jsx"
import { AdminCoupons } from "./pages/AdminCoupons.jsx"
import { NAV_ITEMS, SECONDARY_ITEMS } from "./nav.js"

function NotFound() {
  const { t } = useT()

  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--color-bg-primary)] px-4 text-center">
      <div>
        <p className="text-sm font-medium text-[var(--color-brand-400)]">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-[var(--color-text-primary)]">{t("common.pageNotFound")}</h1>
        <Link to="/" className={`${buttonClass("primary", "md")} mt-6`}>
          {t("common.backHome")}
        </Link>
      </div>
    </div>
  )
}

export default function App() {
  // The sidebar badge is the one piece of nav chrome that isn't a nav item, so
  // it's resolved here rather than in nav.js alongside the labelKeys.
  const { t } = useT()

  return (
    <NavConfigProvider navItems={NAV_ITEMS} secondaryItems={SECONDARY_ITEMS} badge={t("admin.badge")} settingsPath={null}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth />} />

        <Route
          path="/app"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/farmers"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminFarmers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/products"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminProducts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/categories"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminCategories />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/banners"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminBanners />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/coupons"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminCoupons />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/knowledge"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminKnowledge />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </NavConfigProvider>
  )
}
