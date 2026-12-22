import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    fileType: {
      type: String,
      enum: ["pdf", "txt", "docx", "csv"],
      required: true,
    },
    mimeType: {
      type: String,
      default: "application/octet-stream",
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    fileUrl: {
      type: String,
      default: "",
    },
    storagePublicId: {
      type: String,
      default: "",
    },
    fileHash: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: [
        "UPLOADED",
        "QUEUED",
        "PROCESSING",
        "COMPLETED",
        "FAILED",
        "DELETING",
        "DELETED",
      ],
      default: "UPLOADED",
      index: true,
    },
    totalPages: {
      type: Number,
      default: 0,
    },
    totalChunks: {
      type: Number,
      default: 0,
    },
    processingError: {
      type: String,
      default: "",
    },
    embeddingModel: {
      type: String,
      default: "sentence-transformers/all-MiniLM-L6-v2",
    },
    embeddingDimensions: {
      type: Number,
      default: 384,
    },
    chunkingVersion: {
      type: String,
      default: "v1",
    },
    chunkSize: {
      type: Number,
      default: 1000,
    },
    chunkOverlap: {
      type: Number,
      default: 150,
    },
    documentVersion: {
      type: Number,
      default: 1,
    },
    activeVersion: {
      type: Number,
      default: 1,
    },
    processingJobId: {
      type: String,
      default: "",
    },
    processedAt: {
      type: Date,
      default: null,
    },
    tags: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

documentSchema.index({ businessId: 1, status: 1, createdAt: -1 });
documentSchema.index({ businessId: 1, fileHash: 1 });

export default mongoose.models.Document ||
  mongoose.model("Document", documentSchema);
