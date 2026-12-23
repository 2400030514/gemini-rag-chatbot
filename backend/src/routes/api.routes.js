import { Router } from "express";
import {
  getDocuments,
  postDocuments,
  removeDocument,
} from "../controllers/documents.controller.js";
import { postChatMessage } from "../controllers/chat.controller.js";
import { checkGemini, getHealth } from "../controllers/health.controller.js";
import { uploadDocuments } from "../middleware/upload.middleware.js";
import { validateChatRequest } from "../middleware/validation.middleware.js";

const router = Router();

router.get("/health", getHealth);
router.get("/health/gemini", checkGemini);
router.get("/documents", getDocuments);
router.post("/documents", uploadDocuments, postDocuments);
router.delete("/documents/:documentId", removeDocument);
router.post("/chat", validateChatRequest, postChatMessage);

export default router;
