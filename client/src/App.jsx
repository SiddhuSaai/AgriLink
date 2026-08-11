import { Routes, Route, Link } from "react-router-dom"
import { useAuth } from "./context/AuthContext.jsx"
import { Landing } from "./pages/Landing.jsx"
import { Auth } from "./pages/Auth.jsx"
import { Marketplace } from "./pages/Marketplace.jsx"
import { ProductDetail } from "./pages/ProductDetail.jsx"
import { Cart } from "./pages/Cart.jsx"
import { Checkout } from "./pages/Checkout.jsx"
import { Orders } from "./pages/Orders.jsx"
import { MyProducts } from "./pages/MyProducts.jsx"
import { FarmerOrders } from "./pages/FarmerOrders.jsx"
import { FarmerDashboard } from "./pages/FarmerDashboard.jsx"
import { AdminDashboard } from "./pages/AdminDashboard.jsx"
import { AdminFarmers } from "./pages/AdminFarmers.jsx"
import { AdminProducts } from "./pages/AdminProducts.jsx"
import { Assistant } from "./pages/Assistant.jsx"
import { SearchPlayground } from "./pages/SearchPlayground.jsx"
import { Settings } from "./pages/Settings.jsx"
import { ProtectedRoute } from "./components/ProtectedRoute.jsx"
import { buttonClass } from "./components/ui/Primitives.jsx"

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--color-bg-primary)] px-4 text-center">
      <div>
        <p className="text-sm font-medium text-[var(--color-brand-400)]">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-[var(--color-text-primary)]">Page not found</h1>
        <Link to="/" className={`${buttonClass("primary", "md")} mt-6`}>
          Back home
        </Link>
      </div>
    </div>
  )
}

// "/app" is each role's first nav item (see AppShell's NAV_ITEMS_BY_ROLE) —
// one URL, three different home pages depending on who's looking at it.
function Home() {
  const { user } = useAuth()
  if (user?.role === "farmer") return <FarmerDashboard />
  if (user?.role === "admin") return <AdminDashboard />
  return <Marketplace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />

      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/products/:id"
        element={
          <ProtectedRoute>
            <ProductDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/assistant"
        element={
          <ProtectedRoute>
            <Assistant />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/search"
        element={
          <ProtectedRoute>
            <SearchPlayground />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/settings"
        element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        }
      />

      {/* Buyer-only */}
      <Route
        path="/app/cart"
        element={
          <ProtectedRoute roles={["buyer"]}>
            <Cart />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/checkout"
        element={
          <ProtectedRoute roles={["buyer"]}>
            <Checkout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/orders"
        element={
          <ProtectedRoute roles={["buyer"]}>
            <Orders />
          </ProtectedRoute>
        }
      />

      {/* Farmer-only */}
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

      {/* Admin-only */}
      <Route
        path="/app/admin/farmers"
        element={
          <ProtectedRoute roles={["admin"]}>
            <AdminFarmers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/admin/products"
        element={
          <ProtectedRoute roles={["admin"]}>
            <AdminProducts />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
