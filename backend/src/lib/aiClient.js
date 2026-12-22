import axios from "axios";
import FormData from "form-data";
import { getEnv } from "../config/env.js";
import { ServiceUnavailableError, AppError } from "./errors.js";

function createClient(session) {
  const { AI_SERVICE_URL, AI_SERVICE_KEY } = getEnv();
  return axios.create({
    baseURL: AI_SERVICE_URL,
    timeout: 90_000,
    headers: {
      "X-Service-Key": AI_SERVICE_KEY,
      ...(session
        ? {
            "X-Business-Id": session.businessId,
            "X-User-Id": session.userId,
            "X-User-Role": session.role,
          }
        : {}),
    },
  });
}

function handleAiError(err) {
  if (err.response?.data?.detail) {
    const status = err.response.status >= 400 && err.response.status < 600 ? err.response.status : 502;
    throw new AppError(String(err.response.data.detail), status, "AI_SERVICE_ERROR");
  }
  if (err.code === "ECONNREFUSED" || err.code === "ENOTFOUND") {
    throw new ServiceUnavailableError(
      "AI/RAG FastAPI service is unreachable. Ensure ai-rag is running and AI_SERVICE_URL is configured."
    );
  }
  throw new ServiceUnavailableError(
    `AI/RAG service request failed: ${err.message || "Unknown upstream error"}`
  );
}

export async function callAiIngestFile({
  session,
  documentId,
  fileBuffer,
  fileName,
  fileType,
  documentVersion,
  chunkSize,
  chunkOverlap,
  chunkingVersion,
}) {
  try {
    const form = new FormData();
    form.append("document_id", String(documentId));
    form.append("business_id", session.businessId);
    form.append("file_name", fileName);
    form.append("file_type", fileType);
    form.append("document_version", String(documentVersion || 1));
    form.append("chunk_size", String(chunkSize || 1000));
    form.append("chunk_overlap", String(chunkOverlap ?? 150));
    form.append("chunking_version", String(chunkingVersion || "v1"));
    form.append("file", fileBuffer, { filename: fileName });

    const client = createClient(session);
    const { data } = await client.post("/api/v1/ingest/document", form, {
      headers: form.getHeaders(),
      maxBodyLength: 20 * 1024 * 1024,
    });
    return data;
  } catch (err) {
    handleAiError(err);
  }
}

export async function callAiIngestUrl({
  session,
  documentId,
  fileUrl,
  fileName,
  fileType,
  documentVersion,
  chunkSize,
  chunkOverlap,
  chunkingVersion,
}) {
  try {
    const client = createClient(session);
    const { data } = await client.post("/api/v1/ingest/from-url", {
      document_id: String(documentId),
      business_id: session.businessId,
      file_url: fileUrl,
      file_name: fileName,
      file_type: fileType,
      document_version: Number(documentVersion || 1),
      chunk_size: Number(chunkSize || 1000),
      chunk_overlap: Number(chunkOverlap ?? 150),
      chunking_version: String(chunkingVersion || "v1"),
    });
    return data;
  } catch (err) {
    handleAiError(err);
  }
}

export async function callAiSearch({
  session,
  query,
  topK,
  documentIds = [],
  hybrid = true,
  threshold,
}) {
  try {
    const client = createClient(session);
    const { data } = await client.post("/api/v1/search", {
      business_id: session.businessId,
      query,
      top_k: topK,
      document_ids: documentIds,
      hybrid,
      threshold,
    });
    return data;
  } catch (err) {
    handleAiError(err);
  }
}

export async function callAiAssistant({
  session,
  mode,
  message,
  conversationId = null,
  documentIds = [],
}) {
  try {
    const client = createClient(session);
    const { data } = await client.post("/api/v1/assistant/chat", {
      business_id: session.businessId,
      user_id: session.userId,
      role: session.role,
      mode,
      message,
      conversation_id: conversationId,
      document_ids: documentIds,
    });
    return data;
  } catch (err) {
    handleAiError(err);
  }
}

export async function callAiDeleteDocumentVectors({ session, documentId }) {
  try {
    const client = createClient(session);
    const { data } = await client.delete(`/api/v1/ingest/document/${documentId}`, {
      params: { business_id: session.businessId },
    });
    return data;
  } catch (err) {
    console.warn("[AI Vector Cleanup Warning]", err?.message);
    return { deleted_chunks: 0 };
  }
}
