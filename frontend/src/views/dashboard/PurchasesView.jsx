import { useEffect, useState } from "react";
import { Plus, CheckCircle2 } from "lucide-react";
import {
  Button, Card, CardContent, Input, Label, Badge, Modal, Alert, Select,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function PurchasesPage() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({
    supplierId: "", warehouseId: "", productId: "", quantity: "10", unitCost: "0", status: "ORDERED", notes: "",
  });

  async function load() {
    const [oRes, sRes, wRes, pRes] = await Promise.all([
      apiFetch("/api/purchases").catch(() => ({ orders: [] })),
      apiFetch("/api/suppliers").catch(() => ({ suppliers: [] })),
      apiFetch("/api/warehouses").catch(() => ({ warehouses: [] })),
      apiFetch("/api/products").catch(() => ({ products: [] })),
    ]);
    setOrders(oRes.orders || []);
    setSuppliers(sRes.suppliers || []);
    setWarehouses(wRes.warehouses || []);
    setProducts(pRes.products || []);
  }
  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/purchases", {
        method: "POST",
        body: JSON.stringify({
          supplierId: form.supplierId,
          warehouseId: form.warehouseId,
          status: form.status,
          notes: form.notes,
          items: [{ productId: form.productId, quantity: Number(form.quantity), unitCost: Number(form.unitCost) }],
        }),
      });
      setOpen(false);
      setFeedback({ type: "success", message: "Purchase order created." });
      load();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleReceive(orderId) {
    try {
      await apiFetch("/api/purchases", { method: "PATCH", body: JSON.stringify({ orderId }) });
      setFeedback({ type: "success", message: "Order received and inventory replenished." });
      load();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Purchase Orders</h1>
          <p className="text-sm text-muted-foreground">Create POs and receive stock directly into warehouses</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New Purchase Order</Button>
      </div>
      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO #</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">No purchase orders yet.</TableCell></TableRow>
              ) : (
                orders.map((po) => (
                  <TableRow key={po._id}>
                    <TableCell className="font-mono text-xs">{po.orderNumber}</TableCell>
                    <TableCell className="text-xs font-medium">{po.supplierId?.name || "—"}</TableCell>
                    <TableCell className="text-xs">{po.warehouseId?.name || "—"}</TableCell>
                    <TableCell className="text-right text-xs font-semibold">{formatCurrency(po.totalAmount)}</TableCell>
                    <TableCell>
                      <Badge variant={po.status === "RECEIVED" ? "success" : po.status === "ORDERED" ? "warning" : "secondary"}>
                        {po.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(po.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      {po.status === "ORDERED" && (
                        <Button size="sm" variant="outline" onClick={() => handleReceive(po._id)}>
                          <CheckCircle2 className="h-3.5 w-3.5" />Receive
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Purchase Order">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="space-y-1">
            <Label>Supplier *</Label>
            <Select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
              <option value="">Select supplier</option>
              {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Destination Warehouse *</Label>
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
                setForm({ ...form, productId: e.target.value, unitCost: String(prod?.costPrice || 0) });
              }}
            >
              <option value="">Select product</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Quantity *</Label><Input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
            <div className="space-y-1"><Label>Unit Cost *</Label><Input type="number" step="0.01" required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></div>
          </div>
          <div className="space-y-1">
            <Label>Initial Status</Label>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ORDERED">Ordered (pending delivery)</option>
              <option value="RECEIVED">Received (increment stock now)</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Create PO</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
