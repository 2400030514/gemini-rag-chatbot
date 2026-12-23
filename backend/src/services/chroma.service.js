import { ChromaClient } from "chromadb";
import { config } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const client = new ChromaClient({
  host: config.chroma.host,
  port: config.chroma.port,
  ssl: config.chroma.ssl,
});

let collectionPromise;

export async function getCollection() {
  try {
    collectionPromise ??= client.getOrCreateCollection({
      name: config.chroma.collection,
      metadata: { "hnsw:space": "cosine" },
      embeddingFunction: null,
    });
    return await collectionPromise;
  } catch (error) {
    collectionPromise = undefined;
    console.error("ChromaDB connection failed:", error.message);
    throw new AppError(503, "Could not connect to ChromaDB. Start Chroma and try again.", "CHROMA_UNAVAILABLE");
  }
}

export async function checkChromaConnection() {
  await client.listCollections();
  return true;
}
