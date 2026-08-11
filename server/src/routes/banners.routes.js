import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { upload } from "../middleware/upload.js"
import { list, getImage, adminList, create, update, remove } from "../controllers/banners.controller.js"

const router = Router()

// Public reads: the buyer storefront's hero carousel, logged in or not.
// Order matters — /images/:fileId must precede any /:id route.
router.get("/", list)
router.get("/images/:fileId", getImage)

// Writes are admin-only — a banner promotes across the whole marketplace, not
// a single seller's own listings, so it's curated centrally like Categories
// and the Farming Assistant's knowledge base.
router.get("/admin", requireAuth, requireRole("admin"), adminList)
router.post("/", requireAuth, requireRole("admin"), upload.single("image"), create)
router.put("/:id", requireAuth, requireRole("admin"), upload.single("image"), update)
router.delete("/:id", requireAuth, requireRole("admin"), remove)

export default router
