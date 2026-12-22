import crypto from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { asyncHandler, ok, created } from "../lib/api-response.js";
import { requireAuth, requireRole, ROLES } from "../middleware/auth.js";
import { knowledgeSearchSchema } from "../lib/validation.js";
import { BadRequestError, ConflictError, NotFoundError } from "../lib/errors.js";
import { toObjectId } from "../db/connection.js";
import { hasCloudinaryConfig } from "../config/env.js";
import { uploadDocumentBuffer, deleteDocumentAsset, getSignedDownloadUrl } from "../lib/cloudinary.js";
import {
  callAiIngestFile,
  callAiIngestUrl,
  callAiSearch,
  callAiDeleteDocumentVectors,
} from "../lib/aiClient.js";
import { logAudit } from "../lib/audit.js";
import Document from "../models/Document.js";
import DocumentChunk from "../models/DocumentChunk.js";
import Notification from "../models/Notification.js";

const router = Router();

const SUPPORTED_TYPES = ["pdf", "docx", "txt", "csv"];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function detectFileType(fileName = "", mimeType = "") {
  const ext = String(fileName).split(".").pop()?.toLowerCase() || "";
  if (SUPPORTED_TYPES.includes(ext)) return ext;
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (mimeType === "text/csv" || mimeType === "application/csv") return "csv";
  if (mimeType.startsWith("text/plain")) return "txt";
  return null;
}

// List documents
router.get(
  "/documents",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = {
      businessId: toObjectId(req.session.businessId),
      status: { $ne: "DELETED" },
    };
    const search = String(req.query.search || "").trim();
    if (search) {
      query.$or = [
        { fileName: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { tags: { $regex: search, $options: "i" } },
      ];
    }
    if (req.query.status && req.query.status !== "ALL") query.status = req.query.status;
    if (req.query.fileType && req.query.fileType !== "ALL") query.fileType = req.query.fileType;

    const documents = await Document.find(query)
      .populate("uploadedBy", "name email role")
      .sort({ createdAt: -1 })
      .lean();
    return ok(res, { documents });
  })
);

// Upload document & trigger FastAPI ingestion
router.post(
  "/documents/upload",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) {
      throw new BadRequestError("Please attach a document file under the 'file' field.");
    }
    const fileType = detectFileType(file.originalname, file.mimetype);
    if (!fileType) {
      throw new BadRequestError("Unsupported file type. Allowed: PDF, DOCX, TXT, CSV.");
    }

    const fileHash = crypto.createHash("sha256").update(file.buffer).digest("hex");
    const bId = toObjectId(req.session.businessId);
    const description = String(req.body.description || "").trim().slice(0, 500);
    const tags = String(req.body.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);
    const autoProcess = req.body.autoProcess !== "false";

    // Duplicate detection by SHA-256 hash inside the same business
    const duplicate = await Document.findOne({
      businessId: bId,
      fileHash,
      status: { $nin: ["DELETED", "FAILED"] },
    }).lean();
    if (duplicate) {
      throw new ConflictError(
        `This document appears to be a duplicate of "${duplicate.fileName}".`,
        { existingDocumentId: String(duplicate._id) }
      );
    }

    let uploadMeta = { url: "", publicId: "" };
    if (hasCloudinaryConfig()) {
      uploadMeta = await uploadDocumentBuffer({
        buffer: file.buffer,
        fileName: file.originalname,
        businessId: req.session.businessId,
        mimeType: file.mimetype,
      });
    }

    const ragCfg = req.session.businessSettings?.ragConfig || {};
    const doc = await Document.create({
      businessId: bId,
      uploadedBy: toObjectId(req.session.userId),
      fileName: file.originalname,
      fileType,
      mimeType: file.mimetype,
      fileSize: file.size,
      fileUrl: uploadMeta.url,
      storagePublicId: uploadMeta.publicId,
      fileHash,
      status: "UPLOADED",
      embeddingModel: ragCfg.embeddingModel || "sentence-transformers/all-MiniLM-L6-v2",
      embeddingDimensions: 384,
      chunkingVersion: ragCfg.chunkingVersion || "v1",
      chunkSize: ragCfg.chunkSize || 1000,
      chunkOverlap: ragCfg.chunkOverlap ?? 150,
      documentVersion: 1,
      activeVersion: 1,
      description,
      tags,
    });

    await logAudit({
      businessId: req.session.businessId,
      userId: req.session.userId,
      action: "DOCUMENT_UPLOAD",
      resourceType: "Document",
      resourceId: doc._id,
      details: { fileName: file.originalname, fileType, fileSize: file.size },
    });

    let processingWarning = "";
    if (autoProcess) {
      doc.status = "PROCESSING";
      await doc.save();
      try {
        const result = await callAiIngestFile({
          session: req.session,
          documentId: doc._id,
          fileBuffer: file.buffer,
          fileName: doc.fileName,
          fileType: doc.fileType,
          documentVersion: doc.documentVersion,
          chunkSize: doc.chunkSize,
          chunkOverlap: doc.chunkOverlap,
          chunkingVersion: doc.chunkingVersion,
        });
        doc.status = "COMPLETED";
        doc.totalPages = result.total_pages || 1;
        doc.totalChunks = result.total_chunks || 0;
        doc.embeddingModel = result.embedding_model || doc.embeddingModel;
        doc.embeddingDimensions = result.embedding_dimensions || 384;
        doc.processedAt = new Date();
        doc.processingError = "";
        await doc.save();

        await Notification.create({
          businessId: bId,
          type: "DOCUMENT_COMPLETED",
          severity: "success",
          title: `Document Ready: ${doc.fileName}`,
          message: `Indexed ${doc.totalChunks} chunks via FastAPI LangChain RAG.`,
          link: "/dashboard/knowledge-base",
        });
      } catch (err) {
        doc.status = "FAILED";
        doc.processingError = String(err?.message || "Ingestion failed").slice(0, 500);
        await doc.save();
        processingWarning = doc.processingError;
      }
    }

    const fresh = await Document.findById(doc._id)
      .populate("uploadedBy", "name email")
      .lean();
    return created(res, {
      document: fresh,
      processingMode: "fastapi",
      ...(processingWarning ? { processingWarning } : {}),
    });
  })
);

// Get single document
router.get(
  "/documents/:documentId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const dId = toObjectId(req.params.documentId);
    if (!dId) throw new BadRequestError("Invalid documentId");
    const doc = await Document.findOne({
      _id: dId,
      businessId: toObjectId(req.session.businessId),
      status: { $ne: "DELETED" },
    })
      .populate("uploadedBy", "name email role")
      .lean();
    if (!doc) throw new NotFoundError("Document not found");
    return ok(res, { document: doc });
  })
);

// Delete document + clean up vectors
router.delete(
  "/documents/:documentId",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const dId = toObjectId(req.params.documentId);
    if (!dId) throw new BadRequestError("Invalid documentId");
    const doc = await Document.findOne({
      _id: dId,
      businessId: toObjectId(req.session.businessId),
      status: { $ne: "DELETED" },
    });
    if (!doc) throw new NotFoundError("Document not found");

    doc.status = "DELETING";
    await doc.save();

    await callAiDeleteDocumentVectors({ session: req.session, documentId: doc._id });
    const delRes = await DocumentChunk.deleteMany({
      businessId: toObjectId(req.session.businessId),
      documentId: doc._id,
    });
    if (doc.storagePublicId) {
      await deleteDocumentAsset(doc.storagePublicId).catch(() => {});
    }

    doc.status = "DELETED";
    doc.totalChunks = 0;
    await doc.save();

    return ok(res, { deletedId: req.params.documentId, deletedChunks: delRes.deletedCount || 0 });
  })
);

// Process / Retry & Reindex
async function runUrlIngestion(req, doc, nextVersion) {
  let fileUrl = doc.fileUrl;
  if (doc.storagePublicId && hasCloudinaryConfig()) {
    fileUrl = getSignedDownloadUrl(doc.storagePublicId, 600);
  }
  if (!fileUrl) {
    throw new BadRequestError(
      "Original file URL is not stored (Cloudinary not configured). Please re-upload the document."
    );
  }

  doc.status = "PROCESSING";
  doc.processingError = "";
  await doc.save();

  try {
    const result = await callAiIngestUrl({
      session: req.session,
      documentId: doc._id,
      fileUrl,
      fileName: doc.fileName,
      fileType: doc.fileType,
      documentVersion: nextVersion,
      chunkSize: Number(req.body?.chunkSize || doc.chunkSize || 1000),
      chunkOverlap: Number(req.body?.chunkOverlap ?? doc.chunkOverlap ?? 150),
      chunkingVersion: req.body?.chunkingVersion || `v${nextVersion}`,
    });

    doc.status = "COMPLETED";
    doc.totalPages = result.total_pages || doc.totalPages;
    doc.totalChunks = result.total_chunks || 0;
    doc.embeddingModel = result.embedding_model || doc.embeddingModel;
    doc.embeddingDimensions = result.embedding_dimensions || 384;
    doc.documentVersion = nextVersion;
    doc.activeVersion = nextVersion;
    doc.processedAt = new Date();
    doc.processingError = "";
    await doc.save();
    return doc;
  } catch (err) {
    doc.status = "FAILED";
    doc.processingError = String(err?.message || "Reprocessing failed").slice(0, 500);
    await doc.save();
    throw err;
  }
}

router.post(
  "/documents/:documentId/process",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const dId = toObjectId(req.params.documentId);
    if (!dId) throw new BadRequestError("Invalid documentId");
    const doc = await Document.findOne({
      _id: dId,
      businessId: toObjectId(req.session.businessId),
      status: { $ne: "DELETED" },
    });
    if (!doc) throw new NotFoundError("Document not found");

    const updated = await runUrlIngestion(req, doc, doc.documentVersion || 1);
    return ok(res, { document: updated });
  })
);

router.post(
  "/documents/:documentId/reindex",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const dId = toObjectId(req.params.documentId);
    if (!dId) throw new BadRequestError("Invalid documentId");
    const doc = await Document.findOne({
      _id: dId,
      businessId: toObjectId(req.session.businessId),
      status: { $ne: "DELETED" },
    });
    if (!doc) throw new NotFoundError("Document not found");

    const nextVersion = (doc.documentVersion || 1) + 1;
    const updated = await runUrlIngestion(req, doc, nextVersion);
    return ok(res, {
      document: updated,
      reindexedVersion: nextVersion,
      totalChunks: updated.totalChunks,
    });
  })
);

router.get(
  "/documents/:documentId/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const dId = toObjectId(req.params.documentId);
    if (!dId) throw new BadRequestError("Invalid documentId");
    const doc = await Document.findOne({
      _id: dId,
      businessId: toObjectId(req.session.businessId),
    })
      .select("_id fileName status totalPages totalChunks processingError embeddingModel documentVersion activeVersion processedAt updatedAt")
      .lean();
    if (!doc) throw new NotFoundError("Document not found");
    return ok(res, { status: doc });
  })
);

router.get(
  "/documents/:documentId/chunks",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const dId = toObjectId(req.params.documentId);
    if (!dId) throw new BadRequestError("Invalid documentId");
    const limit = Math.min(Number(req.query.limit || 20), 50);
    const page = Math.max(Number(req.query.page || 1), 1);
    const skip = (page - 1) * limit;

    const query = {
      businessId: toObjectId(req.session.businessId),
      documentId: dId,
    };
    const [chunks, total] = await Promise.all([
      DocumentChunk.find(query)
        .select("-embedding")
        .sort({ documentVersion: -1, chunkIndex: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      DocumentChunk.countDocuments(query),
    ]);
    return ok(res, { chunks, total, page, limit });
  })
);

// Hybrid RAG search -> FastAPI
router.post(
  "/search",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = knowledgeSearchSchema.parse(req.body);
    const result = await callAiSearch({
      session: req.session,
      query: data.query,
      topK: data.topK,
      documentIds: data.documentIds,
      hybrid: data.hybrid ?? true,
      threshold: data.threshold,
    });
    return ok(res, result);
  })
);

export default router;
