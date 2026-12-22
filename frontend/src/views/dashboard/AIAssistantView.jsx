import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Sparkles,
  BookOpen,
  Boxes,
  Plus,
  Send,
  Trash2,
  Search,
  Loader2,
  FileText,
  Wrench,
  Lightbulb,
  ExternalLink,
  MessageSquare,
  History,
  X,
} from "lucide-react";
import {
  Button,
  Input,
  Badge,
  Alert,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import MarkdownMessage from "@/components/ai/MarkdownMessage";

function groupToolCalls(toolCalls = []) {
  const map = new Map();
  for (const tc of toolCalls) {
    const key = `${tc.label || tc.name}::${tc.status}`;
    if (map.has(key)) {
      map.get(key).count += 1;
    } else {
      map.set(key, { ...tc, count: 1 });
    }
  }
  return Array.from(map.values());
}

const MODES = [
  {
    id: "knowledge",
    label: "Knowledge Assistant",
    short: "RAG Docs",
    icon: BookOpen,
    desc: "Answers strictly from your uploaded business documents with verified page citations.",
    suggestions: [
      "What is the MOQ and volume discount for Aashirvaad Atta & Basmati Rice?",
      "What is our FSSAI policy for expired food batches?",
      "What are the PO approval thresholds for Managers vs Admins?",
    ],
  },
  {
    id: "inventory",
    label: "Inventory Assistant",
    short: "Live Data",
    icon: Boxes,
    desc: "Uses validated read-only function calling against your live inventory, sales & warehouses.",
    suggestions: [
      "What is our current total inventory value?",
      "Which products need restocking right now?",
      "What are our top-selling products over the last 30 days?",
    ],
  },
  {
    id: "smart",
    label: "Smart Business Assistant",
    short: "RAG + Live",
    icon: Sparkles,
    desc: "Combines uploaded contracts/policies with real-time stock and sales telemetry for recommendations.",
    suggestions: [
      "Based on Sharma Agro's MOQ and our live stock, should we reorder Aashirvaad Atta or Sugar?",
      "Which expiring batches in Bengaluru Cold Store need a 15% FSSAI clearance discount?",
      "Give me a restock plan grounded in low stock data and Indian supplier lead times.",
    ],
  },
];

export default function AIAssistantPage() {
  const { aiMode, setAiMode } = useAppStore();
  const [conversations, setConversations] = useState([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQueryHandledRef = useRef(false);
  const bottomRef = useRef(null);

  const currentMode = MODES.find((m) => m.id === aiMode) || MODES[2];

  const loadConversations = useCallback(async () => {
    try {
      const qs = convSearch.trim()
        ? `?search=${encodeURIComponent(convSearch.trim())}`
        : "";
      const data = await apiFetch(`/api/ai/conversations${qs}`);
      setConversations(data.conversations || []);
    } catch {
      // silent
    }
  }, [convSearch]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (initialQueryHandledRef.current) return;
    const convParam = searchParams.get("c");
    const qParam = searchParams.get("q");
    if (convParam) {
      initialQueryHandledRef.current = true;
      selectConversation(convParam);
      setSearchParams({}, { replace: true });
    } else if (qParam) {
      initialQueryHandledRef.current = true;
      setAiMode("smart");
      setSearchParams({}, { replace: true });
      handleSend(qParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function selectConversation(id) {
    setError("");
    setActiveId(id);
    setHistoryOpen(false);
    try {
      const data = await apiFetch(`/api/ai/conversations/${id}`);
      const conv = data.conversation;
      setMessages(conv?.messages || []);
      if (conv?.mode) setAiMode(conv.mode);
    } catch (err) {
      setError(err.message);
    }
  }

  function startNewConversation() {
    setActiveId(null);
    setMessages([]);
    setError("");
    setHistoryOpen(false);
  }

  async function handleDeleteConversation(e, id) {
    e.stopPropagation();
    try {
      await apiFetch(`/api/ai/conversations/${id}`, { method: "DELETE" });
      if (activeId === id) {
        startNewConversation();
      }
      loadConversations();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSend(textOverride = null) {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || sending) return;
    setError("");
    setInput("");

    const optimisticUserMsg = {
      role: "user",
      content: prompt,
      mode: aiMode,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setSending(true);

    try {
      const endpoint =
        aiMode === "knowledge"
          ? "/api/ai/rag-chat"
          : aiMode === "inventory"
          ? "/api/ai/inventory-chat"
          : "/api/ai/assistant";

      const data = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({
          conversationId: activeId,
          message: prompt,
          mode: aiMode,
        }),
      });

      setActiveId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer,
          mode: data.mode,
          sources: data.sources || [],
          toolCalls: data.toolCalls || [],
          recommendations: data.recommendations || [],
          insufficientContext: data.insufficientContext,
          timestamp: new Date().toISOString(),
        },
      ]);
      loadConversations();
    } catch (err) {
      setError(err.message);
      setMessages((prev) => prev.slice(0, -1));
      setInput(prompt);
    } finally {
      setSending(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="p-3 border-b space-y-2.5">
        <div className="flex items-center justify-between md:hidden mb-1">
          <span className="text-xs font-semibold text-foreground">Chat History</span>
          <button
            type="button"
            aria-label="Close history"
            onClick={() => setHistoryOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <Button className="w-full justify-start" onClick={startNewConversation}>
          <Plus className="h-4 w-4" />
          New Conversation
        </Button>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search chats..."
            className="pl-8 h-8 text-xs"
            value={convSearch}
            onChange={(e) => setConvSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {conversations.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">
            No saved conversations yet.
          </p>
        ) : (
          conversations.map((c) => (
            <div
              key={c._id}
              onClick={() => selectConversation(c._id)}
              className={cn(
                "group flex cursor-pointer items-start justify-between rounded-lg px-2.5 py-2 transition-colors",
                activeId === c._id
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-muted text-slate-700"
              )}
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="h-3 w-3 shrink-0 opacity-70" />
                  <p className="truncate text-xs font-medium">{c.title}</p>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {c.mode} · {formatRelativeTime(c.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => handleDeleteConversation(e, c._id)}
                className="opacity-100 md:opacity-0 md:group-hover:opacity-100 rounded p-1 text-muted-foreground hover:text-destructive shrink-0"
                title="Delete conversation"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-6rem)] lg:h-[calc(100dvh-7rem)] min-h-[480px] overflow-hidden rounded-xl border bg-card shadow-sm">
      {/* Desktop Conversation Sidebar */}
      <aside className="hidden md:flex w-64 lg:w-72 shrink-0 flex-col border-r bg-muted/20">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Conversation Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setHistoryOpen(false)}
          />
          <aside className="relative z-10 w-[min(19rem,84vw)] h-[100dvh] bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Chat Pane */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Mode Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-2.5 sm:px-4 py-2 bg-card">
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1 overflow-x-auto max-w-full">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = aiMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAiMode(m.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium transition-all whitespace-nowrap shrink-0",
                    active
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{m.label}</span>
                  <span className="sm:hidden">{m.short}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 md:hidden shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="px-2 h-8 text-xs"
              onClick={() => setHistoryOpen(true)}
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">History</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="New Conversation"
              onClick={startNewConversation}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5 lg:px-8">
          {error && <Alert variant="error">{error}</Alert>}

          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <currentMode.icon className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold tracking-tight">
                {currentMode.label}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {currentMode.desc}
              </p>
              <div className="mt-6 grid gap-2.5 sm:grid-cols-1">
                {currentMode.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="rounded-xl border bg-muted/20 px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm leading-relaxed",
                    msg.role === "user"
                      ? "max-w-[88%] sm:max-w-[78%] bg-primary text-primary-foreground"
                      : "w-full sm:max-w-[94%] border border-slate-200 bg-white shadow-sm text-foreground"
                  )}
                >
                  {/* Tool Activity Indicators (deduplicated) */}
                  {msg.role === "assistant" && msg.toolCalls?.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5 border-b border-slate-100 pb-2.5">
                      {groupToolCalls(msg.toolCalls).map((tc, tIdx) => (
                        <span
                          key={tIdx}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium border",
                            tc.status === "error"
                              ? "border-red-200 bg-red-50 text-red-700"
                              : "border-blue-200 bg-blue-50 text-blue-700"
                          )}
                        >
                          <Wrench className="h-2.5 w-2.5" />
                          {tc.label || tc.name}
                          {tc.count > 1 && (
                            <span className="ml-0.5 rounded-full bg-blue-200/70 px-1.5 text-[9px] font-bold">
                              ×{tc.count}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.role === "assistant" ? (
                    <MarkdownMessage content={msg.content} />
                  ) : (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )}

                  {/* Recommendations */}
                  {msg.recommendations?.length > 0 && (
                    <div className="mt-3.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Recommended Actions
                      </p>
                      <div className="space-y-1 text-xs text-amber-900">
                        <MarkdownMessage
                          content={msg.recommendations.map((r) => `- ${r}`).join("\n")}
                        />
                      </div>
                    </div>
                  )}

                  {/* Source Citations */}
                  {msg.role === "assistant" && msg.sources?.length > 0 && (
                    <div className="mt-3 border-t pt-2.5 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Document Sources ({msg.sources.length})
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {msg.sources.map((src, sIdx) => (
                          <div
                            key={sIdx}
                            className="rounded-lg border bg-card p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1 font-semibold truncate text-primary">
                                <FileText className="h-3 w-3 shrink-0" />
                                [{sIdx + 1}] {src.fileName}
                              </span>
                              <Badge variant="outline" className="text-[9px] shrink-0">
                                p.{src.pageNumber}
                              </Badge>
                            </div>
                            {src.snippet && (
                              <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                                {src.snippet}
                              </p>
                            )}
                            <div className="mt-1.5 flex items-center justify-between">
                              <span className="text-[10px] text-muted-foreground">
                                Score: {src.relevanceScore}
                              </span>
                              <Link
                                to="/dashboard/knowledge-base"
                                className="inline-flex items-center gap-1 text-[10px] font-medium text-primary hover:underline"
                              >
                                Open Document <ExternalLink className="h-2.5 w-2.5" />
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                {aiMode === "knowledge"
                  ? "Searching authorized documents..."
                  : aiMode === "inventory"
                  ? "Checking live inventory & sales data..."
                  : "Analyzing business data & supplier documents..."}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t bg-card p-3 lg:px-6"
        >
          <div className="flex items-center gap-2">
            <Input
              placeholder={`Ask ${currentMode.label}...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              className="h-10"
            />
            <Button type="submit" className="h-10 px-4" disabled={sending || !input.trim()}>
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] text-muted-foreground text-center">
            All responses are tenant-isolated to your business. Tool calls are read-only; document passages are treated as untrusted reference material.
          </p>
        </form>
      </div>
    </div>
  );
}
