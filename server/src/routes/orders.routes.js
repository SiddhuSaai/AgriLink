import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { checkout, listMine, updateStatus } from "../controllers/orders.controller.js"

const router = Router()
router.use(requireAuth, requireRole("farmer", "buyer"))

router.get("/", listMine)
router.post("/checkout", requireRole("buyer"), checkout)
router.put("/:id/status", requireRole("farmer"), updateStatus)

export default router
