"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira } from "@/lib/money";
import { stockAdjustmentSchema } from "@/lib/validators";
import type { StockMovement } from "@/types/database";
import { toast } from "sonner";

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading product...</div>}>
      <ProductDetailInner />
    </Suspense>
  );
}

function ProductDetailInner() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { state, adjustStock } = useStore();
  const product = state.products.find((p) => p.id === id);

  const [movementType, setMovementType] =
    useState<StockMovement["movement_type"]>("adjustment_damaged");
  const [deltaStr, setDeltaStr] = useState("-1");
  const [note, setNote] = useState("");

  const canManage = state.role === "owner" || state.role === "stock_manager";

  const productMovements = useMemo(
    () => state.movements.filter((m) => m.product_id === id),
    [state.movements, id]
  );

  if (!product) {
    return (
      <AppShell title="Product Not Found">
        <Link href="/inventory">
          <Button variant="outline">Back to Inventory</Button>
        </Link>
      </AppShell>
    );
  }

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    const parsed = stockAdjustmentSchema.safeParse({
      productId: product!.id,
      movementType,
      quantityDelta: Number(deltaStr),
      note,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid adjustment");
      return;
    }
    try {
      await adjustStock(product!.id, parsed.data.movementType, parsed.data.quantityDelta, parsed.data.note);
      toast.success("Stock adjusted and recorded in ledger");
      setNote("");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <AppShell
      title={product.name}
      subtitle={`${product.category_name || "General"} • SKU: ${product.sku || "N/A"}`}
      actions={
        <Link href="/inventory">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            All Products
          </Button>
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Current Stock</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {product.current_quantity} <span className="text-sm font-normal">{product.unit}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Selling Price</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {formatNaira(product.selling_price_kobo)}
            </p>
          </CardContent>
        </Card>
        {canManage && (
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Weighted-Avg Cost</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatNaira(product.purchase_cost_kobo)}
              </p>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Low-Stock Alert</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              ≤ {product.low_stock_threshold}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {canManage && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#0F766E]" />
                Adjust Stock
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdjust} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Reason</label>
                  <Select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as StockMovement["movement_type"])}
                  >
                    <option value="adjustment_damaged">Damaged / Expired (-)</option>
                    <option value="adjustment_missing">Missing / Shrinkage (-)</option>
                    <option value="adjustment_return">Customer Return (+)</option>
                    <option value="adjustment_correction">Count Correction (+/-)</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Quantity Change (use negative to deduct)
                  </label>
                  <Input
                    type="number"
                    required
                    value={deltaStr}
                    onChange={(e) => setDeltaStr(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Note *</label>
                  <Input
                    required
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Broken seal on shelf"
                  />
                </div>
                <Button type="submit" className="w-full">
                  Record Adjustment
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card className={canManage ? "lg:col-span-2" : "lg:col-span-3"}>
          <CardHeader>
            <CardTitle>Stock Movement Ledger</CardTitle>
          </CardHeader>
          <CardContent>
            {productMovements.length === 0 ? (
              <p className="text-sm text-slate-500">No stock movements recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {productMovements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900 capitalize">
                        {m.movement_type.replaceAll("_", " ")}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.note || "—"} • {new Date(m.created_at).toLocaleString("en-NG")}
                      </p>
                    </div>
                    <Badge variant={m.quantity_delta >= 0 ? "success" : "warning"}>
                      {m.quantity_delta >= 0 ? `+${m.quantity_delta}` : m.quantity_delta} {product.unit}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
