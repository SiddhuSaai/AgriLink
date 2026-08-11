import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { dashboard } from "../controllers/stats.controller.js"

const router = Router()
router.get("/dashboard", requireAuth, requireRole("farmer", "buyer"), dashboard)

export default router
