import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  DollarSign,
  Package,
  AlertTriangle,
  BookOpen,
  Sparkles,
  TrendingUp,
  ArrowUpRight,
  CalendarClock,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatNumber, formatRelativeTime } from "@/lib/utils";
import ProtectedRevenue from "@/components/ui/ProtectedRevenue";

function KpiCard({ title, value, subtitle, icon: Icon, tone = "blue" }) {
  const toneClasses = {
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    violet: "bg-violet-50 text-violet-600",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${toneClasses[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/api/dashboard/summary")
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-destructive">{error}</p>
      </Card>
    );
  }

  const inv = data?.inventorySummary || {};
  const sales = data?.salesAnalytics || {};
  const kb = data?.kbSummary || {};

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Business Overview</h1>
          <p className="text-sm text-muted-foreground">
            Live inventory telemetry, 30-day revenue, and RAG knowledge readiness
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/dashboard/knowledge-base">
            <Button variant="outline" size="sm">
              <BookOpen className="h-4 w-4" />
              Upload Document
            </Button>
          </Link>
          <Link to="/dashboard/ai-assistant">
            <Button size="sm">
              <Sparkles className="h-4 w-4" />
              Smart Assistant
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Inventory Cost Value"
          value={formatCurrency(inv.inventoryCostValue)}
          subtitle={`${formatNumber(inv.totalAvailableUnits)} units across ${inv.totalWarehouses || 0} warehouse(s)`}
          icon={Package}
          tone="blue"
        />
        <KpiCard
          title="30-Day Revenue"
          value={<ProtectedRevenue value={sales.totalRevenue} label="30-Day Revenue" />}
          subtitle={`${sales.orderCount || 0} orders · ${sales.profitMarginPercent || 0}% margin`}
          icon={DollarSign}
          tone="emerald"
        />
        <KpiCard
          title="Low / Out of Stock"
          value={`${inv.lowStockCount || 0} / ${inv.outOfStockCount || 0}`}
          subtitle="SKU-warehouse alerts needing attention"
          icon={AlertTriangle}
          tone="amber"
        />
        <KpiCard
          title="Knowledge Base Vectors"
          value={formatNumber(kb.totalChunks)}
          subtitle={`${kb.completedDocuments || 0}/${kb.totalDocuments || 0} documents indexed`}
          icon={BookOpen}
          tone="violet"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>Revenue & Profit Trend</CardTitle>
              <CardDescription>Daily sales performance (last 30 days)</CardDescription>
            </div>
            <Link
              to="/dashboard/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Full Report <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="h-72">
            {sales.dailySeries?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sales.dailySeries}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="profFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#revFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    name="Gross Profit"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#profFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Record your first sales order to visualize revenue trends.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Top Selling Products
            </CardTitle>
            <CardDescription>By units sold (last 30 days)</CardDescription>
          </CardHeader>
          <CardContent>
            {data?.topSelling?.length > 0 ? (
              <div className="space-y-3">
                {data.topSelling.map((item) => (
                  <div
                    key={String(item.productId)}
                    className="flex items-center justify-between rounded-lg border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.productName || "Product"}
                      </p>
                      <p className="text-xs text-muted-foreground">{item.sku}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">
                        {formatNumber(item.unitsSold)} units
                      </p>
                      <p className="text-xs text-emerald-600">
                        {formatCurrency(item.revenue)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No completed sales yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Low Stock Watchlist</CardTitle>
              <CardDescription>Products at or below reorder threshold</CardDescription>
            </div>
            <Link
              to="/dashboard/inventory"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage Stock
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead className="text-right">Stock / ROP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.lowStock?.length > 0 ? (
                  data.lowStock.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <p className="font-medium text-xs">{item.productName}</p>
                        <p className="text-[11px] text-muted-foreground">{item.sku}</p>
                      </TableCell>
                      <TableCell className="text-xs">{item.warehouseName}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="warning">
                          {item.availableQuantity} / {item.reorderPoint}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-6">
                      All products are above reorder levels.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-amber-500" />
                Recent Stock Movements
              </CardTitle>
              <CardDescription>Latest immutable ledger transactions</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.recentTransactions?.length > 0 ? (
                  data.recentTransactions.map((t) => (
                    <TableRow key={String(t._id)}>
                      <TableCell>
                        <p className="font-medium text-xs">
                          {t.productId?.name || "—"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatRelativeTime(t.createdAt)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {t.transactionType}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={`text-right text-xs font-semibold ${
                          t.quantity >= 0 ? "text-emerald-600" : "text-red-600"
                        }`}
                      >
                        {t.quantity >= 0 ? `+${t.quantity}` : t.quantity}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-6">
                      No stock movements recorded yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
