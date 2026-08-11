import { Router } from "express"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { upload } from "../middleware/upload.js"
import { createFromUpload, createFromText, list, update, getFile, remove } from "../controllers/documents.controller.js"

const router = Router()
router.use(requireAuth)

// This collection now backs the shared Farming Assistant knowledge base
// (see CLAUDE.md "AI features") — every user's retrieval draws from the same
// corpus, so writes are admin-only to keep it trustworthy. Reads stay open;
// nothing in here is sensitive.
router.post("/", requireRole("admin"), upload.single("file"), createFromUpload)
router.post("/text", requireRole("admin"), createFromText)
router.get("/", list)
router.get("/:id/file", getFile)
router.put("/:id", requireRole("admin"), update)
router.delete("/:id", requireRole("admin"), remove)

export default router
