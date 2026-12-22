import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  CalendarClock,
  MessageSquare,
  Package,
  Plus,
  Receipt,
  Settings,
  ShoppingCart,
  Sparkles,
  Tags,
  Truck,
  Upload,
  Warehouse,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatNumber, formatRelativeTime } from "@/lib/utils";
import ProtectedRevenue from "@/components/ui/ProtectedRevenue";
import { useAppStore } from "@/store/useAppStore";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const QUICK_ACTIONS = [
  { to: "/dashboard/sales", label: "Record Sale", desc: "New GST invoice", icon: Receipt, tone: "bg-emerald-50 text-emerald-700" },
  { to: "/dashboard/purchases", label: "New PO", desc: "Reorder from vendor", icon: ShoppingCart, tone: "bg-blue-50 text-blue-700" },
  { to: "/dashboard/products", label: "Add Product", desc: "Create SKU item", icon: Plus, tone: "bg-violet-50 text-violet-700" },
  { to: "/dashboard/transfers", label: "Transfer Stock", desc: "Move between godowns", icon: ArrowLeftRight, tone: "bg-amber-50 text-amber-700" },
  { to: "/dashboard/knowledge-base", label: "Upload Doc", desc: "PDF, DOCX, TXT, CSV", icon: Upload, tone: "bg-sky-50 text-sky-700" },
  { to: "/dashboard/ai-assistant", label: "Ask Smart AI", desc: "RAG + Live Data", icon: Sparkles, tone: "bg-indigo-50 text-indigo-700" },
];

const MODULE_GROUPS = [
  { to: "/dashboard", label: "Analytics Dashboard", icon: BarChart3, meta: "KPIs & trends" },
  { to: "/dashboard/inventory", label: "Inventory Ledger", icon: Boxes, meta: "Balances & history" },
  { to: "/dashboard/warehouses", label: "Godowns / Warehouses", icon: Warehouse, meta: "Storage hubs" },
  { to: "/dashboard/suppliers", label: "Suppliers", icon: Truck, meta: "Vendors & MOQs" },
  { to: "/dashboard/categories", label: "Categories", icon: Tags, meta: "Catalog groups" },
  { to: "/dashboard/expiry", label: "Expiry Alerts", icon: CalendarClock, meta: "FEFO batches" },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell, meta: "Live alerts" },
  { to: "/dashboard/settings", label: "Workspace Settings", icon: Settings, meta: "Profile & RAG" },
];

export default function WorkspaceHomeView() {
  const user = useAppStore((s) => s.user);
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch("/api/dashboard/summary").catch(() => null),
      apiFetch("/api/ai/conversations").catch(() => ({ conversations: [] })),
      apiFetch("/api/notifications").catch(() => ({ notifications: [] })),
    ])
      .then(([sumRes, convRes, notifRes]) => {
        if (!active) return;
        setSummary(sumRes);
        setConversations((convRes?.conversations || []).slice(0, 5));
        setNotifications((notifRes?.notifications || []).slice(0, 5));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleAskSubmit(e) {
    e.preventDefault();
    const q = prompt.trim();
    if (!q) {
      navigate("/dashboard/ai-assistant");
      return;
    }
    navigate(`/dashboard/ai-assistant?q=${encodeURIComponent(q)}`);
  }

  const inv = summary?.inventorySummary || {};
  const sales = summary?.salesAnalytics || {};
  const kb = summary?.kbSummary || {};
  const expiringCount = summary?.expiring?.length || 0;
  const unreadCount = summary?.unreadNotifications || 0;

  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Personalized Greeting & Quick AI Launcher */}
      <section className="rounded-2xl bg-gradient-to-br from-primary via-blue-600 to-indigo-700 p-5 sm:p-7 text-white shadow-md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-blue-100">
              <span>{todayLabel}</span>
              <span>·</span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white">
                {user?.businessName || "Workspace"}
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 font-semibold text-blue-100">
                {user?.role}
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {getGreeting()}, {user?.name || "there"}!
            </h1>
            <p className="mt-1 text-sm text-blue-100 max-w-xl">
              Here is your daily command center across stock alerts, sales, godowns, and AI document intelligence.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link to="/dashboard">
              <Button variant="secondary" size="sm" className="bg-white/15 text-white hover:bg-white/25 border-0">
                <BarChart3 className="h-4 w-4" />
                Analytics
              </Button>
            </Link>
            <Link to="/dashboard/knowledge-base">
              <Button variant="secondary" size="sm" className="bg-white text-primary hover:bg-blue-50">
                <BookOpen className="h-4 w-4" />
                Knowledge Base
              </Button>
            </Link>
          </div>
        </div>

        {/* Inline AI Question Bar */}
        <form onSubmit={handleAskSubmit} className="mt-5 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-primary" />
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Smart AI anything — e.g., Should we reorder Aashirvaad Atta or check expiring ghee?"
              className="h-10 bg-white pl-10 text-slate-900 placeholder:text-slate-400 border-0 shadow-sm"
            />
          </div>
          <Button type="submit" className="h-10 bg-slate-900 text-white hover:bg-slate-800 px-5 shrink-0">
            Ask AI <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      </section>

      {/* Needs Your Attention Strip */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link to="/dashboard/inventory" className="group">
            <Card className="p-4 h-full transition-all group-hover:border-red-300 group-hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Out of Stock</span>
                <AlertTriangle className="h-4 w-4 text-red-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-red-600">{inv.outOfStockCount || 0}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Needs urgent reorder</p>
            </Card>
          </Link>
          <Link to="/dashboard/inventory" className="group">
            <Card className="p-4 h-full transition-all group-hover:border-amber-300 group-hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Low Stock</span>
                <Package className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-600">{inv.lowStockCount || 0}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Below reorder point</p>
            </Card>
          </Link>
          <Link to="/dashboard/expiry" className="group">
            <Card className="p-4 h-full transition-all group-hover:border-orange-300 group-hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Expiry Watch</span>
                <CalendarClock className="h-4 w-4 text-orange-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-orange-600">{expiringCount}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Expired / next 30 days</p>
            </Card>
          </Link>
          <Link to="/dashboard/notifications" className="group">
            <Card className="p-4 h-full transition-all group-hover:border-primary/40 group-hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Unread Alerts</span>
                <Bell className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-bold text-primary">{unreadCount}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Pending review</p>
            </Card>
          </Link>
        </section>
      )}

      {/* Quick Actions */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight">Quick Actions</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {QUICK_ACTIONS.map(({ to, label, desc, icon: Icon, tone }) => (
            <Link key={to} to={to} className="group">
              <Card className="flex h-full flex-col items-start p-3.5 transition-all group-hover:border-primary/40 group-hover:shadow-md">
                <div className={`mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold leading-tight">{label}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{desc}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Workspace Snapshot Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Inventory Value</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold">{formatCurrency(inv.inventoryCostValue)}</p>
          <p className="text-[11px] text-muted-foreground">{formatNumber(inv.totalAvailableUnits)} total units</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">30-Day Revenue</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold text-emerald-600">
            <ProtectedRevenue value={sales.totalRevenue} label="30-Day Revenue" />
          </p>
          <p className="text-[11px] text-muted-foreground">{sales.orderCount || 0} orders · {sales.profitMarginPercent || 0}% margin</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">RAG Documents</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold text-primary">{kb.completedDocuments || 0} indexed</p>
          <p className="text-[11px] text-muted-foreground">{formatNumber(kb.totalChunks)} searchable chunks</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Active Godowns</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold">{inv.totalWarehouses || 0}</p>
          <p className="text-[11px] text-muted-foreground">{inv.totalProducts || 0} active SKUs</p>
        </Card>
      </section>

      {/* Two-Column Live Feed */}
      <section className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="h-4 w-4 text-primary" />
                Recent AI Conversations
              </CardTitle>
              <CardDescription>Resume where you left off</CardDescription>
            </div>
            <Link to="/dashboard/ai-assistant" className="text-xs font-medium text-primary hover:underline">
              Open Chat
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {conversations.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No AI conversations yet. Ask your first question above!
              </p>
            ) : (
              conversations.map((c) => (
                <Link
                  key={c._id}
                  to={`/dashboard/ai-assistant?c=${encodeURIComponent(c._id)}`}
                  className="flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {c.mode} mode · {c.messageCount || 0} messages
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatRelativeTime(c.updatedAt)}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-amber-500" />
                Latest Alerts &amp; Activity
              </CardTitle>
              <CardDescription>Real-time stock, expiry &amp; document events</CardDescription>
            </div>
            <Link to="/dashboard/notifications" className="text-xs font-medium text-primary hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                All caught up! No recent alerts.
              </p>
            ) : (
              notifications.map((n) => (
                <Link
                  key={n._id}
                  to={n.link || "/dashboard/notifications"}
                  className="flex items-start justify-between gap-3 rounded-xl border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          n.severity === "critical"
                            ? "destructive"
                            : n.severity === "warning"
                            ? "warning"
                            : n.severity === "success"
                            ? "success"
                            : "default"
                        }
                        className="text-[9px] px-1.5 py-0"
                      >
                        {n.type}
                      </Badge>
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-primary" title="Unread" />
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold">{n.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{n.message}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* Workspace Modules Launchpad */}
      <section>
        <h2 className="mb-3 text-base font-semibold tracking-tight">Explore Workspace Modules</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULE_GROUPS.map(({ to, label, icon: Icon, meta }) => (
            <Link key={to} to={to} className="group">
              <Card className="flex items-center gap-3 p-3.5 transition-all group-hover:border-primary/40 group-hover:shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-slate-600 group-hover:bg-primary/10 group-hover:text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{label}</p>
                  <p className="text-[11px] text-muted-foreground">{meta}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
