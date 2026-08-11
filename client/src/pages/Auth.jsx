import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { Sprout, ArrowRight, Tractor, ShoppingBasket } from "lucide-react"
import { useAuth } from "../context/AuthContext.jsx"
import { Button, Input } from "../components/ui/Primitives.jsx"
import { fadeUp } from "../lib/animations.js"

const ROLES = [
  { value: "buyer", label: "Buyer", description: "Browse & order fresh produce", icon: ShoppingBasket },
  { value: "farmer", label: "Farmer", description: "List & sell your harvest", icon: Tractor },
]

export function Auth({ mode }) {
  const isLogin = mode === "login"
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "buyer" })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      if (isLogin) await login(form.email, form.password)
      else await register(form.name, form.email, form.password, form.role)
      navigate("/app")
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[var(--color-bg-primary)] px-4 py-12">
      <div className="dot-grid-bg" aria-hidden="true" />
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="relative w-full max-w-sm">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2 font-semibold text-[var(--color-text-primary)]">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
            <Sprout size={16} />
          </span>
          AgriLink
        </Link>

        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            {isLogin ? "Log in to your marketplace account." : "Takes about ten seconds."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!isLogin && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">I am a...</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ROLES.map((r) => (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, role: r.value }))}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-center transition-colors ${
                          form.role === r.value
                            ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10 text-[var(--color-text-primary)]"
                            : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]"
                        }`}
                      >
                        <r.icon size={18} />
                        <span className="text-sm font-medium">{r.label}</span>
                        <span className="text-[11px] text-[var(--color-text-muted)]">{r.description}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Name</label>
                  <Input name="name" value={form.name} onChange={handleChange} required placeholder="Ada Lovelace" />
                </div>
              </>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Email</label>
              <Input type="email" name="email" value={form.email} onChange={handleChange} required placeholder="you@example.com" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Password</label>
              <Input type="password" name="password" value={form.password} onChange={handleChange} required minLength={8} placeholder="••••••••" />
            </div>

            {error && <p className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

            <Button type="submit" loading={loading} className="w-full">
              {isLogin ? "Log in" : "Create account"} {!loading && <ArrowRight size={16} />}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--color-text-muted)]">
            {isLogin ? "New here?" : "Already have an account?"}{" "}
            <Link to={isLogin ? "/register" : "/login"} className="font-medium text-[var(--color-brand-400)] hover:underline">
              {isLogin ? "Create an account" : "Log in"}
            </Link>
          </p>
        </div>

        {isLogin && (
          <p className="mt-4 text-center text-xs text-[var(--color-text-muted)]">
            Demo: farmer1@agrilink.dev or buyer1@agrilink.dev / password123 (after{" "}
            <code className="text-[var(--color-text-secondary)]">npm run seed</code>)
          </p>
        )}
      </motion.div>
    </div>
  )
}
