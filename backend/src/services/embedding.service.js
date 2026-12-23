import { embedText } from "./gemini.service.js";

const MAX_CONCURRENT_REQUESTS = 4;

async function mapWithConcurrency(items, concurrency, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await callback(items[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

export function embedDocuments(chunks) {
  // Gemini's retrieval format uses a document title and text for each indexed chunk.
  return mapWithConcurrency(chunks, MAX_CONCURRENT_REQUESTS, (chunk) =>
    embedText(`title: ${chunk.fileName} | text: ${chunk.text}`),
  );
}

export function embedQuestion(question) {
  // Use the matching question-answering task prefix for asymmetric retrieval.
  return embedText(`task: question answering | query: ${question}`);
}
