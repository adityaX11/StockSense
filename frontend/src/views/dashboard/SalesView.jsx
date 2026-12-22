import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import {
  Button, Card, CardContent, Input, Label, Badge, Modal, Alert, Select,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/utils";
import ProtectedRevenue from "@/components/ui/ProtectedRevenue";

export default function SalesPage() {
  const [sales, setSales] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({
    customerName: "Walk-in Customer", warehouseId: "", productId: "", quantity: "1", unitPrice: "0", paymentMethod: "CARD",
  });

  async function load() {
    const [sRes, pRes, wRes] = await Promise.all([
      apiFetch("/api/sales").catch(() => ({ sales: [], analytics: {} })),
      apiFetch("/api/products").catch(() => ({ products: [] })),
      apiFetch("/api/warehouses").catch(() => ({ warehouses: [] })),
    ]);
    setSales(sRes.sales || []);
    setAnalytics(sRes.analytics || {});
    setProducts(pRes.products || []);
    setWarehouses(wRes.warehouses || []);
  }
  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/sales", {
        method: "POST",
        body: JSON.stringify({
          customerName: form.customerName,
          warehouseId: form.warehouseId,
          paymentMethod: form.paymentMethod,
          items: [{ productId: form.productId, quantity: Number(form.quantity), unitPrice: Number(form.unitPrice) }],
        }),
      });
      setOpen(false);
      setFeedback({ type: "success", message: "Sale recorded and stock deducted." });
      load();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sales Orders</h1>
          <p className="text-sm text-muted-foreground">Track invoices, gross margins, and real-time stock deductions</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Record Sale</Button>
      </div>
      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-muted-foreground">30d Revenue</p><p className="text-xl font-bold mt-1"><ProtectedRevenue value={analytics.totalRevenue} label="30-Day Revenue" /></p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">30d Gross Profit</p><p className="text-xl font-bold mt-1 text-emerald-600"><ProtectedRevenue value={analytics.totalProfit} label="30-Day Gross Profit" /></p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Avg Order Value</p><p className="text-xl font-bold mt-1">{formatCurrency(analytics.avgOrderValue)}</p></Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Profit</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sales.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">No sales recorded yet.</TableCell></TableRow>
              ) : (
                sales.map((s) => (
                  <TableRow key={s._id}>
                    <TableCell className="font-mono text-xs">{s.invoiceNumber}</TableCell>
                    <TableCell className="text-xs font-medium">{s.customerName}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{s.paymentMethod}</Badge></TableCell>
                    <TableCell className="text-right text-xs font-semibold">{formatCurrency(s.totalAmount)}</TableCell>
                    <TableCell className="text-right text-xs text-emerald-600">{formatCurrency(s.grossProfit)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(s.saleDate)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Record New Sale">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="space-y-1"><Label>Customer Name</Label><Input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Warehouse *</Label>
            <Select required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
              <option value="">Select warehouse</option>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Product *</Label>
            <Select
              required
              value={form.productId}
              onChange={(e) => {
                const prod = products.find((p) => p._id === e.target.value);
                setForm({ ...form, productId: e.target.value, unitPrice: String(prod?.sellingPrice || 0) });
              }}
            >
              <option value="">Select product</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.totalStock} in stock)</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Quantity *</Label><Input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
            <div className="space-y-1"><Label>Unit Price *</Label><Input type="number" step="0.01" required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></div>
          </div>
          <div className="space-y-1">
            <Label>Payment Method</Label>
            <Select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CREDIT">Credit</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Complete Sale</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
