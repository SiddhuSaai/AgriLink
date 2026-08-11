import jwt from "jsonwebtoken"
import { env } from "../config/env.js"
import { User } from "../models/User.js"

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, env.jwtSecret, { expiresIn: "7d" })
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ""
  const token = header.startsWith("Bearer ") ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: req.t("errors.auth.missingToken") })

  try {
    const payload = jwt.verify(token, env.jwtSecret)
    req.userId = payload.sub
    next()
  } catch {
    res.status(401).json({ error: req.t("errors.auth.invalidToken") })
  }
}

// Composed after requireAuth. Looks the role up from the DB on every request
// rather than trusting a JWT claim — tokens live 7 days, and a role change
// (e.g. admin verifying/demoting an account) shouldn't have to wait that long
// to take effect.
export function requireRole(...roles) {
  return async (req, res, next) => {
    const user = await User.findById(req.userId).select("role")
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: req.t("errors.auth.forbidden") })
    }
    req.userRole = user.role
    next()
  }
}

// For SSE endpoints, where EventSource can't set an Authorization header —
// token travels as a query param instead.
export function requireAuthFromQuery(req, res, next) {
  const token = req.query.token
  if (!token) return res.status(401).json({ error: req.t("errors.auth.missingToken") })
  try {
    const payload = jwt.verify(token, env.jwtSecret)
    req.userId = payload.sub
    next()
  } catch {
    res.status(401).json({ error: req.t("errors.auth.invalidToken") })
  }
}
