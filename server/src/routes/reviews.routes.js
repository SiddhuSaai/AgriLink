import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { listForProduct, create, remove } from "../controllers/reviews.controller.js"

const router = Router()

router.get("/product/:productId", listForProduct)
router.post("/", requireAuth, requireRole("buyer"), create)
router.delete("/:id", requireAuth, requireRole("buyer"), remove)

export default router
