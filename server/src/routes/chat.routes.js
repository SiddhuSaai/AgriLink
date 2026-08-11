import { Router } from "express"
import { requireAuth } from "../middleware/auth.js"
import { listConversations, getMessages, updateConversation, deleteConversation, sendMessage } from "../controllers/chat.controller.js"

const router = Router()
router.use(requireAuth)

router.get("/conversations", listConversations)
router.get("/conversations/:id/messages", getMessages)
router.put("/conversations/:id", updateConversation)
router.delete("/conversations/:id", deleteConversation)
router.post("/message", sendMessage)

export default router
