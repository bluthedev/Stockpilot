"use client";

import { useState } from "react";
import { CheckCircle2, Plus, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { toast } from "sonner";

export default function PurchasesPage() {
  const { state, createPurchase, receivePurchase } = useStore();
  const [showNew, setShowNew] = useState(false);
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id || "");
  const [productId, setProductId] = useState(state.products[0]?.id || "");
  const [quantity, setQuantity] = useState("10");
  const [unitCostNaira, setUnitCostNaira] = useState("2800");
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "partly_paid" | "unpaid">("paid");
  const [receiveNow, setReceiveNow] = useState(true);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!productId) return;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    const costKobo = nairaToKobo(unitCostNaira || "0");
    try {
      await createPurchase({
        supplierId: supplierId || null,
        referenceNo: "",
        items: [{ productId, quantity: qty, unitCostKobo: costKobo }],
        receiveNow,
        paymentStatus,
        amountPaidKobo: paymentStatus === "paid" ? qty * costKobo : 0,
      });
      toast.success(
        receiveNow
          ? "Goods received! Stock & weighted-average cost updated."
          : "Purchase order recorded (stock unchanged until received)."
      );
      setShowNew(false);
    } catch (err) {
      toast.error((err as Error).message || "Could not save purchase");
    }
  }

  return (
    <AppShell
      title="Purchases & Stock Receiving"
      subtitle="Separate goods ordered from goods received; stock & WAC update only on receipt"
      actions={
        <Button size="sm" onClick={() => setShowNew(!showNew)}>
          <Plus className="h-4 w-4" />
          New Purchase
        </Button>
      }
    >
      {showNew && (
        <Card className="mb-5 border-[#0F766E]/30">
          <CardContent className="p-4 sm:p-5">
            <h2 className="mb-3 text-base font-semibold text-slate-900">Record Supplier Purchase</h2>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Supplier</label>
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Walk-in Supplier</option>
                  {state.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Product</label>
                <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
                  {state.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Quantity</label>
                <Input type="number" min="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Actual Unit Cost (₦)</label>
                <Input type="number" min="0" step="0.01" required value={unitCostNaira} onChange={(e) => setUnitCostNaira(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Invoice Status</label>
                <Select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as typeof paymentStatus)}>
                  <option value="paid">Paid</option>
                  <option value="partly_paid">Partly Paid</option>
                  <option value="unpaid">Unpaid</option>
                </Select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 h-11">
                  <input
                    type="checkbox"
                    checked={receiveNow}
                    onChange={(e) => setReceiveNow(e.target.checked)}
                    className="h-4 w-4 accent-[#0F766E]"
                  />
                  Goods received now
                </label>
              </div>
              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setShowNew(false)}>Cancel</Button>
                <Button type="submit">Save Purchase</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {state.purchases.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No purchases recorded"
          description="Record supplier orders and confirm goods received to update stock and cost history."
          actionLabel="Record Purchase"
          onAction={() => setShowNew(true)}
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Stock Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.purchases.map((pur) => (
                  <tr key={pur.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {pur.reference_no || "PO"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{pur.supplier_name || "Supplier"}</td>
                    <td className="px-4 py-3">
                      <Badge variant={pur.status === "received" ? "success" : "info"}>
                        {pur.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          pur.payment_status === "paid"
                            ? "success"
                            : pur.payment_status === "partly_paid"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {pur.payment_status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatNaira(pur.total_kobo)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {pur.status === "ordered" && (
                        <Button
                          size="sm"
                          onClick={async () => {
                            try {
                              await receivePurchase(pur.id);
                              toast.success("Goods received! Stock & WAC updated.");
                            } catch (err) {
                              toast.error((err as Error).message || "Could not receive stock");
                            }
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Receive Stock
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </AppShell>
  );
}
