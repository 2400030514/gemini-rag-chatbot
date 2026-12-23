import { GoogleGenAI } from "@google/genai";
import { config } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

let client;

function geminiRequestError(error) {
  const status = Number(error.status ?? error.statusCode);
  console.error("Gemini API request failed:", error);

  if (status === 401 || status === 403) {
    return new AppError(502, "Gemini rejected the credentials or model access. Check GEMINI_API_KEY and model availability.", "GEMINI_AUTH_FAILED");
  }
  if (status === 429) {
    return new AppError(503, "Gemini rate limit or quota reached. Wait briefly and try again.", "GEMINI_RATE_LIMITED");
  }

  return new AppError(502, "Gemini API request failed. Check the configured model and try again.", "GEMINI_REQUEST_FAILED");
}

function getClient() {
  if (
    !config.geminiApiKey ||
    config.geminiApiKey === "your_gemini_api_key_here"
  ) {
    throw new AppError(503, "Gemini is not configured. Add GEMINI_API_KEY to backend/.env.", "GEMINI_NOT_CONFIGURED");
  }

  client ??= new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

export async function embedText(text) {
  let response;
  try {
    response = await getClient().models.embedContent({
      model: config.embeddingModel,
      contents: text,
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw geminiRequestError(error);
  }
  const values = response.embeddings?.[0]?.values;

  if (!values?.length || values.some((value) => !Number.isFinite(value))) {
    throw new AppError(502, "Gemini returned an invalid embedding.", "INVALID_EMBEDDING");
  }

  return values;
}

export async function generateText({ systemInstruction, input }) {
  let response;
  try {
    response = await getClient().interactions.create({
      model: config.chatModel,
      system_instruction: systemInstruction,
      input,
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw geminiRequestError(error);
  }

  if (typeof response.output_text !== "string" || !response.output_text.trim()) {
    throw new AppError(502, "Gemini returned an empty answer.", "EMPTY_GEMINI_RESPONSE");
  }

  return response.output_text.trim();
}
