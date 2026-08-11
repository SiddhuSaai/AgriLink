import { env } from "./config/env.js"
import { connectDB } from "./config/db.js"
import { createApp } from "./app.js"
import { initChangeStream } from "./lib/events.js"

// Last line of defense: Node kills the whole process on an unhandled
// rejection by default. Every request-scoped rejection should already be
// caught (express-async-errors for request handlers, explicit .catch on
// fire-and-forget background work like document ingestion) — this exists so
// a gap in that coverage degrades to a logged error instead of taking down
// every other user's in-flight request along with it.
process.on("unhandledRejection", (err) => {
  console.error("[unhandled rejection]", err)
})

async function main() {
  await connectDB()
  initChangeStream()

  const app = createApp()
  app.listen(env.port, () => {
    console.log(`[server] listening on http://localhost:${env.port}`)
  })
}

main().catch((err) => {
  console.error("[server] failed to start:", err.message)
  process.exit(1)
})
