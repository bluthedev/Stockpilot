"use client";

import Link from "next/link";
import { AlertTriangle, Bell, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira } from "@/lib/money";

export default function AlertsPage() {
  const { state } = useStore();
  const lowStock = state.products.filter(
    (p) => !p.is_archived && p.current_quantity <= p.low_stock_threshold
  );
  const unpaidCustomers = state.customers.filter((c) => c.balance_kobo > 0);
  const unpaidPurchases = state.purchases.filter((p) => p.payment_status !== "paid");

  return (
    <AppShell title="Alerts & Action Items" subtitle="Low stock, customer balances, and supplier invoices">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#B45309]" />
              Low-Stock Items ({lowStock.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-slate-600">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                All products are above their low-stock threshold.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStock.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">Alert at ≤ {p.low_stock_threshold}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={p.current_quantity <= 0 ? "danger" : "warning"}>
                        {p.current_quantity} left
                      </Badge>
                      <Link href="/purchases">
                        <Button variant="outline" size="sm">Restock</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0F766E]" />
              Unpaid Balances
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                Customer Debts ({unpaidCustomers.length})
              </p>
              {unpaidCustomers.length === 0 ? (
                <p className="text-sm text-slate-500">No unpaid customer balances.</p>
              ) : (
                unpaidCustomers.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2 text-sm">
                    <span>{c.name}</span>
                    <Badge variant="danger">{formatNaira(c.balance_kobo)}</Badge>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                Unpaid Supplier Invoices ({unpaidPurchases.length})
              </p>
              {unpaidPurchases.length === 0 ? (
                <p className="text-sm text-slate-500">All supplier invoices are paid.</p>
              ) : (
                unpaidPurchases.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2 text-sm">
                    <span>{p.supplier_name} ({p.reference_no})</span>
                    <Badge variant="warning">{formatNaira(p.total_kobo - p.amount_paid_kobo)}</Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
