import { Routes, Route, Link, Navigate } from "react-router-dom"
import { ProtectedRoute } from "@shared/components/ProtectedRoute.jsx"
import { buttonClass } from "@shared/components/ui/Primitives.jsx"
import { useT } from "@shared/i18n/index.js"
import { Auth } from "./pages/Auth.jsx"
import { Marketplace } from "./pages/Marketplace.jsx"
import { ProductDetail } from "./pages/ProductDetail.jsx"
import { Cart } from "./pages/Cart.jsx"
import { Checkout } from "./pages/Checkout.jsx"
import { Orders } from "./pages/Orders.jsx"
import { Profile } from "./pages/Profile.jsx"

function NotFound() {
  const { t } = useT()
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--color-bg-primary)] px-4 text-center">
      <div>
        {/* "404" is the HTTP status, not copy — it reads the same in every
            language and is what a user searching for help will type. */}
        <p className="text-sm font-medium text-[var(--color-brand-400)]">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-[var(--color-text-primary)]">{t("common.pageNotFound")}</h1>
        <Link to="/" className={`${buttonClass("primary", "md")} mt-6`}>
          {t("common.backHome")}
        </Link>
      </div>
    </div>
  )
}

// No separate marketing landing page — "/" IS the marketplace, publicly
// browsable, exactly like a real store. Only account-specific actions (cart,
// checkout, orders, offers, reviews, profile) require login, gated at the
// moment they're used rather than behind a route wall. See CLAUDE.md "Buyer
// storefront redesign" for the full rationale.
//
// No NavConfigProvider here (unlike farmer/admin) — every page in this app
// uses StoreShell, not the shared AppShell, so there's no sidebar nav config
// left to supply. See CLAUDE.md — Assistant/Search Playground were also cut
// for buyers, which was the last thing still routing through AppShell here.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Marketplace />} />
      <Route path="/products/:id" element={<ProductDetail />} />

      {/* Same screen for both — phone/OTP figures out login vs. register itself. */}
      <Route path="/login" element={<Auth />} />
      <Route path="/register" element={<Auth />} />

      <Route
        path="/cart"
        element={
          <ProtectedRoute roles={["buyer"]} homePath="/">
            <Cart />
          </ProtectedRoute>
        }
      />
      <Route
        path="/checkout"
        element={
          <ProtectedRoute roles={["buyer"]} homePath="/">
            <Checkout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/orders"
        element={
          <ProtectedRoute roles={["buyer"]} homePath="/">
            <Orders />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute roles={["buyer"]} homePath="/">
            <Profile />
          </ProtectedRoute>
        }
      />
      {/* Old route name — redirect rather than 404 for anyone with a stale link. */}
      <Route path="/settings" element={<Navigate to="/profile" replace />} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
