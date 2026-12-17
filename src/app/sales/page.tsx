"use client";

import Link from "next/link";
import { Receipt } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira } from "@/lib/money";

export default function SalesHistoryPage() {
  const { state } = useStore();

  return (
    <AppShell
      title="Sales History"
      subtitle="Every completed and voided transaction"
      actions={
        <Link href="/pos">
          <Button size="sm">New Sale</Button>
        </Link>
      }
    >
      {state.sales.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No sales recorded yet"
          description="Record your first sale in the POS screen to generate a receipt and update stock."
          actionLabel="Open POS"
          actionHref="/pos"
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Receipt</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Method</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/sales/${sale.id}`}
                        className="font-mono font-semibold text-[#0F766E] hover:underline"
                      >
                        {sale.receipt_no}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {new Date(sale.created_at).toLocaleString("en-NG")}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {sale.customer_name || "Walk-in Customer"}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell capitalize text-slate-600">
                      {(sale.payment_method || "cash").replace("_", " ")}
                    </td>
                    <td className="px-4 py-3">
                      {sale.status === "voided" ? (
                        <Badge variant="danger">Voided</Badge>
                      ) : sale.payment_status === "paid" ? (
                        <Badge variant="success">Paid</Badge>
                      ) : sale.payment_status === "partly_paid" ? (
                        <Badge variant="warning">Part-Paid</Badge>
                      ) : (
                        <Badge variant="danger">Unpaid</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatNaira(sale.total_kobo)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/sales/${sale.id}`}>
                        <Button variant="outline" size="sm">
                          Receipt
                        </Button>
                      </Link>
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
