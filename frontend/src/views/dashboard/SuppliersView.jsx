import { useEffect, useState } from "react";
import { Plus, Truck, Trash2 } from "lucide-react";
import {
  Button, Card, CardContent, Input, Label, Badge, Modal, Alert,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency } from "@/lib/utils";

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "", contactPerson: "", email: "", phone: "", leadTimeDays: "7",
    paymentTerms: "Net 30", minimumOrderValue: "0",
  });

  async function load() {
    const data = await apiFetch("/api/suppliers").catch(() => ({ suppliers: [] }));
    setSuppliers(data.suppliers || []);
  }
  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/suppliers", { method: "POST", body: JSON.stringify(form) });
      setOpen(false);
      setForm({ name: "", contactPerson: "", email: "", phone: "", leadTimeDays: "7", paymentTerms: "Net 30", minimumOrderValue: "0" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Archive this supplier?")) return;
    await apiFetch(`/api/suppliers?id=${id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    load();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><Truck className="h-6 w-6 text-primary" />Suppliers</h1>
          <p className="text-sm text-muted-foreground">Manage vendor contacts, lead times, and order minimums</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add Supplier</Button>
      </div>
      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Lead Time</TableHead>
                <TableHead>Terms</TableHead>
                <TableHead>Min Order</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suppliers.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">No suppliers added yet.</TableCell></TableRow>
              ) : (
                suppliers.map((s) => (
                  <TableRow key={s._id}>
                    <TableCell className="font-medium text-sm">{s.name}</TableCell>
                    <TableCell className="text-xs">
                      <p>{s.contactPerson || "—"}</p>
                      <p className="text-muted-foreground">{s.email || s.phone || ""}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline">{s.leadTimeDays} days</Badge></TableCell>
                    <TableCell className="text-xs">{s.paymentTerms}</TableCell>
                    <TableCell className="text-xs">{formatCurrency(s.minimumOrderValue)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(s._id)}>
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Supplier">
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2 space-y-1"><Label>Company Name *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="space-y-1"><Label>Contact Person</Label><Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
          <div className="space-y-1"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="space-y-1"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="space-y-1"><Label>Lead Time (days)</Label><Input type="number" value={form.leadTimeDays} onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })} /></div>
          <div className="space-y-1"><Label>Payment Terms</Label><Input value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} /></div>
          <div className="space-y-1"><Label>Min Order Value</Label><Input type="number" step="0.01" value={form.minimumOrderValue} onChange={(e) => setForm({ ...form, minimumOrderValue: e.target.value })} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Save Supplier</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
