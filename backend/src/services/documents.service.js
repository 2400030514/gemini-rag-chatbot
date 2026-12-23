import { randomUUID } from "node:crypto";
import { AppError } from "../utils/app-error.js";
import { getCollection } from "./chroma.service.js";
import { embedDocuments } from "./embedding.service.js";
import { extractDocument } from "./document.service.js";

export async function ingestDocuments(files) {
  if (!files?.length) {
    throw new AppError(400, "Choose at least one PDF or TXT file to upload.", "NO_FILES");
  }

  const extracted = await Promise.all(files.map(extractDocument));
  const collection = await getCollection();
  const prepared = extracted.map((document) => ({
    ...document,
    documentId: randomUUID(),
  }));
  const documents = prepared.flatMap((document) =>
    document.chunks.map((chunk) => ({ ...chunk, documentId: document.documentId })),
  );
  const embeddings = await embedDocuments(documents);
  const uploadedAt = new Date().toISOString();

  // Store the Gemini vectors directly so Chroma never substitutes another embedder.
  await collection.add({
    ids: documents.map((document, index) => `${document.documentId}-${index}`),
    embeddings,
    documents: documents.map((document) => document.text),
    metadatas: documents.map((document, index) => ({
      documentId: document.documentId,
      fileName: document.fileName,
      chunkIndex: index,
      uploadedAt,
      ...(document.pageNumber ? { pageNumber: document.pageNumber } : {}),
    })),
  });

  return prepared.map((document, index) => ({
    id: document.documentId,
    name: document.fileName,
    chunkCount: document.chunks.length,
    uploadedAt,
    ...(files[index].size ? { size: files[index].size } : {}),
  }));
}

export async function listDocuments() {
  const collection = await getCollection();
  const result = await collection.get({ include: ["metadatas"] });
  const documents = new Map();

  for (const metadata of result.metadatas || []) {
    if (!metadata?.documentId || !metadata.fileName) continue;
    const document = documents.get(metadata.documentId) || {
      id: metadata.documentId,
      name: metadata.fileName,
      uploadedAt: metadata.uploadedAt,
      chunkCount: 0,
    };
    document.chunkCount += 1;
    documents.set(metadata.documentId, document);
  }

  return [...documents.values()].sort((first, second) =>
    second.uploadedAt.localeCompare(first.uploadedAt),
  );
}

export async function deleteDocument(documentId) {
  const collection = await getCollection();
  const existing = await collection.get({
    where: { documentId },
    limit: 1,
    include: ["metadatas"],
  });

  if (!existing.ids.length) {
    throw new AppError(404, "That document was not found.", "DOCUMENT_NOT_FOUND");
  }

  await collection.delete({ where: { documentId } });
}

