import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Warehouse as WarehouseIcon,
  Minus,
  Package,
  Search,
  Layers,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Badge,
  Modal,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

export default function WarehousesView() {
  const [warehouses, setWarehouses] = useState([]);
  const [orgTotals, setOrgTotals] = useState({ totalUnits: 0, totalValue: 0, totalWarehouses: 0 });
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    location: "",
    managerName: "",
    capacity: "10000",
  });

  // Real-time stock action modal (Sell / Restock / Damage)
  const [actionModal, setActionModal] = useState({
    open: false,
    item: null,
    type: "SALE_OUT", // SALE_OUT | PURCHASE_IN | DAMAGE
    quantity: "1",
    notes: "",
    saving: false,
  });

  const loadWarehouses = useCallback(async () => {
    try {
      const data = await apiFetch("/api/warehouses");
      const list = data.warehouses || [];
      setWarehouses(list);
      setOrgTotals(data.orgTotals || { totalUnits: 0, totalValue: 0, totalWarehouses: list.length });
      if (list.length > 0) {
        setSelectedId((prev) => prev || list[0]._id);
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }, []);

  const loadWarehouseDetail = useCallback(async (id) => {
    if (!id) return;
    setLoadingDetail(true);
    try {
      const data = await apiFetch(`/api/warehouses/${id}/stock`);
      setDetail(data);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadWarehouses();
  }, [loadWarehouses]);

  useEffect(() => {
    if (selectedId) {
      setCategoryFilter("ALL");
      setSearch("");
      loadWarehouseDetail(selectedId);
    }
  }, [selectedId, loadWarehouseDetail]);

  async function handleCreateWarehouse(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiFetch("/api/warehouses", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setCreateOpen(false);
      setForm({ name: "", code: "", location: "", managerName: "", capacity: "10000" });
      setFeedback({ type: "success", message: `Warehouse "${res.warehouse.name}" created.` });
      await loadWarehouses();
      setSelectedId(res.warehouse._id);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function openStockAction(item, type) {
    setActionModal({
      open: true,
      item,
      type,
      quantity: "1",
      notes: "",
      saving: false,
    });
  }

  async function handleStockSubmit(e) {
    e.preventDefault();
    const qty = Number(actionModal.quantity);
    if (!actionModal.item || !selectedId || !qty || qty <= 0) return;

    setActionModal((prev) => ({ ...prev, saving: true }));
    setFeedback(null);

    try {
      await apiFetch("/api/inventory", {
        method: "POST",
        body: JSON.stringify({
          productId: actionModal.item.productId,
          warehouseId: selectedId,
          transactionType: actionModal.type,
          quantity: qty,
          notes:
            actionModal.notes.trim() ||
            (actionModal.type === "SALE_OUT"
              ? `Quick sale from ${detail?.warehouse?.name}`
              : actionModal.type === "PURCHASE_IN"
              ? `Quick restock at ${detail?.warehouse?.name}`
              : `Damage recorded at ${detail?.warehouse?.name}`),
        }),
      });

      const actionLabel =
        actionModal.type === "SALE_OUT"
          ? `Sold ${qty}`
          : actionModal.type === "PURCHASE_IN"
          ? `Added ${qty}`
          : `Marked ${qty} damaged`;

      setActionModal({ open: false, item: null, type: "SALE_OUT", quantity: "1", notes: "", saving: false });
      setFeedback({
        type: "success",
        message: `${actionLabel} ${actionModal.item.unit}(s) of "${actionModal.item.name}". Both warehouse stock and overall org total updated in real time!`,
      });

      // Refresh BOTH warehouse breakdown AND org-wide totals immediately
      await Promise.all([loadWarehouses(), loadWarehouseDetail(selectedId)]);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
      setActionModal((prev) => ({ ...prev, saving: false }));
    }
  }

  const filteredItems = useMemo(() => {
    const list = detail?.items || [];
    const q = search.trim().toLowerCase();
    return list.filter((it) => {
      const catOk = categoryFilter === "ALL" || it.categoryName === categoryFilter;
      const searchOk =
        !q ||
        it.name.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        it.categoryName.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [detail, categoryFilter, search]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Warehouses &amp; Live Stock</h1>
          <p className="text-sm text-muted-foreground">
            Inspect items by category in each godown and sell/restock in real time (synced with overall org totals)
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Warehouse
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type}>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm">
              {feedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              {feedback.message}
            </span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs underline shrink-0">
              Dismiss
            </button>
          </div>
        </Alert>
      )}

      {/* Overall Org Stock Summary Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card className="p-4 border-primary/20 bg-primary/[0.02]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Overall Org Stock (All Warehouses)
          </p>
          <p className="mt-1 text-2xl font-bold text-primary">
            {formatNumber(orgTotals.totalUnits)} <span className="text-sm font-medium text-muted-foreground">units</span>
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Overall Org Stock Value
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {formatCurrency(orgTotals.totalValue)}
          </p>
        </Card>
        <Card className="p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Active Warehouses / Godowns
          </p>
          <p className="mt-1 text-2xl font-bold">{orgTotals.totalWarehouses}</p>
        </Card>
      </div>

      {/* Warehouse Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {warehouses.map((w) => {
          const isSelected = selectedId === w._id;
          return (
            <Card
              key={w._id}
              onClick={() => setSelectedId(w._id)}
              className={cn(
                "cursor-pointer p-5 space-y-3 transition-all hover:shadow-md",
                isSelected
                  ? "border-2 border-primary ring-2 ring-primary/15 shadow-md"
                  : "hover:border-primary/40"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      isSelected ? "bg-primary text-white" : "bg-primary/10 text-primary"
                    )}
                  >
                    <WarehouseIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm truncate">{w.name}</h3>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {w.code}
                    </Badge>
                  </div>
                </div>
                {isSelected && (
                  <Badge variant="default" className="text-[10px] shrink-0">
                    Selected
                  </Badge>
                )}
              </div>

              <p className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                <MapPin className="h-3 w-3 shrink-0" />
                {w.location || "No address set"}
              </p>

              {/* Category Chips */}
              {w.categories?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {w.categories.slice(0, 4).map((cat) => (
                    <span
                      key={cat.name}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium bg-muted/40"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || "#64748b" }}
                      />
                      {cat.name}: <strong>{cat.units}</strong>
                    </span>
                  ))}
                  {w.categories.length > 4 && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                      +{w.categories.length - 4} more
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground italic">No stocked categories yet</p>
              )}

              <div className="flex items-center justify-between border-t pt-3 text-xs">
                <span><strong>{formatNumber(w.totalUnits)}</strong> units</span>
                <span><strong>{w.skuCount}</strong> SKUs</span>
                <span className="font-semibold text-emerald-700">
                  {formatCurrency(w.totalValue)}
                </span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Selected Warehouse Live Stock & Category Inspector */}
      {selectedId && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-muted/20 pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Layers className="h-5 w-5 text-primary" />
                  {detail?.warehouse?.name || "Warehouse Stock"}
                </CardTitle>
                <CardDescription>
                  {detail?.warehouse?.managerName
                    ? `Manager: ${detail.warehouse.managerName} · `
                    : ""}
                  {detail?.warehouseTotals?.totalUnits ?? 0} units ({detail?.warehouseTotals?.totalSkus ?? 0} SKUs) worth{" "}
                  <strong>{formatCurrency(detail?.warehouseTotals?.totalValue)}</strong> in this godown
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Filter item, SKU, category..."
                  className="pl-9 bg-white"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Category Breakdown Filter Pills */}
            {detail?.categoryBreakdown?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("ALL")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                    categoryFilter === "ALL"
                      ? "border-primary bg-primary text-white shadow-sm"
                      : "bg-white hover:bg-muted text-slate-700"
                  )}
                >
                  All Categories ({detail.warehouseTotals.totalUnits})
                </button>
                {detail.categoryBreakdown.map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setCategoryFilter(cat.name)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                      categoryFilter === cat.name
                        ? "border-primary bg-primary/10 text-primary shadow-sm"
                        : "bg-white hover:bg-muted text-slate-700"
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color || "#64748b" }}
                    />
                    <span>{cat.name}</span>
                    <span className="rounded bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold">
                      {cat.totalUnits} u · {cat.skuCount} SKU
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardHeader>

          <CardContent className="p-0">
            {loadingDetail ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Package className="mx-auto mb-2 h-8 w-8 opacity-40" />
                No matching items found in this warehouse.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / SKU</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">In This Godown</TableHead>
                    <TableHead className="text-right">Overall Org Stock</TableHead>
                    <TableHead className="text-right">Stock Value</TableHead>
                    <TableHead className="text-right">Real-Time Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const isOut = item.availableQuantity === 0;
                    const isLow = item.availableQuantity > 0 && item.availableQuantity <= item.reorderPoint;
                    return (
                      <TableRow key={item.inventoryId}>
                        <TableCell>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {item.sku} · {formatCurrency(item.sellingPrice)}/{item.unit}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: item.categoryColor }}
                            />
                            {item.categoryName}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={isOut ? "destructive" : isLow ? "warning" : "success"}>
                            {formatNumber(item.availableQuantity)} {item.unit}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold text-slate-700">
                          {formatNumber(item.orgTotalAvailable)} {item.unit}
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium">
                          {formatCurrency(item.stockValue)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={item.availableQuantity <= 0}
                              onClick={() => openStockAction(item, "SALE_OUT")}
                              className="h-7 px-2.5 text-xs text-red-700 border-red-200 hover:bg-red-50"
                            >
                              <Minus className="h-3 w-3" />
                              Sell
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openStockAction(item, "PURCHASE_IN")}
                              className="h-7 px-2.5 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                            >
                              <Plus className="h-3 w-3" />
                              Add
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Warehouse Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Warehouse / Godown">
        <form onSubmit={handleCreateWarehouse} className="space-y-3">
          <div className="space-y-1">
            <Label>Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pune Hadapsar Godown" />
          </div>
          <div className="space-y-1">
            <Label>Code *</Label>
            <Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PNQ-GDN-04" />
          </div>
          <div className="space-y-1">
            <Label>Location</Label>
            <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Manager</Label>
              <Input value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Capacity</Label>
              <Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>

      {/* Real-Time Stock Update Modal (Sell / Add / Damage) */}
      <Modal
        open={actionModal.open}
        onClose={() => setActionModal((p) => ({ ...p, open: false }))}
        title={
          actionModal.type === "SALE_OUT"
            ? "Quick Sell / Dispatch Stock"
            : actionModal.type === "PURCHASE_IN"
            ? "Quick Stock In / Restock"
            : "Record Damaged Stock"
        }
        description={
          actionModal.item
            ? `${actionModal.item.name} (${actionModal.item.sku}) at ${detail?.warehouse?.name}`
            : ""
        }
      >
        {actionModal.item && (
          <form onSubmit={handleStockSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border bg-muted/30 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">This Godown Now</p>
                <p className="text-base font-bold">
                  {actionModal.item.availableQuantity} {actionModal.item.unit}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Overall Org Total Now</p>
                <p className="text-base font-bold text-primary">
                  {actionModal.item.orgTotalAvailable} {actionModal.item.unit}
                </p>
              </div>
            </div>

            <div className="flex gap-1.5 rounded-lg bg-muted p-1">
              {[
                { id: "SALE_OUT", label: "Sell (-)" },
                { id: "PURCHASE_IN", label: "Restock (+)" },
                { id: "DAMAGE", label: "Damage (-)" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActionModal((p) => ({ ...p, type: tab.id }))}
                  className={cn(
                    "flex-1 rounded-md py-1.5 text-xs font-medium transition-all",
                    actionModal.type === tab.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <Label>Quantity ({actionModal.item.unit}) *</Label>
              <Input
                type="number"
                min="1"
                max={actionModal.type === "PURCHASE_IN" ? undefined : actionModal.item.availableQuantity}
                required
                value={actionModal.quantity}
                onChange={(e) => setActionModal((p) => ({ ...p, quantity: e.target.value }))}
              />
              {Number(actionModal.quantity) > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  After update → This godown:{" "}
                  <strong>
                    {actionModal.type === "PURCHASE_IN"
                      ? actionModal.item.availableQuantity + Number(actionModal.quantity)
                      : actionModal.item.availableQuantity - Number(actionModal.quantity)}{" "}
                    {actionModal.item.unit}
                  </strong>{" "}
                  · Overall org:{" "}
                  <strong>
                    {actionModal.type === "PURCHASE_IN"
                      ? actionModal.item.orgTotalAvailable + Number(actionModal.quantity)
                      : actionModal.item.orgTotalAvailable - Number(actionModal.quantity)}{" "}
                    {actionModal.item.unit}
                  </strong>
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label>Notes / Reference (optional)</Label>
              <Input
                value={actionModal.notes}
                onChange={(e) => setActionModal((p) => ({ ...p, notes: e.target.value }))}
                placeholder="e.g., Walk-in kirana buyer invoice #104"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setActionModal((p) => ({ ...p, open: false }))}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={actionModal.saving}
                variant={actionModal.type === "PURCHASE_IN" ? "default" : "destructive"}
              >
                {actionModal.saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {actionModal.type === "SALE_OUT"
                  ? "Confirm Sale & Deduct"
                  : actionModal.type === "PURCHASE_IN"
                  ? "Add Stock"
                  : "Record Damage"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
