import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import { getEnv, validateEnv } from "./config/env.js";
import { connectDB } from "./db/connection.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

import authRoutes from "./routes/auth.routes.js";
import businessRoutes from "./routes/business.routes.js";
import catalogRoutes from "./routes/catalog.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import knowledgeRoutes from "./routes/knowledge.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import internalRoutes from "./routes/internal.routes.js";

validateEnv();
const env = getEnv();

const app = express();

// Security & middleware
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
if (env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

// Rate limiting
app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: "RATE_LIMIT", message: "Too many requests. Please slow down." },
    },
  })
);

// Health check
app.get("/health", (_req, res) => {
  res.json({
    success: true,
    service: "stocksense-backend-express",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

// Mount API routers
app.use("/api/auth", authRoutes);
app.use("/api", businessRoutes);
app.use("/api", catalogRoutes);
app.use("/api", inventoryRoutes);
app.use("/api", analyticsRoutes);
app.use("/api/knowledge", knowledgeRoutes);
app.use("/api/ai", aiRoutes);

// Private FastAPI -> Express tool execution endpoints
app.use("/api/internal", internalRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.warn(`[Startup] MongoDB not connected yet: ${err.message}`);
  }
  app.listen(env.PORT, () => {
    console.log(`[StockSense Express API] Listening on http://localhost:${env.PORT}`);
  });
}

if (process.env.NODE_ENV !== "test") {
  start();
}

export default app;
