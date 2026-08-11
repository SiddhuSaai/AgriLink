import { Router } from "express"
import { requireAuthFromQuery } from "../middleware/auth.js"
import { registerLiveClient, unregisterLiveClient } from "../lib/events.js"

const router = Router()

// GET not POST, and auth via ?token= — native EventSource can only do GET
// and can't set an Authorization header.
router.get("/feed", requireAuthFromQuery, (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  })
  res.write(": connected\n\n")

  res.userId = req.userId
  registerLiveClient(res)

  const heartbeat = setInterval(() => res.write(": ping\n\n"), 25000)

  req.on("close", () => {
    clearInterval(heartbeat)
    unregisterLiveClient(res)
  })
})

export default router
