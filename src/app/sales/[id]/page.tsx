"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Ban, Download, Printer, Share2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira } from "@/lib/money";
import { toast } from "sonner";

export default function SaleReceiptPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading receipt...</div>}>
      <SaleReceiptInner />
    </Suspense>
  );
}

function SaleReceiptInner() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { state, voidSale } = useStore();
  const sale = state.sales.find((s) => s.id === id);
  const [voidReason, setVoidReason] = useState("");
  const [showVoidBox, setShowVoidBox] = useState(false);

  if (!sale) {
    return (
      <AppShell title="Receipt Not Found">
        <Link href="/sales">
          <Button variant="outline">Back to Sales</Button>
        </Link>
      </AppShell>
    );
  }

  function handleShareWhatsApp() {
    if (!sale) return;
    const lines = [
      `*${state.business.name}*`,
      `Receipt: ${sale.receipt_no}`,
      `Date: ${new Date(sale.created_at).toLocaleString("en-NG")}`,
      "---",
      ...(sale.items ?? []).map(
        (i) => `${i.quantity}x ${i.product_name} = ${formatNaira(i.line_total_kobo)}`
      ),
      "---",
      `Total: ${formatNaira(sale.total_kobo)}`,
      `Paid: ${formatNaira(sale.amount_paid_kobo)} (${sale.payment_status.replace("_", " ")})`,
      "Thank you for shopping with us!",
    ];
    const text = lines.join("\n");
    navigator.clipboard?.writeText(text);
    toast.success("Receipt summary copied! Opening WhatsApp...");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  function handleDownloadPng() {
    if (!sale) return;
    const items = sale.items ?? [];
    const width = 440;
    const height = 270 + items.length * 42;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#0F766E";
    ctx.fillRect(0, 0, width, 8);

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.business.name, width / 2, 46);

    ctx.fillStyle = "#64748B";
    ctx.font = "12px monospace";
    ctx.fillText(sale.receipt_no, width / 2, 68);
    ctx.fillText(new Date(sale.created_at).toLocaleString("en-NG"), width / 2, 86);

    ctx.strokeStyle = "#CBD5E1";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(24, 105);
    ctx.lineTo(width - 24, 105);
    ctx.stroke();

    let y = 132;
    items.forEach((item) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(item.product_name.slice(0, 32), 24, y);
      ctx.fillStyle = "#64748B";
      ctx.font = "12px sans-serif";
      ctx.fillText(`${item.quantity} × ${formatNaira(item.unit_price_kobo)}`, 24, y + 16);

      ctx.textAlign = "right";
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(formatNaira(item.line_total_kobo), width - 24, y + 8);
      y += 42;
    });

    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();

    y += 28;
    ctx.textAlign = "left";
    ctx.font = "bold 16px sans-serif";
    ctx.fillStyle = "#0F172A";
    ctx.fillText("TOTAL", 24, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0F766E";
    ctx.fillText(formatNaira(sale.total_kobo), width - 24, y);

    y += 24;
    ctx.textAlign = "center";
    ctx.fillStyle = "#64748B";
    ctx.font = "11px sans-serif";
    ctx.fillText("Powered by StockPilot", width / 2, y + 16);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${sale.receipt_no}.png`;
    a.click();
    toast.success("Receipt PNG downloaded for WhatsApp sharing!");
  }

  async function handleVoid(e: React.FormEvent) {
    e.preventDefault();
    if (!sale || !voidReason.trim()) return;
    try {
      await voidSale(sale.id, voidReason.trim());
      toast.success("Sale voided and stock restored to ledger");
      setShowVoidBox(false);
    } catch (err) {
      toast.error((err as Error).message || "Could not void sale");
    }
  }

  const shopInitials = state.business.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <AppShell
      title={`Receipt ${sale.receipt_no}`}
      subtitle={new Date(sale.created_at).toLocaleString("en-NG")}
      actions={
        <>
          <Link href="/sales">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              All Sales
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={handleDownloadPng}>
            <Download className="h-4 w-4" />
            PNG
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button size="sm" onClick={handleShareWhatsApp}>
            <Share2 className="h-4 w-4" />
            WhatsApp
          </Button>
        </>
      }
    >
      <div className="mx-auto max-w-md space-y-4">
        <Card className="print-only-card overflow-hidden border-t-4 border-t-[#0F766E]">
          <CardContent className="p-6 space-y-4">
            <div className="text-center border-b border-dashed border-slate-300 pb-4">
              <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-[#F0FDFA] text-sm font-bold text-[#0F766E] border border-teal-200">
                {shopInitials}
              </div>
              <h2 className="text-lg font-bold text-slate-900">{state.business.name}</h2>
              <p className="font-mono text-xs text-slate-500 mt-1">{sale.receipt_no}</p>
              <p className="text-xs text-slate-500">
                {new Date(sale.created_at).toLocaleString("en-NG")}
              </p>
              <div className="mt-2">
                {sale.status === "voided" ? (
                  <Badge variant="danger">VOIDED</Badge>
                ) : (
                  <Badge variant={sale.payment_status === "paid" ? "success" : "warning"}>
                    {sale.payment_status.replace("_", " ").toUpperCase()}
                  </Badge>
                )}
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              {(sale.items ?? []).map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">{item.product_name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {item.quantity} × {formatNaira(item.unit_price_kobo)}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatNaira(item.line_total_kobo)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-300 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatNaira(sale.subtotal_kobo)}</span>
              </div>
              {sale.discount_kobo > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="tabular-nums">−{formatNaira(sale.discount_kobo)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
                <span>Total</span>
                <span className="tabular-nums text-[#0F766E]">{formatNaira(sale.total_kobo)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Amount Paid ({(sale.payment_method || "cash").replace("_", " ")})</span>
                <span className="tabular-nums">{formatNaira(sale.amount_paid_kobo)}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-200 pt-3 text-center text-[11px] text-slate-400">
              Thank you for your patronage • Powered by StockPilot
            </div>

            {sale.status === "voided" && sale.void_reason && (
              <div className="rounded-lg bg-red-50 p-3 text-xs text-red-800">
                <strong>Void Reason:</strong> {sale.void_reason}
              </div>
            )}
          </CardContent>
        </Card>

        {state.role === "owner" && sale.status === "completed" && (
          <div className="no-print">
            {!showVoidBox ? (
              <Button
                variant="outline"
                className="w-full text-red-700 border-red-200 hover:bg-red-50"
                onClick={() => setShowVoidBox(true)}
              >
                <Ban className="h-4 w-4" />
                Void / Reverse Sale
              </Button>
            ) : (
              <Card className="border-red-200">
                <CardContent className="p-4">
                  <form onSubmit={handleVoid} className="space-y-3">
                    <p className="text-xs font-medium text-red-800">
                      Voiding creates a stock reversal entry and cannot be undone.
                    </p>
                    <Input
                      required
                      value={voidReason}
                      onChange={(e) => setVoidReason(e.target.value)}
                      placeholder="Reason for voiding (e.g. Wrong item rung up)"
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setShowVoidBox(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="danger" size="sm">
                        Confirm Void
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
