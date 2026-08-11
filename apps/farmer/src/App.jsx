import { Routes, Route, Link } from "react-router-dom"
import { ProtectedRoute } from "@shared/components/ProtectedRoute.jsx"
import { NavConfigProvider } from "@shared/context/NavConfigContext.jsx"
import { Assistant } from "@shared/pages/Assistant.jsx"
import { SearchPlayground } from "@shared/pages/SearchPlayground.jsx"
import { Settings } from "@shared/pages/Settings.jsx"
import { buttonClass } from "@shared/components/ui/Primitives.jsx"
import { useT } from "@shared/i18n/index.js"
import { Landing } from "./pages/Landing.jsx"
import { Auth } from "./pages/Auth.jsx"
import { FarmerDashboard } from "./pages/FarmerDashboard.jsx"
import { MyProducts } from "./pages/MyProducts.jsx"
import { FarmerOrders } from "./pages/FarmerOrders.jsx"
import { NAV_ITEMS, SECONDARY_ITEMS } from "./nav.js"

function NotFound() {
  const { t } = useT()

  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--color-bg-primary)] px-4 text-center">
      <div>
        {/* "404" is a protocol number, not copy — the same three digits in
            every language, so it stays a literal. */}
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
  // The persona badge next to the wordmark in AppShell is rendered copy, not
  // an identifier, so it's resolved here rather than passed as a literal.
  const { t } = useT()

  return (
    <NavConfigProvider navItems={NAV_ITEMS} secondaryItems={SECONDARY_ITEMS} badge={t("farmer.badge")}>
      <Routes>
        <Route path="/" element={<Landing />} />
        {/* Same screen for both — phone/OTP figures out login vs. register itself. */}
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth />} />

        <Route
          path="/app"
          element={
            <ProtectedRoute roles={["farmer"]}>
              <FarmerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/my-products"
          element={
            <ProtectedRoute roles={["farmer"]}>
              <MyProducts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/farmer-orders"
          element={
            <ProtectedRoute roles={["farmer"]}>
              <FarmerOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/assistant"
          element={
            <ProtectedRoute roles={["farmer"]}>
              <Assistant />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/search"
          element={
            <ProtectedRoute roles={["farmer"]}>
              <SearchPlayground />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/settings"
          element={
            <ProtectedRoute roles={["farmer"]}>
              <Settings />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </NavConfigProvider>
  )
}
