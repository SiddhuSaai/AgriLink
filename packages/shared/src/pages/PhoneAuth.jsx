import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { Sprout, X, ShieldCheck } from "lucide-react"
import { useAuth } from "../context/AuthContext.jsx"
import { useToast } from "../context/ToastContext.jsx"
import { Button, Input } from "../components/ui/Primitives.jsx"
import { LanguageSwitcher, TransText, useT } from "@shared/i18n/index.js"
import { formatPhone } from "@shared/lib/format.js"

const RESEND_SECONDS = 30

// One whole sentence per role rather than a shared template with a {role}
// slot: Tamil and Hindi inflect the role noun differently depending on where
// it lands in the clause, so interpolating a translated word into a fixed
// frame reads wrong in at least one of them. `actualRole` can only ever be
// "farmer" or "buyer" here — admin accounts carry no phone number, so this
// lookup can't surface one — but the generic key below covers it anyway.
const ROLE_MISMATCH_KEYS = {
  farmer: "auth.error.roleMismatchFarmer",
  buyer: "auth.error.roleMismatchBuyer",
}

// Shared phone+OTP auth flow used by the farmer and buyer apps (admin keeps
// its own separate email/password page — see apps/admin). Each app supplies
// only its fixed `role` and display copy; all the state-machine/validation
// logic lives here once. Two steps: phone -> (branch) -> OTP [+ name if new].
// `logo` optionally replaces the icon+wordmark mark with a custom node —
// defaults to the standard Sprout mark so buyer is unaffected.
//
// Deliberately styled after a real shopping-app login sheet (colored top
// bar + X, floating-label phone field, 6-box OTP with a resend countdown,
// disabled-until-valid CTA) rather than a generic centered auth card — this
// is the first screen most farmers/buyers ever see, so it's worth the extra
// craft. No email fallback here on purpose — that's admin-only and lives on
// a completely separate page.
export function PhoneAuth({ role, appLabel, tagline, homePath = "/app", logo }) {
  const { checkPhone, login, register } = useAuth()
  const { toast } = useToast()
  const { t } = useT()
  const navigate = useNavigate()

  const [step, setStep] = useState("phone") // "phone" | "otp"
  const [phone, setPhone] = useState("")
  const [status, setStatus] = useState(null) // "new" | "existing"
  const [name, setName] = useState("")
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [resendIn, setResendIn] = useState(RESEND_SECONDS)
  // Only populated when the server is running in demo mode (no SMS provider
  // wired up) — it echoes back the code it just issued so a tester isn't
  // stuck. With OTP_DEMO_MODE=false this stays null and no hint is rendered,
  // because there'd be nothing honest to show.
  const [devCode, setDevCode] = useState(null)

  const otpRefs = useRef([])
  const digitsOnly = phone.replace(/\D/g, "").slice(0, 10)
  const otp = otpDigits.join("")
  const phoneValid = digitsOnly.length === 10
  const otpValid = otp.length === 6 && (status !== "new" || name.trim().length > 0)

  useEffect(() => {
    if (step !== "otp") return
    setResendIn(RESEND_SECONDS)
    requestAnimationFrame(() => otpRefs.current[0]?.focus())
  }, [step])

  useEffect(() => {
    if (step !== "otp" || resendIn <= 0) return
    // Named `timer`, not `t` — `t` is the translation function in this scope
    // now, and shadowing it inside an effect is exactly the kind of thing that
    // silently compiles and then confuses the next reader.
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [step, resendIn])

  const handlePhoneSubmit = async (e) => {
    e.preventDefault()
    setError("")
    if (!phoneValid) {
      setError(t("auth.error.invalidPhone"))
      return
    }
    setLoading(true)
    try {
      const result = await checkPhone(digitsOnly, role)
      if (result.status === "role_mismatch") {
        setError(t(ROLE_MISMATCH_KEYS[result.actualRole] || "auth.error.roleMismatch"))
        return
      }
      setStatus(result.status)
      setDevCode(result.devCode ?? null)
      setStep("otp")
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Actually asks the server for a new code. The previous version only reset
  // the countdown locally, which was harmless when the OTP was a fixed
  // constant but is now a real dead end: codes are single-use and expire, so a
  // user who let one lapse would sit there re-entering a code the server has
  // already thrown away.
  const handleResend = async () => {
    setError("")
    setLoading(true)
    try {
      const result = await checkPhone(digitsOnly, role)
      setStatus(result.status)
      setDevCode(result.devCode ?? null)
      setOtpDigits(["", "", "", "", "", ""])
      setResendIn(RESEND_SECONDS)
      // Toast rather than an inline notice: "a new code was sent" is transient
      // status, and rendering it inline pushed the OTP boxes down the moment
      // the user was about to type into them.
      toast.success(t("auth.toast.codeSentTitle"), t("auth.toast.codeSentBody", { phone: formatPhone(digitsOnly) }))
      requestAnimationFrame(() => otpRefs.current[0]?.focus())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleOtpSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      if (status === "new") await register(digitsOnly, name, role, otp)
      else await login(digitsOnly, otp)
      navigate(homePath)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleEditNumber = () => {
    setStep("phone")
    setOtpDigits(["", "", "", "", "", ""])
    setError("")
  }

  const handleOtpBoxChange = (i, rawValue) => {
    const digit = rawValue.replace(/\D/g, "").slice(-1)
    setOtpDigits((prev) => {
      const next = [...prev]
      next[i] = digit
      return next
    })
    if (digit && i < 5) otpRefs.current[i + 1]?.focus()
  }

  const handleOtpKeyDown = (i, e) => {
    if (e.key === "Backspace" && !otpDigits[i] && i > 0) {
      otpRefs.current[i - 1]?.focus()
    }
  }

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6)
    if (!pasted) return
    e.preventDefault()
    const next = pasted.split("")
    while (next.length < 6) next.push("")
    setOtpDigits(next)
    otpRefs.current[Math.min(pasted.length, 5)]?.focus()
  }

  return (
    <div className="min-h-dvh bg-[var(--color-bg-primary)]">
      <div className="sticky top-0 z-10 flex h-14 items-center justify-center bg-[var(--color-brand-500)] px-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute left-3 grid h-9 w-9 place-items-center rounded-full text-[var(--color-on-brand)] hover:bg-black/10"
          aria-label={t("common.close")}
        >
          <X size={18} />
        </button>
        <span className="flex items-center gap-2 font-semibold text-[var(--color-on-brand)]">
          {logo || (
            <>
              <Sprout size={18} />
              AgriLink{appLabel && <span className="opacity-80">· {appLabel}</span>}
            </>
          )}
        </span>
      </div>

      <div className="mx-auto max-w-sm px-5 pb-10 pt-8">
        {/* Language control lives here, not on the brand bar above it, for
            contrast: LanguageSwitcher is styled for a normal page surface
            (--color-text-primary on --overlay-3), and near-white text on the
            brand green fails AA in the dark theme. Above the heading and
            outside the AnimatePresence so it stays put across both steps —
            someone who can't read the login screen has to be able to fix that
            without first guessing which button is which. */}
        <div className="mb-5 flex justify-end">
          <LanguageSwitcher />
        </div>

        <AnimatePresence mode="wait">
          {step === "phone" ? (
            <motion.form
              key="phone"
              onSubmit={handlePhoneSubmit}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">{t("auth.phone.title")}</h1>
              <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
                {tagline || t("auth.phone.subtitle")}
              </p>

              <div className="relative mt-8">
                <label className="absolute -top-2 left-3 bg-[var(--color-bg-primary)] px-1.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                  {t("auth.phone.label")}
                </label>
                <div className="flex h-14 items-center rounded-xl border-2 border-[var(--color-border)] px-3.5 transition-colors focus-within:border-[var(--color-brand-500)]">
                  <span className="text-base text-[var(--color-text-secondary)]">+91</span>
                  <span className="mx-2.5 h-5 w-px bg-[var(--color-border)]" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={digitsOnly}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t("auth.phone.placeholder")}
                    maxLength={10}
                    required
                    autoFocus
                    className="h-full flex-1 bg-transparent text-base text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-muted)]"
                  />
                </div>
              </div>

              {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

              <p className="mt-6 text-xs leading-relaxed text-[var(--color-text-muted)]">
                {t("auth.phone.terms")}
              </p>

              <Button type="submit" loading={loading} disabled={!phoneValid} className="mt-8 w-full">
                {t("common.continue")}
              </Button>
            </motion.form>
          ) : (
            <motion.form
              key="otp"
              onSubmit={handleOtpSubmit}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              {/* One key holding one whole sentence, with the number spliced
                  in as a styled node by TransText — NOT a prefix key and a
                  suffix key glued around the number. English puts the number
                  last; Hindi and Tamil put it first ("+91 … पर भेजा गया कोड
                  दर्ज करें"), and a prefix/suffix pair forces the translator to
                  leave one of them empty and cram the sentence into the other.
                  See i18n/TransText.jsx. */}
              <p className="text-sm text-[var(--color-text-secondary)]">
                <TransText
                  k={status === "new" ? "auth.otp.newAccountSentTo" : "auth.otp.sentTo"}
                  values={{
                    phone: <span className="font-medium text-[var(--color-text-primary)]">{formatPhone(digitsOnly)}</span>,
                  }}
                />{" "}
                <button type="button" onClick={handleEditNumber} className="font-medium text-[var(--color-brand-400)]">
                  {t("common.edit")}
                </button>
              </p>

              {status === "new" && (
                <div className="mt-5">
                  <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t("auth.otp.nameLabel")}
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder={t("auth.otp.namePlaceholder")}
                    autoFocus
                  />
                </div>
              )}

              <div className="mt-6 flex justify-between gap-2">
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => (otpRefs.current[i] = el)}
                    value={digit}
                    onChange={(e) => handleOtpBoxChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    onPaste={i === 0 ? handleOtpPaste : undefined}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    className="h-14 w-11 rounded-xl border-2 border-[var(--color-border)] text-center text-xl font-semibold text-[var(--color-text-primary)] outline-none transition-colors focus:border-[var(--color-brand-500)] sm:w-12"
                  />
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                {devCode ? (
                  // Same prefix/suffix split as the "sent to" line above, and
                  // for the same reason — the code keeps its own <code> element.
                  <p className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                    <ShieldCheck size={12} /> {t("auth.otp.demoHintPrefix")}{" "}
                    <code className="text-[var(--color-text-secondary)]">{devCode}</code> {t("auth.otp.demoHintSuffix")}
                  </p>
                ) : (
                  <span />
                )}
                {resendIn > 0 ? (
                  <span className="shrink-0 text-xs text-[var(--color-text-muted)]">
                    {/* mm:ss stays in Latin digits like the phone number — it's
                        a countdown the user reads at a glance, not a quantity. */}
                    {t("auth.otp.resendIn", { time: `0:${String(resendIn).padStart(2, "0")}` })}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={loading}
                    className="shrink-0 text-xs font-medium text-[var(--color-brand-400)] disabled:opacity-50"
                  >
                    {t("auth.otp.resend")}
                  </button>
                )}
              </div>

              {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

              <Button type="submit" loading={loading} disabled={!otpValid} className="mt-8 w-full">
                {t(status === "new" ? "auth.otp.createAccount" : "auth.otp.verify")}
              </Button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
