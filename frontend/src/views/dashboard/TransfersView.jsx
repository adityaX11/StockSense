import { useEffect, useState } from "react";
import { ArrowLeftRight, Plus } from "lucide-react";
import {
  Button, Card, CardContent, Input, Label, Badge, Modal, Alert, Select,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";

export default function TransfersPage() {
  const [transfers, setTransfers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({ productId: "", fromWarehouseId: "", toWarehouseId: "", quantity: "1", notes: "" });

  async function load() {
    const [tRes, pRes, wRes] = await Promise.all([
      apiFetch("/api/transfers").catch(() => ({ transfers: [] })),
      apiFetch("/api/products").catch(() => ({ products: [] })),
      apiFetch("/api/warehouses").catch(() => ({ warehouses: [] })),
    ]);
    setTransfers(tRes.transfers || []);
    setProducts(pRes.products || []);
    setWarehouses(wRes.warehouses || []);
  }
  useEffect(() => { load(); }, []);

  async function handleTransfer(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/transfers", { method: "POST", body: JSON.stringify(form) });
      setOpen(false);
      setFeedback({ type: "success", message: "Stock transfer completed atomically." });
      load();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stock Transfers</h1>
          <p className="text-sm text-muted-foreground">Move inventory between warehouses with full audit trail</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New Transfer</Button>
      </div>
      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transfer #</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Route</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">No stock transfers yet.</TableCell></TableRow>
              ) : (
                transfers.map((t) => (
                  <TableRow key={t._id}>
                    <TableCell className="font-mono text-xs">{t.transferNumber}</TableCell>
                    <TableCell className="text-xs font-medium">{t.productId?.name || "—"}</TableCell>
                    <TableCell className="text-xs">
                      {t.fromWarehouseId?.name} <ArrowLeftRight className="inline h-3 w-3 mx-1 text-muted-foreground" /> {t.toWarehouseId?.name}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold">{t.quantity}</TableCell>
                    <TableCell><Badge variant="success">{t.status}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(t.createdAt)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Transfer Stock Between Warehouses">
        <form onSubmit={handleTransfer} className="space-y-3">
          <div className="space-y-1">
            <Label>Product *</Label>
            <Select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">Select product</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>From Warehouse *</Label>
              <Select required value={form.fromWarehouseId} onChange={(e) => setForm({ ...form, fromWarehouseId: e.target.value })}>
                <option value="">Source</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>To Warehouse *</Label>
              <Select required value={form.toWarehouseId} onChange={(e) => setForm({ ...form, toWarehouseId: e.target.value })}>
                <option value="">Destination</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
              </Select>
            </div>
          </div>
          <div className="space-y-1"><Label>Quantity *</Label><Input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="space-y-1"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Execute Transfer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
