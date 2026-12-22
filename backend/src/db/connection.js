import mongoose from "mongoose";
import { getEnv, validateEnv } from "../config/env.js";

let isConnected = false;

export async function connectDB() {
  validateEnv();
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const { MONGODB_URI } = getEnv();
  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is not configured. Please set it in backend/.env."
    );
  }

  await mongoose.connect(MONGODB_URI, {
    maxPoolSize: 15,
    serverSelectionTimeoutMS: 8000,
  });
  isConnected = true;
  console.log("[MongoDB] Connected to Atlas successfully.");
  return mongoose.connection;
}

export function isValidObjectId(id) {
  return (
    mongoose.Types.ObjectId.isValid(id) &&
    String(new mongoose.Types.ObjectId(id)) === String(id)
  );
}

export function toObjectId(id) {
  if (!isValidObjectId(id)) return null;
  return new mongoose.Types.ObjectId(id);
}
