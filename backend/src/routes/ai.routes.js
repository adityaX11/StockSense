import { Router } from "express";
import { asyncHandler, ok, created } from "../lib/api-response.js";
import { requireAuth } from "../middleware/auth.js";
import {
  aiChatSchema,
  conversationCreateSchema,
  conversationUpdateSchema,
} from "../lib/validation.js";
import { toObjectId } from "../db/connection.js";
import { BadRequestError, NotFoundError } from "../lib/errors.js";
import { callAiAssistant } from "../lib/aiClient.js";
import AIConversation from "../models/AIConversation.js";

const router = Router();

async function handleChat(req, res, forcedMode = null) {
  const data = aiChatSchema.parse(req.body);
  const mode = forcedMode || data.mode || "smart";

  const result = await callAiAssistant({
    session: req.session,
    mode,
    message: data.message,
    conversationId: data.conversationId || null,
    documentIds: data.documentIds || [],
  });

  return ok(res, {
    conversationId: result.conversation_id,
    mode: result.mode,
    answer: result.answer,
    sources: result.sources || [],
    toolCalls: result.tool_calls || [],
    businessData: result.business_data || {},
    recommendations: result.recommendations || [],
    insufficientContext: Boolean(result.insufficient_context),
    retrievalMeta: result.retrieval_meta || null,
  });
}

router.post("/rag-chat", requireAuth, asyncHandler((req, res) => handleChat(req, res, "knowledge")));
router.post("/inventory-chat", requireAuth, asyncHandler((req, res) => handleChat(req, res, "inventory")));
router.post("/assistant", requireAuth, asyncHandler((req, res) => handleChat(req, res)));

// Conversations CRUD (strictly isolated by businessId + userId)
router.get(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = {
      businessId: toObjectId(req.session.businessId),
      userId: toObjectId(req.session.userId),
    };
    const search = String(req.query.search || "").trim();
    if (search) query.title = { $regex: search, $options: "i" };

    const rows = await AIConversation.find(query)
      .select("_id title mode updatedAt createdAt messages")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return ok(res, {
      conversations: rows.map((r) => ({
        _id: String(r._id),
        title: r.title,
        mode: r.mode,
        messageCount: r.messages?.length || 0,
        updatedAt: r.updatedAt,
        createdAt: r.createdAt,
      })),
    });
  })
);

router.post(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = conversationCreateSchema.parse(req.body);
    const conversation = await AIConversation.create({
      businessId: toObjectId(req.session.businessId),
      userId: toObjectId(req.session.userId),
      title: data.title || "New Conversation",
      mode: data.mode || "smart",
      messages: [],
    });
    return created(res, { conversation });
  })
);

router.get(
  "/conversations/:conversationId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const cId = toObjectId(req.params.conversationId);
    if (!cId) throw new BadRequestError("Invalid conversationId");
    const conversation = await AIConversation.findOne({
      _id: cId,
      businessId: toObjectId(req.session.businessId),
      userId: toObjectId(req.session.userId),
    }).lean();
    if (!conversation) throw new NotFoundError("Conversation not found");
    return ok(res, { conversation });
  })
);

router.patch(
  "/conversations/:conversationId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const cId = toObjectId(req.params.conversationId);
    if (!cId) throw new BadRequestError("Invalid conversationId");
    const data = conversationUpdateSchema.parse(req.body);
    const conv = await AIConversation.findOne({
      _id: cId,
      businessId: toObjectId(req.session.businessId),
      userId: toObjectId(req.session.userId),
    });
    if (!conv) throw new NotFoundError("Conversation not found");

    if (data.title) conv.title = data.title;
    if (data.mode) conv.mode = data.mode;
    if (data.clearMessages) conv.messages = [];
    await conv.save();
    return ok(res, { conversation: conv });
  })
);

router.delete(
  "/conversations/:conversationId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const cId = toObjectId(req.params.conversationId);
    if (!cId) throw new BadRequestError("Invalid conversationId");
    const deleted = await AIConversation.findOneAndDelete({
      _id: cId,
      businessId: toObjectId(req.session.businessId),
      userId: toObjectId(req.session.userId),
    });
    if (!deleted) throw new NotFoundError("Conversation not found");
    return ok(res, { deletedId: req.params.conversationId });
  })
);

export default router;
