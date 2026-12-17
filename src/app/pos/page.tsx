"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Barcode, ChevronUp, Minus, Plus, Search, ShoppingCart, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { toast } from "sonner";

interface CartLine {
  productId: string;
  name: string;
  unitPriceKobo: number;
  quantity: number;
  maxStock: number;
}

const TILE_PALETTES = [
  "bg-teal-50 text-[#0F766E] border-teal-200",
  "bg-amber-50 text-amber-800 border-amber-200",
  "bg-rose-50 text-rose-700 border-rose-200",
  "bg-indigo-50 text-indigo-700 border-indigo-200",
  "bg-emerald-50 text-emerald-700 border-emerald-200",
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "SP";
}

function getTilePalette(category: string | undefined) {
  if (!category) return TILE_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < category.length; i++) hash += category.charCodeAt(i);
  return TILE_PALETTES[hash % TILE_PALETTES.length];
}

export default function PosPage() {
  const router = useRouter();
  const { state, createSale } = useStore();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [discountNaira, setDiscountNaira] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "bank_transfer" | "card" | "other">("cash");
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "partly_paid" | "unpaid">("paid");
  const [amountPaidNaira, setAmountPaidNaira] = useState("");
  const [cashTenderNaira, setCashTenderNaira] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setIdempotencyKey(crypto.randomUUID()));
    return () => cancelAnimationFrame(raf);
  }, []);

  const categories = useMemo(() => {
    const set = new Set(state.products.map((p) => p.category_name || "General"));
    return ["all", ...Array.from(set)];
  }, [state.products]);

  const products = useMemo(() => {
    return state.products.filter((p) => {
      if (p.is_archived) return false;
      if (categoryFilter !== "all" && (p.category_name || "General") !== categoryFilter) {
        return false;
      }
      return (
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku ?? "").toLowerCase().includes(search.toLowerCase())
      );
    });
  }, [state.products, search, categoryFilter]);

  const totalItemsCount = cart.reduce((s, i) => s + i.quantity, 0);
  const subtotalKobo = cart.reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0);
  const discountKobo = Math.max(0, nairaToKobo(discountNaira || "0"));
  const totalKobo = Math.max(0, subtotalKobo - discountKobo);
  const cashTenderKobo = nairaToKobo(cashTenderNaira || "0");
  const changeDueKobo = Math.max(0, cashTenderKobo - totalKobo);

  function addToCart(productId: string) {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    if (!state.business.allow_negative_stock && prod.current_quantity <= 0) {
      toast.error(`${prod.name} is out of stock`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === productId);
      if (existing) {
        if (!state.business.allow_negative_stock && existing.quantity + 1 > prod.current_quantity) {
          toast.error(`Only ${prod.current_quantity} in stock`);
          return prev;
        }
        return prev.map((c) =>
          c.productId === productId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          unitPriceKobo: prod.selling_price_kobo,
          quantity: 1,
          maxStock: prod.current_quantity,
        },
      ];
    });
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || !search.trim()) return;
    const exactSku = state.products.find(
      (p) => !p.is_archived && (p.sku ?? "").toLowerCase() === search.trim().toLowerCase()
    );
    const match = exactSku || (products.length === 1 ? products[0] : null);
    if (match) {
      e.preventDefault();
      addToCart(match.id);
      toast.success(`Added ${match.name}`);
      setSearch("");
    }
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.productId !== productId) return c;
          const next = c.quantity + delta;
          if (!state.business.allow_negative_stock && next > c.maxStock) {
            toast.error(`Only ${c.maxStock} available`);
            return c;
          }
          return { ...c, quantity: next };
        })
        .filter((c) => c.quantity > 0)
    );
  }

  async function handleCheckout() {
    if (cart.length === 0) {
      toast.error("Add at least one item to complete the sale");
      return;
    }
    if ((paymentStatus === "partly_paid" || paymentStatus === "unpaid") && !customerId) {
      toast.error("Select a customer when recording credit or part-payment");
      return;
    }
    setSubmitting(true);
    try {
      const paidKobo =
        paymentStatus === "paid"
          ? totalKobo
          : paymentStatus === "unpaid"
            ? 0
            : nairaToKobo(amountPaidNaira || "0");

      const sale = await createSale({
        idempotencyKey: idempotencyKey || crypto.randomUUID(),
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          unitPriceKobo: c.unitPriceKobo,
        })),
        discountKobo,
        paymentMethod,
        paymentStatus,
        amountPaidKobo: paidKobo,
        customerId: customerId || null,
      });

      toast.success(`Sale ${sale.receipt_no} recorded!`);
      setCart([]);
      setMobileCartOpen(false);
      setIdempotencyKey(crypto.randomUUID());
      router.push(`/sales/${sale.id}`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const cartPanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <ShoppingCart className="h-4 w-4 text-[#0F766E]" />
          Current Cart ({totalItemsCount})
        </h2>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-xs font-medium text-red-600 hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Tap any product tile or scan an SKU to start a sale.
        </p>
      ) : (
        <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
          {cart.map((item) => (
            <div key={item.productId} className="flex items-center justify-between gap-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{item.name}</p>
                <p className="text-xs tabular-nums text-slate-500">
                  {formatNaira(item.unitPriceKobo)} × {item.quantity}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateQty(item.productId, -1)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 active:scale-95"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center font-semibold tabular-nums">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateQty(item.productId, 1)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateQty(item.productId, -item.quantity)}
                  className="ml-1 p-1.5 text-slate-400 hover:text-red-600"
                  aria-label="Remove item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 border-t border-slate-100 pt-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Discount (₦)</label>
            <Input
              type="number"
              min="0"
              value={discountNaira}
              onChange={(e) => setDiscountNaira(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Payment Method</label>
            <Select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
            >
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card / POS</option>
              <option value="other">Other</option>
            </Select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Payment Status</label>
          <div className="grid grid-cols-3 gap-2">
            {(["paid", "partly_paid", "unpaid"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setPaymentStatus(status)}
                className={`rounded-lg border py-2 text-xs font-semibold capitalize transition-colors ${
                  paymentStatus === status
                    ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                {status.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {paymentMethod === "cash" && paymentStatus === "paid" && totalKobo > 0 && (
          <div className="rounded-lg bg-slate-50 p-3 space-y-2 border border-slate-200/80">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Quick Cash Tender</span>
              {cashTenderKobo >= totalKobo && cashTenderKobo > 0 && (
                <span className="font-semibold text-[#15803D] tabular-nums">
                  Change: {formatNaira(changeDueKobo)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[totalKobo / 100, 5000, 10000, 20000].map((amt, i) => (
                <button
                  key={`${amt}-${i}`}
                  type="button"
                  onClick={() => setCashTenderNaira(String(amt))}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E]"
                >
                  {i === 0 ? "Exact" : `₦${amt.toLocaleString()}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {(paymentStatus === "partly_paid" || paymentStatus === "unpaid") && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Customer *</label>
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer...</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            {paymentStatus === "partly_paid" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Amount Paid (₦)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={amountPaidNaira}
                  onChange={(e) => setAmountPaidNaira(e.target.value)}
                  placeholder="0"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 text-base font-bold text-slate-900">
          <span>Total</span>
          <span className="text-xl tabular-nums text-[#0F766E]">{formatNaira(totalKobo)}</span>
        </div>

        <Button
          size="lg"
          className="w-full"
          disabled={cart.length === 0 || submitting}
          onClick={handleCheckout}
        >
          {submitting ? "Recording Sale..." : `Complete Sale • ${formatNaira(totalKobo)}`}
        </Button>
      </div>
    </div>
  );

  return (
    <AppShell
      title="Sell (POS)"
      subtitle="Tap a product or scan SKU + Enter for fast counter checkout"
    >
      <div className="grid gap-6 lg:grid-cols-12 pb-20 lg:pb-0">
        {/* Product Catalog */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search product name or scan SKU + Enter..."
              className="pl-9 pr-9 bg-white"
            />
            <Barcode className="absolute right-3 top-3.5 h-4 w-4 text-slate-400" />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === cat
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat === "all" ? "All Items" : cat}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {products.map((p) => {
              const outOfStock = !state.business.allow_negative_stock && p.current_quantity <= 0;
              const isLow = p.current_quantity > 0 && p.current_quantity <= p.low_stock_threshold;
              const inCart = cart.find((c) => c.productId === p.id);
              const tileColor = getTilePalette(p.category_name);

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(p.id)}
                  className={`relative flex items-center gap-3 rounded-xl border bg-white p-3.5 text-left transition-all active:scale-[0.98] hover:border-[#0F766E] hover:shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                    inCart ? "border-[#0F766E] ring-1 ring-[#0F766E]/40" : "border-slate-200"
                  }`}
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border font-bold text-sm ${tileColor}`}
                  >
                    {getInitials(p.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 text-sm line-clamp-1">
                        {p.name}
                      </span>
                      {inCart && (
                        <span className="shrink-0 rounded-full bg-[#0F766E] px-2 py-0.5 text-[11px] font-bold text-white">
                          ×{inCart.quantity}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-sm font-bold tabular-nums text-[#0F766E]">
                        {formatNaira(p.selling_price_kobo)}
                      </span>
                      <Badge variant={outOfStock ? "danger" : isLow ? "warning" : "success"}>
                        {p.current_quantity} left
                      </Badge>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Cart Panel */}
        <div className="hidden lg:block lg:col-span-5">
          <Card className="sticky top-20">
            <CardContent className="p-5">{cartPanel}</CardContent>
          </Card>
        </div>
      </div>

      {/* Mobile Floating Cart Bar */}
      {totalItemsCount > 0 && !mobileCartOpen && (
        <div className="fixed inset-x-4 bottom-20 z-20 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex w-full items-center justify-between rounded-xl bg-[#0F766E] px-4 py-3.5 text-white shadow-lg active:scale-[0.99]"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <ShoppingCart className="h-4 w-4" />
              {totalItemsCount} {totalItemsCount === 1 ? "item" : "items"} in cart
            </span>
            <span className="flex items-center gap-1.5 text-base font-bold tabular-nums">
              {formatNaira(totalKobo)}
              <ChevronUp className="h-4 w-4" />
            </span>
          </button>
        </div>
      )}

      {/* Mobile Slide-Up Checkout Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileCartOpen(false)}
          />
          <div className="fixed inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {cartPanel}
          </div>
        </div>
      )}
    </AppShell>
  );
}
