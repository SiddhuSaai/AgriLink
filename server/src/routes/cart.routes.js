import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { getCart, addItem, updateItem, removeItem, clearCart, applyCoupon, removeCoupon } from "../controllers/cart.controller.js"

const router = Router()
router.use(requireAuth, requireRole("buyer"))

router.get("/", getCart)
router.post("/items", addItem)
// A cart line is identified by (product, variant) — the same product can
// legitimately appear twice at different pack sizes, so the product id alone
// isn't a unique key for the line being edited.
router.put("/items/:productId/:variantId", updateItem)
router.delete("/items/:productId/:variantId", removeItem)
router.delete("/", clearCart)

router.post("/coupon", applyCoupon)
router.delete("/coupon", removeCoupon)

export default router
