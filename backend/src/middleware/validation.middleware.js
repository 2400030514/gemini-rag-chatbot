import { AppError } from "../utils/app-error.js";

export function validateChatRequest(request, _response, next) {
  const { question, mode, history } = request.body ?? {};

  if (typeof question !== "string" || !question.trim() || question.length > 4000) {
    return next(new AppError(400, "Enter a question of 1–4000 characters.", "INVALID_QUESTION"));
  }

  if (mode !== "general" && mode !== "documents") {
    return next(new AppError(400, "Choose general chat or document chat.", "INVALID_CHAT_MODE"));
  }

  if (history !== undefined && !Array.isArray(history)) {
    return next(new AppError(400, "Chat history must be a list of messages.", "INVALID_HISTORY"));
  }

  if (history && history.length > 12) {
    return next(new AppError(400, "Keep chat history to the most recent 12 messages.", "INVALID_HISTORY"));
  }

  if (history?.some((message) =>
    !message ||
    !["user", "assistant"].includes(message.role) ||
    typeof message.content !== "string" ||
    message.content.length > 8000
  )) {
    return next(new AppError(400, "Chat history contains an invalid message.", "INVALID_HISTORY"));
  }

  request.chatInput = {
    question: question.trim(),
    mode,
    history: history || [],
  };
  next();
}
