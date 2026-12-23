import path from "node:path";
import { PDFParse } from "pdf-parse";
import { AppError } from "../utils/app-error.js";

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

export function chunkText(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const cleanedText = text.replace(/\s+/g, " ").trim();
  if (!cleanedText) return [];
  if (overlap >= chunkSize) {
    throw new RangeError("Chunk overlap must be smaller than the chunk size.");
  }

  const chunks = [];
  let start = 0;

  while (start < cleanedText.length) {
    let end = Math.min(start + chunkSize, cleanedText.length);
    if (end < cleanedText.length) {
      const boundary = cleanedText.lastIndexOf(" ", end);
      if (boundary > start + chunkSize * 0.6) end = boundary;
    }

    const chunk = cleanedText.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= cleanedText.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

function safeFileName(originalName) {
  return path.basename(originalName).replace(/[^\p{L}\p{N}._ -]/gu, "_").trim();
}

async function extractPdfPages(buffer) {
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new AppError(400, "This file does not appear to be a valid PDF.", "INVALID_PDF");
  }

  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const pages = Array.isArray(result.pages)
      ? result.pages
          .map((page, index) => ({
            pageNumber: Number(page.num ?? page.number ?? page.pageNumber ?? index + 1),
            text: typeof page.text === "string" ? page.text : "",
          }))
          .filter((page) => page.text.trim() && Number.isInteger(page.pageNumber) && page.pageNumber > 0)
      : [];

    if (pages.length) return pages;
    return result.text?.trim() ? [{ pageNumber: 1, text: result.text }] : [];
  } catch (error) {
    console.error("PDF text extraction failed:", error.message);
    throw new AppError(400, "The PDF could not be read. Check that it is not damaged or password-protected.", "PDF_EXTRACTION_FAILED");
  } finally {
    await parser.destroy();
  }
}

export async function extractDocument(file) {
  const fileName = safeFileName(file.originalname);
  const extension = path.extname(fileName).toLowerCase();
  let pages;

  if (extension === ".pdf") {
    pages = await extractPdfPages(file.buffer);
  } else if (extension === ".txt") {
    if (file.buffer.includes(0)) {
      throw new AppError(400, `${fileName} is not a valid text file.`, "INVALID_TEXT_FILE");
    }
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer).replace(/^\uFEFF/, "");
    } catch {
      throw new AppError(400, `${fileName} is not valid UTF-8 text.`, "INVALID_TEXT_ENCODING");
    }
    pages = text.trim() ? [{ text }] : [];
  } else {
    throw new AppError(400, "Only PDF and TXT documents are supported.", "INVALID_FILE_TYPE");
  }

  const chunks = pages.flatMap((page) =>
    chunkText(page.text).map((text) => ({
      text,
      fileName,
      ...(page.pageNumber ? { pageNumber: page.pageNumber } : {}),
    })),
  );

  if (!chunks.length) {
    throw new AppError(400, `${fileName} contains no extractable text.`, "EMPTY_DOCUMENT");
  }

  return { fileName, chunks };
}
