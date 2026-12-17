"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { calculateGrossProfit, calculateOperatingProfit } from "@/lib/costing";
import { toCsv } from "@/lib/csv";
import { formatNaira, koboToNaira } from "@/lib/money";
import { toast } from "sonner";

export default function ReportsPage() {
  const { state } = useStore();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filteredSales = useMemo(() => {
    return state.sales.filter((s) => {
      if (s.status !== "completed") return false;
      const day = s.created_at.slice(0, 10);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [state.sales, fromDate, toDate]);

  const filteredExpenses = useMemo(() => {
    return state.expenses.filter((e) => {
      if (fromDate && e.expense_date < fromDate) return false;
      if (toDate && e.expense_date > toDate) return false;
      return true;
    });
  }, [state.expenses, fromDate, toDate]);

  const netSales = filteredSales.reduce((s, r) => s + r.total_kobo, 0);
  const cogs = filteredSales.reduce((s, r) => s + r.cogs_kobo, 0);
  const grossProfit = calculateGrossProfit(netSales, cogs);
  const expenses = filteredExpenses.reduce((s, e) => s + e.amount_kobo, 0);
  const operatingProfit = calculateOperatingProfit(grossProfit, expenses);

  function exportSalesCsv() {
    const csv = toCsv(
      ["Receipt", "Date", "Customer", "Payment Status", "Net Sales (NGN)", "COGS (NGN)", "Gross Profit (NGN)"],
      filteredSales.map((s) => [
        s.receipt_no,
        s.created_at.slice(0, 10),
        s.customer_name || "Walk-in",
        s.payment_status,
        koboToNaira(s.total_kobo),
        koboToNaira(s.cogs_kobo),
        koboToNaira(s.total_kobo - s.cogs_kobo),
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stockpilot-sales-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Sales & profit CSV exported");
  }

  return (
    <AppShell
      title="Profit & Sales Reports"
      subtitle="Transparent calculation basis: Gross Profit = Net Sales − COGS; Operating Profit = Gross Profit − Expenses"
      actions={
        <Button size="sm" onClick={exportSalesCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">From</label>
          <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">To</label>
          <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Net Sales</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{formatNaira(netSales)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Cost of Goods Sold (COGS)</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{formatNaira(cogs)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Gross Profit</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#15803D]">
              {formatNaira(grossProfit)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Operating Profit</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#0F766E]">
              {formatNaira(operatingProfit)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Underlying Sales Transactions ({filteredSales.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Receipt</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Net Sales</th>
                  <th className="px-4 py-2.5 text-right">COGS</th>
                  <th className="px-4 py-2.5 text-right">Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold">{s.receipt_no}</td>
                    <td className="px-4 py-2.5 text-slate-600">{s.created_at.slice(0, 10)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNaira(s.total_kobo)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{formatNaira(s.cogs_kobo)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#15803D]">
                      {formatNaira(s.total_kobo - s.cogs_kobo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
