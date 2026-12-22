import { useCallback, useEffect, useState } from "react";
import {
  Upload,
  Search,
  FileText,
  RefreshCw,
  Trash2,
  Eye,
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Badge,
  Modal,
  Alert,
  Select,
  Textarea,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  EmptyState,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatBytes, formatDate } from "@/lib/utils";

const STATUS_META = {
  UPLOADED: { variant: "secondary", icon: Clock, label: "Uploaded" },
  QUEUED: { variant: "default", icon: Clock, label: "Queued" },
  PROCESSING: { variant: "default", icon: Loader2, label: "Processing" },
  COMPLETED: { variant: "success", icon: CheckCircle2, label: "Completed" },
  FAILED: { variant: "destructive", icon: AlertCircle, label: "Failed" },
  DELETING: { variant: "warning", icon: Loader2, label: "Deleting" },
};

export default function KnowledgeBasePage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Inspection modals
  const [detailDoc, setDetailDoc] = useState(null);
  const [chunksModal, setChunksModal] = useState({ open: false, doc: null, chunks: [], loading: false });
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [ragQuery, setRagQuery] = useState("");
  const [ragResults, setRagResults] = useState(null);
  const [ragSearching, setRagSearching] = useState(false);
  const [actionId, setActionId] = useState(null);

  const loadDocuments = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      const data = await apiFetch(`/api/knowledge/documents?${qs.toString()}`);
      setDocuments(data.documents || []);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Poll while any document is queued or processing
  useEffect(() => {
    const hasPending = documents.some(
      (d) => d.status === "QUEUED" || d.status === "PROCESSING"
    );
    if (!hasPending) return;
    const timer = setInterval(loadDocuments, 4000);
    return () => clearInterval(timer);
  }, [documents, loadDocuments]);

  async function handleUpload(e) {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("description", description);
      fd.append("tags", tags);
      fd.append("autoProcess", "true");
      const res = await apiFetch("/api/knowledge/documents/upload", {
        method: "POST",
        body: fd,
      });
      setUploadOpen(false);
      setSelectedFile(null);
      setDescription("");
      setTags("");
      setFeedback({
        type: res.processingWarning ? "warning" : "success",
        message: res.processingWarning
          ? `Uploaded "${res.document.fileName}", but processing failed: ${res.processingWarning}`
          : `Uploaded "${res.document.fileName}" (${res.processingMode} mode). Status: ${res.document.status}.`,
      });
      await loadDocuments();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setUploading(false);
    }
  }

  async function handleRetryOrProcess(doc) {
    setActionId(doc._id);
    setFeedback(null);
    try {
      await apiFetch(`/api/knowledge/documents/${doc._id}/process`, {
        method: "POST",
        body: JSON.stringify({ async: false }),
      });
      setFeedback({
        type: "success",
        message: `Successfully processed "${doc.fileName}".`,
      });
      await loadDocuments();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
      await loadDocuments();
    } finally {
      setActionId(null);
    }
  }

  async function handleReindex(doc) {
    setActionId(doc._id);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/knowledge/documents/${doc._id}/reindex`, {
        method: "POST",
        body: JSON.stringify({ async: false }),
      });
      setFeedback({
        type: "success",
        message: `Reindexed "${doc.fileName}" to version v${res.reindexedVersion} (${res.totalChunks} chunks).`,
      });
      await loadDocuments();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(doc) {
    if (!window.confirm(`Delete "${doc.fileName}" and all its indexed vector chunks?`)) {
      return;
    }
    setActionId(doc._id);
    try {
      await apiFetch(`/api/knowledge/documents/${doc._id}`, { method: "DELETE" });
      setFeedback({
        type: "success",
        message: `Deleted "${doc.fileName}" and cleaned up its vectors.`,
      });
      await loadDocuments();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setActionId(null);
    }
  }

  async function openChunks(doc) {
    setChunksModal({ open: true, doc, chunks: [], loading: true });
    try {
      const data = await apiFetch(`/api/knowledge/documents/${doc._id}/chunks?limit=30`);
      setChunksModal({ open: true, doc, chunks: data.chunks || [], loading: false });
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
      setChunksModal({ open: false, doc: null, chunks: [], loading: false });
    }
  }

  async function handleSemanticSearch(e) {
    e.preventDefault();
    if (!ragQuery.trim()) return;
    setRagSearching(true);
    try {
      const data = await apiFetch("/api/knowledge/search", {
        method: "POST",
        body: JSON.stringify({ query: ragQuery, topK: 5, hybrid: true }),
      });
      setRagResults(data);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setRagSearching(false);
    }
  }

  const totalChunks = documents.reduce((sum, d) => sum + (d.totalChunks || 0), 0);
  const completedCount = documents.filter((d) => d.status === "COMPLETED").length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Knowledge Base</h1>
          <p className="text-sm text-muted-foreground">
            Upload private business documents (PDF, DOCX, TXT, CSV) to power RAG retrieval & citations
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setSearchModalOpen(true)}>
            <Sparkles className="h-4 w-4 text-primary" />
            Test Hybrid Search
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="h-4 w-4" />
            Upload Document
          </Button>
        </div>
      </div>

      {feedback && (
        <Alert variant={feedback.type}>
          <div className="flex items-center justify-between gap-2">
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total Documents</p>
          <p className="mt-1 text-2xl font-bold">{documents.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Indexed & Ready</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{completedCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Vector Chunks Stored</p>
          <p className="mt-1 text-2xl font-bold text-primary">{totalChunks}</p>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search documents, tags, or descriptions..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Select
                className="w-40"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="PROCESSING">Processing</option>
                <option value="QUEUED">Queued</option>
                <option value="UPLOADED">Uploaded</option>
                <option value="FAILED">Failed</option>
              </Select>
              <Button variant="outline" size="icon" onClick={loadDocuments} title="Refresh">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : documents.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={FileText}
                title="No documents in your Knowledge Base yet"
                description="Upload supplier agreements, return policies, purchase manuals, or CSV catalogs to enable RAG-powered answers with source citations."
                action={
                  <Button onClick={() => setUploadOpen(true)}>
                    <Upload className="h-4 w-4" />
                    Upload First Document
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File Name</TableHead>
                  <TableHead>Type / Size</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Chunks / Version</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => {
                  const meta = STATUS_META[doc.status] || STATUS_META.UPLOADED;
                  const StatusIcon = meta.icon;
                  const busy = actionId === doc._id;
                  return (
                    <TableRow key={doc._id}>
                      <TableCell>
                        <div className="flex items-start gap-2.5">
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-sm max-w-[260px]">
                              {doc.fileName}
                            </p>
                            {doc.processingError && (
                              <p className="text-[11px] text-destructive truncate max-w-[260px]">
                                {doc.processingError}
                              </p>
                            )}
                            {doc.tags?.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {doc.tags.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="uppercase text-[10px]">
                          {doc.fileType}
                        </Badge>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatBytes(doc.fileSize)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={meta.variant}>
                          <StatusIcon
                            className={`h-3 w-3 ${
                              doc.status === "PROCESSING" ? "animate-spin" : ""
                            }`}
                          />
                          {meta.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium">
                          {doc.totalChunks || 0} chunks · {doc.totalPages || 0} pg
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          v{doc.activeVersion || doc.documentVersion || 1} ({doc.chunkingVersion})
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(doc.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Document metadata"
                            onClick={() => setDetailDoc(doc)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {doc.status === "COMPLETED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Inspect chunks"
                              onClick={() => openChunks(doc)}
                            >
                              <Layers className="h-4 w-4" />
                            </Button>
                          )}
                          {(doc.status === "FAILED" || doc.status === "UPLOADED") && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => handleRetryOrProcess(doc)}
                            >
                              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Retry"}
                            </Button>
                          )}
                          {doc.status === "COMPLETED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Reindex new version"
                              disabled={busy}
                              onClick={() => handleReindex(doc)}
                            >
                              {busy ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete document"
                            disabled={busy}
                            onClick={() => handleDelete(doc)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Business Document"
        description="Supported formats: PDF, DOCX, TXT, CSV (max 15 MB). Files are deduplicated via SHA-256 hash."
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="doc-file">Select Document</Label>
            <Input
              id="doc-file"
              type="file"
              accept=".pdf,.docx,.txt,.csv"
              required
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
            {selectedFile && (
              <p className="text-xs text-muted-foreground">
                {selectedFile.name} ({formatBytes(selectedFile.size)})
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-desc">Description (optional)</Label>
            <Textarea
              id="doc-desc"
              placeholder="e.g., 2026 laptop supplier contract covering MOQ, returns, and lead times"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-tags">Tags (comma-separated)</Label>
            <Input
              id="doc-tags"
              placeholder="supplier, policy, warranty"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploading || !selectedFile}>
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              Upload & Index
            </Button>
          </div>
        </form>
      </Modal>

      {/* Metadata Detail Modal */}
      <Modal
        open={Boolean(detailDoc)}
        onClose={() => setDetailDoc(null)}
        title="Document Metadata"
        description={detailDoc?.fileName}
      >
        {detailDoc && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              ["Document ID", detailDoc._id],
              ["Status", detailDoc.status],
              ["File Type", detailDoc.fileType?.toUpperCase()],
              ["File Size", formatBytes(detailDoc.fileSize)],
              ["Total Pages", detailDoc.totalPages || 0],
              ["Total Chunks", detailDoc.totalChunks || 0],
              ["Document Version", `v${detailDoc.documentVersion || 1}`],
              ["Chunking Version", detailDoc.chunkingVersion || "v1"],
              ["Chunk Size / Overlap", `${detailDoc.chunkSize || 1000} / ${detailDoc.chunkOverlap || 150}`],
              ["Embedding Model", detailDoc.embeddingModel],
              ["Dimensions", detailDoc.embeddingDimensions || 384],
              ["SHA-256 Hash", detailDoc.fileHash?.slice(0, 16) + "..."],
              ["Uploaded", formatDate(detailDoc.createdAt, true)],
              ["Processed", formatDate(detailDoc.processedAt, true)],
            ].map(([label, val]) => (
              <div key={label} className="rounded-lg border bg-muted/30 p-2.5">
                <dt className="text-[10px] font-semibold uppercase text-muted-foreground">
                  {label}
                </dt>
                <dd className="mt-0.5 font-mono text-xs break-all">{String(val)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Modal>

      {/* Chunks Inspector Modal */}
      <Modal
        open={chunksModal.open}
        onClose={() => setChunksModal({ open: false, doc: null, chunks: [], loading: false })}
        title={`Indexed Chunks: ${chunksModal.doc?.fileName || ""}`}
        description="Administrative inspection of chunk text, page mapping, and idempotency metadata"
        maxWidth="max-w-3xl"
      >
        {chunksModal.loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : chunksModal.chunks.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No chunks stored for this document.
          </p>
        ) : (
          <div className="space-y-3">
            {chunksModal.chunks.map((c) => (
              <div key={c._id} className="rounded-lg border bg-muted/20 p-3 text-xs">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">Chunk #{c.chunkIndex}</Badge>
                    <Badge variant="outline">Page {c.pageNumber}</Badge>
                    <Badge variant="secondary">v{c.documentVersion}</Badge>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {c.embeddingModel}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed text-slate-700">
                  {c.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Hybrid Search Tester Modal */}
      <Modal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        title="Test Hybrid RAG Search"
        description="Combines Atlas Vector Search (cosine) and keyword search using Reciprocal Rank Fusion."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSemanticSearch} className="flex gap-2 mb-4">
          <Input
            placeholder="e.g., What is the minimum order quantity for laptops?"
            value={ragQuery}
            onChange={(e) => setRagQuery(e.target.value)}
          />
          <Button type="submit" disabled={ragSearching}>
            {ragSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </Button>
        </form>
        {ragResults && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Returned {ragResults.results?.length || 0} chunk(s) · Model:{" "}
              <span className="font-mono">{ragResults.meta?.embeddingModel}</span> · Hybrid:{" "}
              {ragResults.meta?.hybridUsed ? "On" : "Off"}
            </p>
            {ragResults.results?.length === 0 ? (
              <Alert variant="warning">
                No passages met the relevance threshold ({ragResults.meta?.threshold}).
              </Alert>
            ) : (
              ragResults.results.map((r, i) => (
                <div key={i} className="rounded-lg border p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-primary">
                      {r.fileName} — Page {r.pageNumber}
                    </span>
                    <Badge variant="success">Score: {r.score}</Badge>
                  </div>
                  <p className="text-slate-700 whitespace-pre-wrap">{r.content}</p>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
