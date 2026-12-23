import {
  deleteDocument,
  ingestDocuments,
  listDocuments,
} from "../services/documents.service.js";

export async function postDocuments(request, response) {
  const documents = await ingestDocuments(request.files);
  response.status(201).json({ documents });
}

export async function getDocuments(_request, response) {
  response.json({ documents: await listDocuments() });
}

export async function removeDocument(request, response) {
  await deleteDocument(request.params.documentId);
  response.status(204).end();
}
