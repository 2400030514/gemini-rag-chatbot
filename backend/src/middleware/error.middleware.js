import multer from "multer";
import { AppError } from "../utils/app-error.js";

export function errorHandler(error, _request, response, _next) {
  if (error.type === "entity.parse.failed") {
    return response.status(400).json({ error: "Request body must be valid JSON.", code: "INVALID_JSON" });
  }
  if (error.type === "entity.too.large") {
    return response.status(413).json({ error: "Request body is too large.", code: "REQUEST_TOO_LARGE" });
  }

  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Each file must be 10 MB or smaller."
      : error.code === "LIMIT_FILE_COUNT"
        ? "Upload no more than 5 files at a time."
        : "The uploaded files could not be accepted.";

    return response.status(400).json({ error: message, code: error.code });
  }

  if (error instanceof AppError) {
    return response.status(error.statusCode).json({
      error: error.message,
      code: error.code,
    });
  }

  console.error("Unhandled request error:", error);
  return response.status(500).json({
    error: "Something went wrong. Please try again.",
    code: "INTERNAL_SERVER_ERROR",
  });
}

export function notFoundHandler(_request, response) {
  response.status(404).json({ error: "API route not found.", code: "NOT_FOUND" });
}
