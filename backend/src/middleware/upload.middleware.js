import multer from "multer";
import path from "node:path";
import { AppError } from "../utils/app-error.js";
import { config } from "../config/env.js";

const allowedExtensions = new Set([".pdf", ".txt"]);
const allowedMimeTypes = new Set([
  "application/pdf",
  "text/plain",
  "application/octet-stream",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.upload.maxFileSize,
    files: config.upload.maxFiles,
  },
  fileFilter(_request, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(extension) || !allowedMimeTypes.has(file.mimetype)) {
      callback(new AppError(400, "Only PDF and TXT documents are supported.", "INVALID_FILE_TYPE"));
      return;
    }

    callback(null, true);
  },
});

export const uploadDocuments = upload.array("files", config.upload.maxFiles);
