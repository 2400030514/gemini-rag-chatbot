import { config } from "../config/env.js";
import { checkChromaConnection } from "../services/chroma.service.js";
import { generateText } from "../services/gemini.service.js";

export async function getHealth(_request, response) {
  let chroma = "available";
  try {
    await checkChromaConnection();
  } catch {
    chroma = "unavailable";
  }

  response.json({
    status: chroma === "available" ? "ok" : "degraded",
    gemini: config.geminiApiKey && config.geminiApiKey !== "your_gemini_api_key_here"
      ? "configured"
      : "missing_api_key",
    chroma,
  });
}

export async function checkGemini(_request, response) {
  const reply = await generateText({
    systemInstruction: "Reply with only the word OK.",
    input: "Connection test",
  });
  response.json({ status: "ok", model: config.chatModel, reply });
}
