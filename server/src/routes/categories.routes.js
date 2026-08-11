import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { upload } from "../middleware/upload.js"
import { list, getImage, adminList, create, update, remove, seedStarter } from "../controllers/categories.controller.js"

const router = Router()

// Public reads: the buyer storefront's category rail and the seller's product
// form dropdown both need these, and a logged-out visitor browses the store.
// Order matters — /images/:fileId must precede any /:id route.
router.get("/", list)
router.get("/images/:fileId", getImage)

// Writes are admin-only. The taxonomy is shared by every seller, so it's
// curated centrally for the same reason the Farming Assistant's knowledge base
// is (see CLAUDE.md "AI features") — one source of truth, not per-user content.
router.get("/admin", requireAuth, requireRole("admin"), adminList)
router.post("/", requireAuth, requireRole("admin"), upload.single("image"), create)
router.post("/starter", requireAuth, requireRole("admin"), seedStarter)
router.put("/:id", requireAuth, requireRole("admin"), upload.single("image"), update)
router.delete("/:id", requireAuth, requireRole("admin"), remove)

export default router
