import express from "express"
import "express-async-errors"
import cors from "cors"
import helmet from "helmet"
import morgan from "morgan"
import mongoose from "mongoose"
import { env } from "./config/env.js"
import { describeSearchIndexes } from "./lib/searchHealth.js"
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js"
import { localeMiddleware } from "./middleware/locale.js"
import authRoutes from "./routes/auth.routes.js"
import documentsRoutes from "./routes/documents.routes.js"
import chatRoutes from "./routes/chat.routes.js"
import searchRoutes from "./routes/search.routes.js"
import statsRoutes from "./routes/stats.routes.js"
import liveRoutes from "./routes/live.routes.js"
import productsRoutes from "./routes/products.routes.js"
import categoriesRoutes from "./routes/categories.routes.js"
import bannersRoutes from "./routes/banners.routes.js"
import couponsRoutes from "./routes/coupons.routes.js"
import cartRoutes from "./routes/cart.routes.js"
import addressesRoutes from "./routes/addresses.routes.js"
import ordersRoutes from "./routes/orders.routes.js"
import offersRoutes from "./routes/offers.routes.js"
import reviewsRoutes from "./routes/reviews.routes.js"
import adminRoutes from "./routes/admin.routes.js"

export function createApp() {
  const app = express()

  app.use(helmet({ crossOriginResourcePolicy: false }))
  // Three independent frontend apps share this one backend — allow-list all
  // of them rather than a single origin. No `origin` header (curl, server-to-
  // server) is allowed through since there's no cross-origin browser risk there.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientOrigins.includes(origin)) callback(null, true)
        else callback(new Error(`Origin ${origin} not allowed`))
      },
      credentials: true,
    })
  )
  app.use(morgan("dev"))
  app.use(express.json({ limit: "2mb" }))

  // Resolves Accept-Language (or ?lang= for EventSource, which can't send
  // headers) into req.lang + req.t for every route below, including the error
  // handler — so a validation failure comes back in the caller's language,
  // not English. See middleware/locale.js.
  app.use(localeMiddleware)

  // Reports what's actually true rather than a bare `{ok:true}`: whether the
  // database is connected and whether each Atlas Search index is queryable
  // yet. That last part is the difference between "search is broken" and
  // "search is still building and serving its fallback" — worth being able to
  // check in one request rather than guessing from the UI.
  app.get("/api/health", async (req, res) => {
    const dbState = mongoose.connection.readyState
    const searchIndexes = dbState === 1 ? await describeSearchIndexes().catch(() => []) : []
    res.json({
      ok: dbState === 1,
      db: ["disconnected", "connected", "connecting", "disconnecting"][dbState] ?? "unknown",
      database: mongoose.connection.name || null,
      searchIndexes,
      searchReady: searchIndexes.filter((i) => i.queryable).length,
    })
  })

  app.use("/api/auth", authRoutes)
  app.use("/api/documents", documentsRoutes)
  app.use("/api/chat", chatRoutes)
  app.use("/api/search", searchRoutes)
  app.use("/api/stats", statsRoutes)
  app.use("/api/live", liveRoutes)
  app.use("/api/products", productsRoutes)
  app.use("/api/categories", categoriesRoutes)
  app.use("/api/banners", bannersRoutes)
  app.use("/api/coupons", couponsRoutes)
  app.use("/api/cart", cartRoutes)
  app.use("/api/addresses", addressesRoutes)
  app.use("/api/orders", ordersRoutes)
  app.use("/api/offers", offersRoutes)
  app.use("/api/reviews", reviewsRoutes)
  app.use("/api/admin", adminRoutes)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
