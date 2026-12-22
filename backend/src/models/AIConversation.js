import mongoose from "mongoose";

const sourceSchema = new mongoose.Schema(
  {
    documentId: { type: String, required: true },
    fileName: { type: String, required: true },
    pageNumber: { type: Number, default: 1 },
    chunkIndex: { type: Number, default: 0 },
    relevanceScore: { type: Number, default: 0 },
    snippet: { type: String, default: "" },
  },
  { _id: false }
);

const toolCallSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    label: { type: String, default: "" },
    status: { type: String, enum: ["success", "error"], default: "success" },
    summary: { type: String, default: "" },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant", "system"],
      required: true,
    },
    content: { type: String, required: true },
    mode: {
      type: String,
      enum: ["knowledge", "inventory", "smart"],
      default: "smart",
    },
    sources: { type: [sourceSchema], default: [] },
    toolCalls: { type: [toolCallSchema], default: [] },
    recommendations: { type: [String], default: [] },
    insufficientContext: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const aiConversationSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      default: "New Conversation",
      maxlength: 120,
    },
    mode: {
      type: String,
      enum: ["knowledge", "inventory", "smart"],
      default: "smart",
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
  },
  { timestamps: true }
);

aiConversationSchema.index({ businessId: 1, userId: 1, updatedAt: -1 });

export default mongoose.models.AIConversation ||
  mongoose.model("AIConversation", aiConversationSchema);
