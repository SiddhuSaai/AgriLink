import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { list, create, update, setDefault, remove } from "../controllers/addresses.controller.js"

const router = Router()
router.use(requireAuth, requireRole("buyer"))

router.get("/", list)
router.post("/", create)
router.put("/:id", update)
router.put("/:id/default", setDefault)
router.delete("/:id", remove)

export default router
