import dotenv from "dotenv";

dotenv.config();

const REQUIRED = ["MONGODB_URI", "JWT_SECRET"];

export function getEnv() {
  return {
    PORT: Number(process.env.PORT || 5000),
    NODE_ENV: process.env.NODE_ENV || "development",
    CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
    MONGODB_URI: process.env.MONGODB_URI || "",
    JWT_SECRET:
      process.env.JWT_SECRET ||
      (process.env.NODE_ENV === "production"
        ? ""
        : "stocksense-dev-only-jwt-secret-change-in-env-32chars"),
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
    AI_SERVICE_URL: (process.env.AI_SERVICE_URL || "http://localhost:8000").replace(/\/+$/, ""),
    AI_SERVICE_KEY:
      process.env.AI_SERVICE_KEY ||
      (process.env.NODE_ENV === "production"
        ? ""
        : "stocksense-dev-internal-service-key-32chars"),
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "",
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || "",
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || "",
    SYNC_PROCESSING_MAX_BYTES: Number(
      process.env.SYNC_PROCESSING_MAX_BYTES || 2 * 1024 * 1024
    ),
  };
}

export function validateEnv() {
  const missing = REQUIRED.filter((k) => !process.env[k]);
  if (missing.length > 0 && process.env.NODE_ENV !== "test") {
    console.warn(`[StockSense Backend Env] Missing required variables: ${missing.join(", ")}`);
  }
  if (process.env.NODE_ENV === "production" && !process.env.AI_SERVICE_KEY) {
    console.warn(
      "[StockSense Backend Env] AI_SERVICE_KEY is not set; FastAPI service communication will be rejected."
    );
  }
}

export function hasCloudinaryConfig() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}
