import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const chromaUrl = new URL(process.env.CHROMA_URL || "http://localhost:8000");

export const config = {
  port: Number(process.env.PORT) || 3001,
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim(),
  chatModel: process.env.GEMINI_CHAT_MODEL || "gemini-helium",
  embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-2",
  chroma: {
    host: chromaUrl.hostname,
    port: chromaUrl.port || (chromaUrl.protocol === "https:" ? "443" : "8000"),
    ssl: chromaUrl.protocol === "https:",
    collection: process.env.CHROMA_COLLECTION || "documind_documents",
  },
  ragMaxDistance: Number(process.env.RAG_MAX_DISTANCE) || 0.85,
  upload: {
    maxFiles: 5,
    maxFileSize: 10 * 1024 * 1024,
  },
};
