import { useEffect, useState } from "react";
import { Plus, Loader2 } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Badge,
  Modal,
  Alert,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatRelativeTime } from "@/lib/utils";

export default function InventoryPage() {
  const [inventory, setInventory] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({});
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({
    productId: "",
    warehouseId: "",
    transactionType: "PURCHASE_IN",
    quantity: "10",
    notes: "",
  });

  async function load() {
    try {
      const [invRes, pRes, wRes] = await Promise.all([
        apiFetch("/api/inventory"),
        apiFetch("/api/products"),
        apiFetch("/api/warehouses"),
      ]);
      setInventory(invRes.inventory || []);
      setTransactions(invRes.transactions || []);
      setSummary(invRes.summary || {});
      setProducts(pRes.products || []);
      setWarehouses(wRes.warehouses || []);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdjust(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/inventory", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      setFeedback({ type: "success", message: "Stock level updated and logged." });
      load();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory Ledger</h1>
          <p className="text-sm text-muted-foreground">
            Per-warehouse stock quantities and immutable transaction history
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Adjust Stock
        </Button>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted-foreground">Available Units</p><p className="text-xl font-bold mt-1">{summary.totalAvailableUnits || 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Cost Value</p><p className="text-xl font-bold mt-1">{formatCurrency(summary.inventoryCostValue)}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Low Stock</p><p className="text-xl font-bold mt-1 text-amber-600">{summary.lowStockCount || 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Out of Stock</p><p className="text-xl font-bold mt-1 text-red-600">{summary.outOfStockCount || 0}</p></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Stock Balances</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Reserved</TableHead>
                  <TableHead className="text-right">Damaged</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inventory.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">No inventory records yet.</TableCell></TableRow>
                ) : (
                  inventory.map((row) => (
                    <TableRow key={row._id}>
                      <TableCell>
                        <p className="text-sm font-medium">{row.productId?.name || "—"}</p>
                        <p className="text-xs font-mono text-muted-foreground">{row.productId?.sku}</p>
                      </TableCell>
                      <TableCell className="text-xs">{row.warehouseId?.name || "—"}</TableCell>
                      <TableCell className="text-right font-semibold">{row.availableQuantity}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.reservedQuantity}</TableCell>
                      <TableCell className="text-right text-red-600">{row.damagedQuantity}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead className="text-right">Change</TableHead>
                <TableHead className="text-right">New Balance</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((t) => (
                <TableRow key={t._id}>
                  <TableCell className="text-xs font-medium">{t.productId?.name || "—"}</TableCell>
                  <TableCell><Badge variant="outline" className="text-[10px]">{t.transactionType}</Badge></TableCell>
                  <TableCell className="text-xs">{t.warehouseId?.name || "—"}</TableCell>
                  <TableCell className={`text-right text-xs font-semibold ${t.quantity >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                    {t.quantity >= 0 ? `+${t.quantity}` : t.quantity}
                  </TableCell>
                  <TableCell className="text-right text-xs">{t.newQuantity}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatRelativeTime(t.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Adjust Inventory Stock">
        <form onSubmit={handleAdjust} className="space-y-3.5">
          <div className="space-y-1">
            <Label>Product *</Label>
            <Select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">Select product</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Warehouse *</Label>
            <Select required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
              <option value="">Select warehouse</option>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Transaction Type</Label>
              <Select value={form.transactionType} onChange={(e) => setForm({ ...form, transactionType: e.target.value })}>
                <option value="PURCHASE_IN">Purchase In (+)</option>
                <option value="RETURN_IN">Return In (+)</option>
                <option value="SALE_OUT">Sale Out (-)</option>
                <option value="DAMAGE">Damage (-)</option>
                <option value="ADJUSTMENT">Manual Adjustment (+/-)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Quantity *</Label>
              <Input type="number" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Cycle count correction" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Apply Adjustment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
