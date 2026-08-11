export const API_URL = import.meta.env.VITE_API_URL || ""

export function getToken() {
  return localStorage.getItem("token")
}

export function setToken(token) {
  if (token) localStorage.setItem("token", token)
  else localStorage.removeItem("token")
}

// The active UI language, stamped on every request as Accept-Language so the
// server can localise the prose it generates itself — validation errors, the
// Fair Price Negotiator's reasoning, OTP/auth messages. Those strings are
// composed server-side from live numbers, so they can't be pre-translated
// into the client's locale files.
//
// Seeded straight from localStorage at module load rather than waiting for
// I18nProvider's effect: AuthContext fires GET /auth/me during the very first
// render pass, before any effect has run, and that request would otherwise go
// out unlabelled and come back in English.
let currentLanguage = (typeof localStorage !== "undefined" && localStorage.getItem("agrilink.lang")) || "en"

export function setApiLanguage(lang) {
  if (lang) currentLanguage = lang
}

export function getApiLanguage() {
  return currentLanguage
}

async function request(path, { method = "GET", body, isForm = false } = {}) {
  const token = getToken()
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Accept-Language": currentLanguage,
    },
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return null

  const contentType = res.headers.get("content-type") || ""
  const data = contentType.includes("application/json") ? await res.json() : await res.text()

  if (!res.ok) throw new Error((data && data.error) || `Request failed: ${res.status}`)
  return data
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: "POST", body }),
  postForm: (path, formData) => request(path, { method: "POST", body: formData, isForm: true }),
  put: (path, body) => request(path, { method: "PUT", body }),
  putForm: (path, formData) => request(path, { method: "PUT", body: formData, isForm: true }),
  del: (path) => request(path, { method: "DELETE" }),
}
