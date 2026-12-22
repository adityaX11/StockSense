import mongoose from "mongoose";

const businessSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    industry: {
      type: String,
      trim: true,
      default: "Retail & Wholesale",
    },
    settings: {
      currency: { type: String, default: "USD" },
      timezone: { type: String, default: "UTC" },
      lowStockThreshold: { type: Number, default: 10 },
      expiryAlertDays: { type: Number, default: 30 },
      ragConfig: {
        chunkSize: { type: Number, default: 1000 },
        chunkOverlap: { type: Number, default: 150 },
        topK: { type: Number, default: 5 },
        relevanceThreshold: { type: Number, default: 0.35 },
        hybridEnabled: { type: Boolean, default: true },
        embeddingModel: {
          type: String,
          default: "sentence-transformers/all-MiniLM-L6-v2",
        },
        chunkingVersion: { type: String, default: "v1" },
      },
    },
  },
  { timestamps: true }
);

export default mongoose.models.Business ||
  mongoose.model("Business", businessSchema);
