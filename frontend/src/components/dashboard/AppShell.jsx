import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Home,
  LayoutDashboard,
  Package,
  Tags,
  Boxes,
  Truck,
  ShoppingCart,
  Receipt,
  Warehouse,
  ArrowLeftRight,
  CalendarClock,
  Bell,
  BarChart3,
  BookOpen,
  Sparkles,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, setStoredToken } from "@/lib/api-client";
import { useAppStore } from "@/store/useAppStore";
import { Badge } from "@/components/ui/primitives";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard/home", label: "Home", icon: Home },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "AI & Knowledge",
    items: [
      { href: "/dashboard/ai-assistant", label: "AI Assistant", icon: Sparkles, highlight: true },
      { href: "/dashboard/knowledge-base", label: "Knowledge Base", icon: BookOpen },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/products", label: "Products", icon: Package },
      { href: "/dashboard/categories", label: "Categories", icon: Tags },
      { href: "/dashboard/inventory", label: "Inventory", icon: Boxes },
      { href: "/dashboard/warehouses", label: "Warehouses", icon: Warehouse },
      { href: "/dashboard/transfers", label: "Stock Transfers", icon: ArrowLeftRight },
      { href: "/dashboard/expiry", label: "Expiry Alerts", icon: CalendarClock },
    ],
  },
  {
    label: "Supply & Sales",
    items: [
      { href: "/dashboard/suppliers", label: "Suppliers", icon: Truck },
      { href: "/dashboard/purchases", label: "Purchase Orders", icon: ShoppingCart },
      { href: "/dashboard/sales", label: "Sales", icon: Receipt },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, setUser, unreadNotifications, setUnreadNotifications, reset } =
    useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const data = await apiFetch("/api/auth/me");
        if (!active) return;
        setUser(data.user);
        apiFetch("/api/notifications")
          .then((n) => active && setUnreadNotifications(n.unreadCount || 0))
          .catch(() => {});
      } catch {
        if (active) navigate("/login", { replace: true });
      } finally {
        if (active) setBooting(false);
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, [navigate, setUser, setUnreadNotifications]);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setStoredToken("");
    reset();
    navigate("/login");
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading StockSense...</p>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b px-5">
        <Link to="/dashboard/home" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
            <Warehouse className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold leading-none">StockSense</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground truncate max-w-[130px]">
              {user?.businessName || "Workspace"}
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden rounded-md p-1 text-muted-foreground"
          onClick={() => setMobileOpen(false)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ href, label, icon: Icon, highlight }) => {
                const isActive =
                  href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    to={href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-slate-600 hover:bg-muted hover:text-foreground",
                      highlight && !isActive && "text-blue-700"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {label}
                    </span>
                    {href === "/dashboard/notifications" && unreadNotifications > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-white">
                        {unreadNotifications}
                      </span>
                    )}
                    {highlight && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                        AI
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t p-3">
        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{user?.name}</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <Badge variant="outline" className="px-1.5 py-0 text-[9px]">
                {user?.role}
              </Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-card hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r bg-card sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[min(18rem,82vw)] bg-card h-[100dvh] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b bg-card/90 px-3 sm:px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border p-2 text-muted-foreground hover:bg-muted lg:hidden shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link to="/" className="truncate text-sm font-medium text-muted-foreground hover:text-foreground">
              {user?.businessName}
            </Link>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/"
              className="hidden md:inline-flex items-center rounded-lg border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Home
            </Link>
            <Link
              to="/dashboard/knowledge-base"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              Knowledge Base
            </Link>
            <Link
              to="/dashboard/ai-assistant"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-primary/90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ask AI</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 lg:p-6 max-w-[1440px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
