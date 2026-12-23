import { answerFromDocuments } from "./rag.service.js";
import { generateText } from "./gemini.service.js";

function formatHistory(history) {
  return history
    .slice(-12)
    .map((message) => `${message.role === "assistant" ? "Assistant" : "User"}: ${message.content}`)
    .join("\n");
}

export async function sendChatMessage({ question, mode, history }) {
  if (mode === "documents") {
    return answerFromDocuments(question, history);
  }

  const conversation = formatHistory(history);
  const reply = await generateText({
    systemInstruction: "You are DocuMind AI, a helpful general-purpose assistant. Answer clearly, accurately, and concisely.",
    input: `${conversation ? `Conversation:\n${conversation}\n\n` : ""}User: ${question}`,
  });

  return { reply, sources: [] };
}
