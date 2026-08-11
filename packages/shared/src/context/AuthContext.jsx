import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { api, getToken, setToken } from "../lib/api.js"
import { clearCache } from "../lib/queryCache.js"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!getToken()) {
      setLoading(false)
      return
    }
    api
      .get("/auth/me")
      .then(({ user }) => setUser(user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  // Step 1 of the phone/OTP flow — tells the caller whether to render a
  // "log in" OTP screen, a "create account" (name + OTP) screen, or an error
  // if the number is already registered under a different role/app.
  const checkPhone = useCallback(async (phone, role) => {
    return api.post("/auth/check-phone", { phone, role })
  }, [])

  // Every identity change purges the entire query cache, in both directions.
  //
  // On LOGOUT this is a correctness requirement, not housekeeping: the cache
  // is a module-level Map that outlives every component, so without this the
  // next person to log in on the same browser — a second judge at the same
  // laptop, a farmer after a buyer on a shared phone — would be handed the
  // previous user's cart, orders, addresses and admin lists. Marking entries
  // stale would not be enough, because stale-while-revalidate renders the
  // stale value first, on screen, to the wrong person.
  //
  // On LOGIN it matters for a subtler reason: the buyer storefront is browsable
  // logged-out, so by the time someone signs in the cache is already full of
  // anonymous responses. Those were fetched with no Authorization header and
  // can legitimately differ once the request is authenticated.
  const startSession = useCallback((token, nextUser) => {
    clearCache()
    setToken(token)
    setUser(nextUser)
  }, [])

  const login = useCallback(
    async (phone, otp) => {
      const { token, user } = await api.post("/auth/login", { phone, otp })
      startSession(token, user)
    },
    [startSession]
  )

  const register = useCallback(
    async (phone, name, role, otp) => {
      const { token, user } = await api.post("/auth/register", { phone, name, role, otp })
      startSession(token, user)
    },
    [startSession]
  )

  // Admin-only path — email+password, unchanged from the original chassis.
  const loginAdmin = useCallback(
    async (email, password) => {
      const { token, user } = await api.post("/auth/login", { email, password })
      startSession(token, user)
    },
    [startSession]
  )

  const logout = useCallback(() => {
    // refetch:false — the user is on their way out and ProtectedRoute is about
    // to unmount these pages, so refilling every purged entry would only
    // produce a burst of 401s.
    clearCache({ refetch: false })
    setToken(null)
    setUser(null)
  }, [])

  // Lets a profile edit (rename, etc.) update the session's user object
  // without a full re-fetch — call after any PUT /auth/me succeeds.
  const updateUser = useCallback((patch) => {
    setUser((u) => (u ? { ...u, ...patch } : u))
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, checkPhone, login, register, loginAdmin, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
