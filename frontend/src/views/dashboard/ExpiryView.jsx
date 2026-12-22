import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import {
  Card, CardContent, Badge, Select,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function ExpiryPage() {
  const [products, setProducts] = useState([]);
  const [daysAhead, setDaysAhead] = useState("60");

  useEffect(() => {
    apiFetch(`/api/expiry?daysAhead=${daysAhead}`)
      .then((d) => setProducts(d.products || []))
      .catch(() => {});
  }, [daysAhead]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarClock className="h-6 w-6 text-amber-500" />
            Expiry Management
          </h1>
          <p className="text-sm text-muted-foreground">Monitor expiring batches and inventory value at risk</p>
        </div>
        <Select className="w-44" value={daysAhead} onChange={(e) => setDaysAhead(e.target.value)}>
          <option value="14">Next 14 days</option>
          <option value="30">Next 30 days</option>
          <option value="60">Next 60 days</option>
          <option value="180">Next 180 days</option>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Value at Risk</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">No products expiring within {daysAhead} days.</TableCell></TableRow>
              ) : (
                products.map((p) => (
                  <TableRow key={p.productId}>
                    <TableCell>
                      <p className="font-medium text-sm">{p.name}</p>
                      <p className="text-xs font-mono text-muted-foreground">{p.sku}</p>
                    </TableCell>
                    <TableCell className="text-xs">{p.batchNumber || "—"}</TableCell>
                    <TableCell className="text-xs">{formatDate(p.expiryDate)}</TableCell>
                    <TableCell>
                      <Badge variant={p.isExpired ? "destructive" : p.daysUntilExpiry <= 14 ? "warning" : "default"}>
                        {p.isExpired ? "Expired" : `${p.daysUntilExpiry}d left`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs">{p.availableQuantity}</TableCell>
                    <TableCell className="text-right text-xs font-semibold">{formatCurrency(p.valueAtRisk)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
