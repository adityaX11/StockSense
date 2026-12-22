import { useCallback, useEffect, useState } from "react";
import { Plus, Search, Trash2, Loader2, Package } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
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
  EmptyState,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/utils";

const EMPTY_FORM = {
  sku: "",
  name: "",
  categoryId: "",
  supplierId: "",
  unit: "pcs",
  costPrice: "",
  sellingPrice: "",
  reorderPoint: "10",
  reorderQuantity: "20",
  initialQuantity: "0",
  warehouseId: "",
  expiryDate: "",
  batchNumber: "",
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const [pRes, cRes, sRes, wRes] = await Promise.all([
        apiFetch(`/api/products${qs}`),
        apiFetch("/api/categories"),
        apiFetch("/api/suppliers"),
        apiFetch("/api/warehouses"),
      ]);
      setProducts(pRes.products || []);
      setCategories(cRes.categories || []);
      setSuppliers(sRes.suppliers || []);
      setWarehouses(wRes.warehouses || []);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch("/api/products", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || null,
          supplierId: form.supplierId || null,
          warehouseId: form.warehouseId || null,
          expiryDate: form.expiryDate || null,
        }),
      });
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setFeedback({ type: "success", message: "Product added to catalog." });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Archive this product?")) return;
    try {
      await apiFetch(`/api/products/${id}`, { method: "DELETE" });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products</h1>
          <p className="text-sm text-muted-foreground">
            Manage SKUs, pricing, reorder thresholds, and supplier links
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <Card>
        <CardHeader className="pb-3">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or SKU..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : products.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No products yet"
                description="Add your first SKU to begin tracking stock levels and sales."
                action={<Button onClick={() => setModalOpen(true)}>Add Product</Button>}
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product / SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Cost / Price</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => {
                  const low = p.totalStock > 0 && p.totalStock <= p.reorderPoint;
                  const out = p.totalStock === 0;
                  return (
                    <TableRow key={p._id}>
                      <TableCell>
                        <p className="font-medium text-sm">{p.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{p.sku}</p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {p.categoryId?.name || "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="text-muted-foreground">
                          {formatCurrency(p.costPrice)}
                        </span>{" "}
                        /{" "}
                        <span className="font-semibold">
                          {formatCurrency(p.sellingPrice)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            out ? "destructive" : low ? "warning" : "success"
                          }
                        >
                          {p.totalStock} {p.unit}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {p.expiryDate ? formatDate(p.expiryDate) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(p._id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New Product"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <Label>SKU *</Label>
            <Input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="LAP-001" />
          </div>
          <div className="space-y-1">
            <Label>Product Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="ThinkPad X1 Carbon" />
          </div>
          <div className="space-y-1">
            <Label>Category</Label>
            <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">None</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Supplier</Label>
            <Select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
              <option value="">None</option>
              {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Cost Price *</Label>
            <Input type="number" step="0.01" required value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Selling Price *</Label>
            <Input type="number" step="0.01" required value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Reorder Point</Label>
            <Input type="number" value={form.reorderPoint} onChange={(e) => setForm({ ...form, reorderPoint: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Reorder Quantity</Label>
            <Input type="number" value={form.reorderQuantity} onChange={(e) => setForm({ ...form, reorderQuantity: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Initial Stock</Label>
            <Input type="number" value={form.initialQuantity} onChange={(e) => setForm({ ...form, initialQuantity: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Warehouse</Label>
            <Select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
              <option value="">Default Warehouse</option>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Expiry Date (optional)</Label>
            <Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Unit</Label>
            <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="pcs" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Product
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
