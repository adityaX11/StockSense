import { ZodError } from "zod";
import { AppError, sanitizeErrorMessage } from "../lib/errors.js";

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const issues = err.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: issues[0]?.message || "Invalid request payload",
        details: issues,
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err?.name === "ValidationError" || err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: sanitizeErrorMessage(err),
      },
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      error: {
        code: "CONFLICT",
        message: sanitizeErrorMessage(err),
      },
    });
  }

  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      error: {
        code: "FILE_TOO_LARGE",
        message: "Uploaded file exceeds maximum allowed size (15 MB).",
      },
    });
  }

  console.error("[Express Error]", err);
  return res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message:
        process.env.NODE_ENV === "development"
          ? err?.message || "Internal server error"
          : "An unexpected server error occurred",
    },
  });
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    },
  });
}
