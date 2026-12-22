export class AppError extends Error {
  constructor(message, statusCode = 500, code = "INTERNAL_ERROR", details = null) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Bad request", details = null) {
    super(message, 400, "BAD_REQUEST", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists", details = null) {
    super(message, 409, "CONFLICT", details);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please slow down.") {
    super(message, 429, "RATE_LIMIT_EXCEEDED");
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "External service is temporarily unavailable", details = null) {
    super(message, 503, "SERVICE_UNAVAILABLE", details);
  }
}

export function sanitizeErrorMessage(err) {
  if (err instanceof AppError) {
    return err.message;
  }
  if (err?.name === "ValidationError") {
    const msgs = Object.values(err.errors || {}).map((e) => e.message);
    return msgs.join("; ") || "Validation failed";
  }
  if (err?.name === "CastError") {
    return `Invalid identifier format for ${err.path || "field"}`;
  }
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    return `A record with that ${field} already exists`;
  }
  return "An unexpected server error occurred";
}
