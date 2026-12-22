import { useEffect, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription, Select, Alert,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatNumber } from "@/lib/utils";
import ProtectedRevenue from "@/components/ui/ProtectedRevenue";

export default function AnalyticsPage() {
  const [days, setDays] = useState("30");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    apiFetch(`/api/analytics?days=${days}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [days]);

  if (error) {
    return <Alert variant="warning">{error}</Alert>;
  }

  const sales = data?.salesAnalytics || {};
  const purchase = data?.purchaseSummary || {};

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics & Reports</h1>
          <p className="text-sm text-muted-foreground">Revenue velocity, margins, slow-moving capital, and procurement spend</p>
        </div>
        <Select className="w-40" value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted-foreground">Revenue</p><p className="text-xl font-bold mt-1"><ProtectedRevenue value={sales.totalRevenue} label="Total Revenue" /></p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Gross Profit</p><p className="text-xl font-bold mt-1 text-emerald-600"><ProtectedRevenue value={sales.totalProfit} label="Gross Profit" /></p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Margin %</p><p className="text-xl font-bold mt-1">{sales.profitMarginPercent || 0}%</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Purchase Spend</p><p className="text-xl font-bold mt-1">{formatCurrency(purchase.totalSpend)}</p></Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Top Selling SKUs</CardTitle><CardDescription>Revenue contribution</CardDescription></CardHeader>
          <CardContent className="h-72">
            {data?.topSelling?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topSelling}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="sku" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue (₹)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-xs text-muted-foreground">No sales data yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Slow-Moving Inventory</CardTitle><CardDescription>Tied-up working capital in stock</CardDescription></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">In Stock</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Tied Capital</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.slowMoving?.length > 0 ? (
                  data.slowMoving.map((item) => (
                    <TableRow key={item.productId}>
                      <TableCell className="text-xs font-medium">{item.productName}</TableCell>
                      <TableCell className="text-right text-xs">{formatNumber(item.availableQuantity)}</TableCell>
                      <TableCell className="text-right text-xs">{formatNumber(item.unitsSold)}</TableCell>
                      <TableCell className="text-right text-xs font-semibold text-amber-600">{formatCurrency(item.tiedUpValue)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground">No slow-moving stock detected.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
