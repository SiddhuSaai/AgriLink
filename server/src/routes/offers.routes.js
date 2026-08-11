import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { create, listMine, updateStatus } from "../controllers/offers.controller.js"

const router = Router()
router.use(requireAuth, requireRole("farmer", "buyer"))

router.get("/", listMine)
router.post("/", requireRole("buyer"), create)
router.put("/:id/status", requireRole("farmer"), updateStatus)

export default router
