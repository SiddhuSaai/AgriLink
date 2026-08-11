import "dotenv/config"

function required(name) {
  const value = process.env[name]
  if (!value) {
    throw new Error(
      `Missing required env var ${name}. Copy server/.env.example to server/.env and fill it in.`
    )
  }
  return value
}

function bool(name, fallback) {
  const raw = process.env[name]
  if (raw === undefined || raw === "") return fallback
  return raw !== "false" && raw !== "0"
}

// Three separate frontend apps (farmer/buyer/admin), one shared backend —
// CLIENT_ORIGIN is comma-separated so all three (dev ports or prod Vercel
// domains) can hit the same API. Defaults cover the three local dev ports.
const DEFAULT_CLIENT_ORIGINS = "http://localhost:5173,http://localhost:5174,http://localhost:5175"

export const env = {
  port: Number(process.env.PORT) || 4000,
  clientOrigins: (process.env.CLIENT_ORIGIN || DEFAULT_CLIENT_ORIGINS)
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  mongoUri: required("MONGODB_URI"),
  jwtSecret: required("JWT_SECRET"),

  // Read by scripts/bootstrapAdmin.js only — the API never self-registers an
  // admin, so these are deliberately not required for the server to boot.
  adminEmail: process.env.ADMIN_EMAIL || "",
  adminName: process.env.ADMIN_NAME || "Platform Admin",
  adminPassword: process.env.ADMIN_PASSWORD || "",

  // OTP is issued and verified against a real, TTL-expiring MongoDB record
  // (see models/OtpToken.js) rather than compared to a constant in source.
  // Demo mode fixes the code and returns it to the client so a tester is
  // never stuck without an SMS provider; turning it off generates a genuinely
  // random code that only appears in the server log — which is exactly the
  // seam a real Twilio/MSG91 send() would slot into.
  otpDemoMode: bool("OTP_DEMO_MODE", true),
  otpDemoCode: process.env.OTP_DEMO_CODE || "123456",
  otpTtlSeconds: Number(process.env.OTP_TTL_SECONDS) || 300,

  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.0-flash",

  // "local" (default, zero-key, @xenova/transformers, 384 dims) or "gemini"
  // (text-embedding-004, 768 dims). Changing this after documents already
  // exist means re-embedding everything AND recreating the vector index with
  // matching numDimensions — the two aren't interchangeable mid-dataset.
  embeddingProvider: process.env.EMBEDDING_PROVIDER || "local",
}

export const EMBEDDING_DIMENSIONS = { local: 384, gemini: 768 }
