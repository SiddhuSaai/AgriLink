import { Router } from "express"
import { checkPhone, register, login, me, updateMe, deleteMe } from "../controllers/auth.controller.js"
import { requireAuth } from "../middleware/auth.js"

const router = Router()

router.post("/check-phone", checkPhone)
router.post("/register", register)
router.post("/login", login)
router.get("/me", requireAuth, me)
router.put("/me", requireAuth, updateMe)
router.delete("/me", requireAuth, deleteMe)

export default router
