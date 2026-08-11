import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { listUsers, verifyFarmer, listProducts, moderateProduct, platformStats } from "../controllers/admin.controller.js"

const router = Router()
// Every route here is admin-only — physically separate from the user-facing
// resource routers rather than the same controllers with the owner filter
// dropped, so a missed requireRole check can't leak into a shared route.
router.use(requireAuth, requireRole("admin"))

router.get("/users", listUsers)
router.put("/users/:id/verify", verifyFarmer)
router.get("/products", listProducts)
router.put("/products/:id/moderate", moderateProduct)
router.get("/stats", platformStats)

export default router
