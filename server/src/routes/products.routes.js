import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { upload } from "../middleware/upload.js"
import { MAX_IMAGES } from "../models/Product.js"
import { list, mine, getOne, getImage, create, update, remove } from "../controllers/products.controller.js"

const router = Router()

// Order matters: /mine and /images/:fileId must come before /:id, or Express
// would match them as a product id.
router.get("/", list)
router.get("/mine", requireAuth, requireRole("farmer"), mine)
router.get("/images/:fileId", getImage)
router.get("/:id", getOne)
router.post("/", requireAuth, requireRole("farmer"), upload.array("images", MAX_IMAGES), create)
router.put("/:id", requireAuth, requireRole("farmer"), upload.array("images", MAX_IMAGES), update)
router.delete("/:id", requireAuth, requireRole("farmer"), remove)

export default router
