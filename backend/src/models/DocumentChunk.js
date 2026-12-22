import mongoose from "mongoose";

const documentChunkSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    pageNumber: {
      type: Number,
      default: 1,
    },
    metadata: {
      fileName: { type: String, required: true },
      fileType: { type: String, default: "" },
      heading: { type: String, default: "" },
      section: { type: String, default: "" },
    },
    embeddingModel: {
      type: String,
      required: true,
      default: "sentence-transformers/all-MiniLM-L6-v2",
    },
    chunkingVersion: {
      type: String,
      default: "v1",
    },
    documentVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    idempotencyKey: {
      type: String,
      required: true,
    },
  },
  {
    collection: "DocumentChunks",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

documentChunkSchema.index({ businessId: 1, documentId: 1, documentVersion: 1 });
documentChunkSchema.index({ idempotencyKey: 1 }, { unique: true });
documentChunkSchema.index({ businessId: 1, content: "text" });

export default mongoose.models.DocumentChunk ||
  mongoose.model("DocumentChunk", documentChunkSchema);
