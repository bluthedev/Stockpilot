"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Package, Plus, Search, SlidersHorizontal, Upload, X } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { productSchema, stockAdjustmentSchema } from "@/lib/validators";
import { parseProductsCsv, SAMPLE_PRODUCT_CSV } from "@/lib/csv";
import type { Product, StockMovement } from "@/types/database";
import { toast } from "sonner";

export default function InventoryPage() {
  const { state, addProduct, bulkImportProducts, adjustStock } = useStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "low" | "out">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("");

  // Quick-adjust slide-over state
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [adjType, setAdjType] = useState<StockMovement["movement_type"]>("adjustment_damaged");
  const [adjDelta, setAdjDelta] = useState("-1");
  const [adjNote, setAdjNote] = useState("");

  // Add Product form state
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [categoryName, setCategoryName] = useState("Skincare");
  const [unit, setUnit] = useState("pcs");
  const [costNaira, setCostNaira] = useState("");
  const [priceNaira, setPriceNaira] = useState("");
  const [qty, setQty] = useState("0");
  const [threshold, setThreshold] = useState("5");

  const canManage = state.role === "owner" || state.role === "stock_manager";

  const categories = useMemo(() => {
    const set = new Set(state.products.map((p) => p.category_name || "General"));
    return ["all", ...Array.from(set)];
  }, [state.products]);

  const filtered = useMemo(() => {
    return state.products.filter((p) => {
      if (p.is_archived) return false;
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku ?? "").toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;
      if (categoryFilter !== "all" && (p.category_name || "General") !== categoryFilter) {
        return false;
      }
      if (statusFilter === "out") return p.current_quantity <= 0;
      if (statusFilter === "low")
        return p.current_quantity > 0 && p.current_quantity <= p.low_stock_threshold;
      return true;
    });
  }, [state.products, search, statusFilter, categoryFilter]);

  const totalStockValueCost = useMemo(
    () =>
      state.products.reduce(
        (sum, p) => sum + Math.max(0, p.current_quantity) * p.purchase_cost_kobo,
        0
      ),
    [state.products]
  );

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    const parsed = productSchema.safeParse({
      name,
      sku,
      categoryName,
      unit,
      purchaseCostNaira: costNaira || 0,
      sellingPriceNaira: priceNaira || 0,
      currentQuantity: qty || 0,
      lowStockThreshold: threshold || 5,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid product details");
      return;
    }
    try {
      await addProduct({
        name: parsed.data.name,
        sku: parsed.data.sku || null,
        category_name: parsed.data.categoryName || "General",
        unit: parsed.data.unit,
        purchase_cost_kobo: nairaToKobo(parsed.data.purchaseCostNaira),
        selling_price_kobo: nairaToKobo(parsed.data.sellingPriceNaira),
        current_quantity: parsed.data.currentQuantity,
        low_stock_threshold: parsed.data.lowStockThreshold,
      });
      toast.success(`${parsed.data.name} added to inventory`);
      setShowAdd(false);
      setName("");
      setSku("");
      setCostNaira("");
      setPriceNaira("");
      setQty("0");
    } catch (err) {
      toast.error((err as Error).message || "Could not add product");
    }
  }

  async function handleCsvImport() {
    const { rows, errors } = parseProductsCsv(csvText);
    if (errors.length > 0) {
      toast.error(errors[0]);
      return;
    }
    try {
      const count = await bulkImportProducts(rows);
      toast.success(`Imported ${count} products`);
      setCsvText("");
      setShowImport(false);
    } catch (err) {
      toast.error((err as Error).message || "Could not import CSV");
    }
  }

  async function handleQuickAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustProduct) return;
    const parsed = stockAdjustmentSchema.safeParse({
      productId: adjustProduct.id,
      movementType: adjType,
      quantityDelta: Number(adjDelta),
      note: adjNote,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid adjustment");
      return;
    }
    try {
      await adjustStock(adjustProduct.id, parsed.data.movementType, parsed.data.quantityDelta, parsed.data.note);
      toast.success(`Adjusted ${adjustProduct.name}`);
      setAdjustProduct(null);
      setAdjNote("");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  function stockHealthPercent(p: Product) {
    const target = Math.max(p.low_stock_threshold * 3, 10);
    return Math.min(100, Math.max(0, Math.round((p.current_quantity / target) * 100)));
  }

  return (
    <AppShell
      title="Inventory"
      subtitle={
        canManage
          ? `${state.products.length} products • Stock value at cost: ${formatNaira(totalStockValueCost)}`
          : `${state.products.length} products`
      }
      actions={
        canManage ? (
          <>
            <Button variant="outline" size="sm" onClick={() => setShowImport(!showImport)}>
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
            <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </>
        ) : undefined
      }
    >
      {showAdd && canManage && (
        <Card className="mb-5 border-[#0F766E]/30">
          <CardContent className="p-4 sm:p-5">
            <h2 className="mb-3 text-base font-semibold text-slate-900">New Product</h2>
            <form onSubmit={handleAddProduct} className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Product Name *</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Vaseline Cocoa Glow 400ml" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">SKU</label>
                <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="COS-006" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
                <Input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Unit</label>
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pcs" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Cost Price (₦) *</label>
                <Input type="number" min="0" step="0.01" required value={costNaira} onChange={(e) => setCostNaira(e.target.value)} placeholder="2500" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Selling Price (₦) *</label>
                <Input type="number" min="0" step="0.01" required value={priceNaira} onChange={(e) => setPriceNaira(e.target.value)} placeholder="3500" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Opening Qty</label>
                <Input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Low-Stock Alert At</label>
                <Input type="number" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              </div>
              <div className="sm:col-span-4 flex justify-end gap-2 pt-1">
                <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Save Product</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {showImport && canManage && (
        <Card className="mb-5 border-[#0F766E]/30">
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Import Products from CSV</h2>
              <Button variant="outline" size="sm" onClick={() => setCsvText(SAMPLE_PRODUCT_CSV)}>
                Load Sample CSV
              </Button>
            </div>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="name,sku,category,unit,purchase_cost_ngn,selling_price_ngn,quantity,low_stock_threshold"
              className="w-full rounded-lg border border-slate-200 p-3 font-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowImport(false)}>Cancel</Button>
              <Button onClick={handleCsvImport}>Import Rows</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="pl-9 bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "low", "out"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab === "all" ? "All" : tab === "low" ? "Low Stock" : "Out of Stock"}
            </button>
          ))}
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 w-auto text-xs"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "all" ? "All Categories" : c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No matching products"
          description="Try clearing your search filter or add a new product to your catalogue."
          actionLabel={canManage ? "Add Product" : undefined}
          onAction={canManage ? () => setShowAdd(true) : undefined}
        />
      ) : (
        <>
          {/* Mobile Stacked Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((p) => {
              const isOut = p.current_quantity <= 0;
              const isLow = !isOut && p.current_quantity <= p.low_stock_threshold;
              const pct = stockHealthPercent(p);
              return (
                <Card key={p.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link href={`/inventory/${p.id}`} className="font-semibold text-slate-900">
                          {p.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {p.category_name || "General"} {p.sku ? `• ${p.sku}` : ""}
                        </p>
                      </div>
                      <Badge variant={isOut ? "danger" : isLow ? "warning" : "success"}>
                        {p.current_quantity} {p.unit}
                      </Badge>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isOut ? "bg-[#B91C1C]" : isLow ? "bg-[#B45309]" : "bg-[#15803D]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sm font-bold tabular-nums text-[#0F766E]">
                        {formatNaira(p.selling_price_kobo)}
                      </span>
                      <div className="flex items-center gap-2">
                        {canManage && (
                          <Button variant="outline" size="sm" onClick={() => setAdjustProduct(p)}>
                            Adjust
                          </Button>
                        )}
                        <Link href={`/inventory/${p.id}`}>
                          <Button variant="ghost" size="sm">Ledger</Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table */}
          <Card className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-[#F1F5F9] text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    {canManage && <th className="px-4 py-3 text-right">Cost (WAC)</th>}
                    <th className="px-4 py-3 text-right">Selling Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => {
                    const isOut = p.current_quantity <= 0;
                    const isLow = !isOut && p.current_quantity <= p.low_stock_threshold;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link href={`/inventory/${p.id}`} className="font-semibold text-slate-900 hover:text-[#0F766E]">
                            {p.name}
                          </Link>
                          {p.sku && <p className="font-mono text-xs text-slate-500">{p.sku}</p>}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{p.category_name || "General"}</td>
                        {canManage && (
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                            {formatNaira(p.purchase_cost_kobo)}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                          {formatNaira(p.selling_price_kobo)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Badge variant={isOut ? "danger" : isLow ? "warning" : "success"}>
                            {isOut && <AlertTriangle className="mr-1 h-3 w-3" />}
                            {p.current_quantity} {p.unit}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {canManage && (
                            <Button variant="outline" size="sm" onClick={() => setAdjustProduct(p)}>
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                              Adjust
                            </Button>
                          )}
                          <Link href={`/inventory/${p.id}`}>
                            <Button variant="ghost" size="sm">Ledger</Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Quick Adjust Slide-Over Drawer */}
      {adjustProduct && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setAdjustProduct(null)} />
          <div className="relative z-10 w-full max-w-md bg-white p-6 shadow-2xl overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Quick Stock Adjustment</h2>
                <p className="text-xs text-slate-500">
                  {adjustProduct.name} • Current: {adjustProduct.current_quantity} {adjustProduct.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustProduct(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleQuickAdjust} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">Reason</label>
                <Select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as StockMovement["movement_type"])}
                >
                  <option value="adjustment_damaged">Damaged / Expired (-)</option>
                  <option value="adjustment_missing">Missing / Shrinkage (-)</option>
                  <option value="adjustment_return">Customer Return (+)</option>
                  <option value="adjustment_correction">Count Correction (+/-)</option>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Quantity Change (negative to deduct)
                </label>
                <Input type="number" required value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">Note *</label>
                <Input required value={adjNote} onChange={(e) => setAdjNote(e.target.value)} placeholder="e.g. Damaged during restock" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setAdjustProduct(null)}>Cancel</Button>
                <Button type="submit">Save Adjustment</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
