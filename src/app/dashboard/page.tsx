"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Flame, Package, Plus, ShoppingCart } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useStore } from "@/components/providers/store-provider";
import {
  calculateGrossMarginPercent,
  calculateGrossProfit,
  calculateOperatingProfit,
} from "@/lib/costing";
import { formatNaira, koboToNaira } from "@/lib/money";

export default function DashboardPage() {
  const { state } = useStore();
  const [range, setRange] = useState<"today" | "7d" | "all">("all");
  const [hideChecklist, setHideChecklist] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setNowMs(Date.now()));
    return () => cancelAnimationFrame(raf);
  }, []);

  const completedSales = useMemo(() => {
    if (range === "all" || nowMs === null) {
      return state.sales.filter((s) => s.status === "completed");
    }
    const todayStr = new Date(nowMs).toISOString().slice(0, 10);
    return state.sales.filter((s) => {
      if (s.status !== "completed") return false;
      if (range === "today") return s.created_at.slice(0, 10) === todayStr;
      if (range === "7d") return nowMs - new Date(s.created_at).getTime() <= 7 * 86400_000;
      return true;
    });
  }, [state.sales, range, nowMs]);

  const totalRevenueKobo = completedSales.reduce((sum, s) => sum + s.total_kobo, 0);
  const totalCogsKobo = completedSales.reduce((sum, s) => sum + s.cogs_kobo, 0);
  const grossProfitKobo = calculateGrossProfit(totalRevenueKobo, totalCogsKobo);
  const grossMargin = calculateGrossMarginPercent(totalRevenueKobo, totalCogsKobo);
  const totalExpensesKobo = state.expenses.reduce((sum, e) => sum + e.amount_kobo, 0);
  const operatingProfitKobo = calculateOperatingProfit(grossProfitKobo, totalExpensesKobo);

  const lowStockItems = state.products.filter(
    (p) => !p.is_archived && p.current_quantity <= p.low_stock_threshold
  );
  const customerDebtKobo = state.customers.reduce((sum, c) => sum + c.balance_kobo, 0);

  const chartData = useMemo(() => {
    const byDate = new Map<string, { date: string; revenue: number; grossProfit: number }>();
    for (const s of completedSales) {
      const day = s.created_at.slice(0, 10);
      const curr = byDate.get(day) ?? { date: day, revenue: 0, grossProfit: 0 };
      curr.revenue += koboToNaira(s.total_kobo);
      curr.grossProfit += koboToNaira(s.total_kobo - s.cogs_kobo);
      byDate.set(day, curr);
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [completedSales]);

  // Top sellers vs Slow movers
  const { topSellers, slowMovers } = useMemo(() => {
    const qtyByProd = new Map<string, { name: string; qty: number; revenueKobo: number }>();
    for (const sale of state.sales) {
      if (sale.status !== "completed") continue;
      for (const item of sale.items ?? []) {
        const curr = qtyByProd.get(item.product_id) ?? {
          name: item.product_name,
          qty: 0,
          revenueKobo: 0,
        };
        curr.qty += item.quantity;
        curr.revenueKobo += item.line_total_kobo;
        qtyByProd.set(item.product_id, curr);
      }
    }
    const top = Array.from(qtyByProd.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 4);
    const slow = state.products
      .filter((p) => !p.is_archived && p.current_quantity > 0 && !qtyByProd.has(p.id))
      .slice(0, 4);
    return { topSellers: top, slowMovers: slow };
  }, [state.sales, state.products]);

  const checklistSteps = [
    { label: "Shop profile created", done: true, href: "/settings" },
    { label: "5+ products stocked", done: state.products.length >= 5, href: "/inventory" },
    { label: "First sale recorded", done: state.sales.length > 0, href: "/pos" },
  ];

  return (
    <AppShell
      title="Shop Overview"
      subtitle={`${state.business.name} • Real-time sales, stock & profit visibility`}
      actions={
        <>
          <Link href="/inventory">
            <Button variant="outline" size="sm">
              <Plus className="h-4 w-4" />
              Add Stock
            </Button>
          </Link>
          <Link href="/pos">
            <Button size="sm">
              <ShoppingCart className="h-4 w-4" />
              Record Sale
            </Button>
          </Link>
        </>
      }
    >
      {/* Pulse Hero Strip + Timeframe Pills */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-teal-200 bg-gradient-to-r from-[#F0FDFA] to-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            Shop Pulse
          </p>
          <p className="mt-0.5 text-sm text-slate-700">
            <strong className="text-slate-900 tabular-nums">{formatNaira(totalRevenueKobo)}</strong>{" "}
            in sales •{" "}
            <strong className="text-[#15803D] tabular-nums">{formatNaira(grossProfitKobo)}</strong>{" "}
            gross profit ({grossMargin}% margin)
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-1 self-start sm:self-auto">
          {(
            [
              { id: "today", label: "Today" },
              { id: "7d", label: "7 Days" },
              { id: "all", label: "All Time" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRange(tab.id)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                range === tab.id
                  ? "bg-[#0F766E] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Onboarding Checklist */}
      {!hideChecklist && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-slate-700">Quick Setup:</span>
            {checklistSteps.map((step) => (
              <Link
                key={step.label}
                href={step.href}
                className={`inline-flex items-center gap-1.5 font-medium ${
                  step.done ? "text-[#15803D]" : "text-slate-600 hover:text-[#0F766E]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {step.label}
              </Link>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setHideChecklist(true)}
            className="text-slate-400 hover:text-slate-600"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Core KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Net Sales (Revenue)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {formatNaira(totalRevenueKobo)}
            </p>
            <Link
              href="/sales"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
            >
              {completedSales.length} completed sales <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Gross Profit (Net Sales − COGS)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#15803D]">
              {formatNaira(grossProfitKobo)}
            </p>
            <div className="mt-2 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#15803D]"
                  style={{ width: `${Math.min(100, Math.max(0, grossMargin))}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                Margin: <strong>{grossMargin}%</strong> • COGS: {formatNaira(totalCogsKobo)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Operating Profit (After Expenses)</p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                operatingProfitKobo >= 0 ? "text-slate-900" : "text-[#B91C1C]"
              }`}
            >
              {formatNaira(operatingProfitKobo)}
            </p>
            <Link
              href="/expenses"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:underline"
            >
              Expenses: {formatNaira(totalExpensesKobo)} <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Attention Needed</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#B45309]">
              {lowStockItems.length} low stock
            </p>
            <Link
              href="/customers"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:underline"
            >
              Customer credit: {formatNaira(customerDebtKobo)}
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 mb-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Revenue vs. Gross Profit (₦)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Record sales in this timeframe to see revenue and gross profit trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue (₦)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="grossProfit"
                    name="Gross Profit (₦)"
                    fill="#15803D"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Low-Stock Watchlist</CardTitle>
            <Link href="/alerts" className="text-xs font-semibold text-[#0F766E] hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {lowStockItems.length === 0 ? (
              <p className="text-sm text-slate-500">All products are well stocked.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStockItems.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <Link
                        href={`/inventory/${item.id}`}
                        className="font-medium text-slate-900 hover:text-[#0F766E]"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        Threshold: {item.low_stock_threshold} {item.unit}
                      </p>
                    </div>
                    <Badge variant={item.current_quantity <= 0 ? "danger" : "warning"}>
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      {item.current_quantity} left
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Fastest Sellers vs Slow-Moving Stock */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#0F766E]" />
              Fastest-Selling Products
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topSellers.length === 0 ? (
              <p className="text-sm text-slate-500">No sales recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {topSellers.map((item) => (
                  <div key={item.name} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-medium text-slate-900">{item.name}</span>
                    <span className="tabular-nums text-slate-600">
                      <strong>{item.qty}</strong> sold • {formatNaira(item.revenueKobo)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-slate-500" />
              Sitting on Shelf (No Recent Sales)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {slowMovers.length === 0 ? (
              <p className="text-sm text-slate-500">Every in-stock product has recent sales!</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {slowMovers.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                    <Link href={`/inventory/${p.id}`} className="font-medium text-slate-900 hover:text-[#0F766E]">
                      {p.name}
                    </Link>
                    <Badge variant="default">
                      {p.current_quantity} {p.unit} in stock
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
