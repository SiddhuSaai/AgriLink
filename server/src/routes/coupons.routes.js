import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { adminList, create, update, remove } from "../controllers/coupons.controller.js"

const router = Router()

// Every route here is admin-only, and there is deliberately no public read —
// see coupons.controller.js. Applying/removing a code from a cart is a
// buyer-facing action and lives on /api/cart instead.
router.use(requireAuth, requireRole("admin"))

router.get("/", adminList)
router.post("/", create)
router.put("/:id", update)
router.delete("/:id", remove)

export default router
