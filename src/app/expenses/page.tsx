"use client";

import { useEffect, useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { expenseSchema } from "@/lib/validators";
import { toast } from "sonner";

export default function ExpensesPage() {
  const { state, addExpense } = useStore();
  const [showAdd, setShowAdd] = useState(false);
  const [category, setCategory] = useState("Power & Fuel");
  const [description, setDescription] = useState("");
  const [amountNaira, setAmountNaira] = useState("");
  const [expenseDate, setExpenseDate] = useState("");

  useEffect(() => {
    const raf = requestAnimationFrame(() =>
      setExpenseDate(new Date().toISOString().slice(0, 10))
    );
    return () => cancelAnimationFrame(raf);
  }, []);

  const totalExpenses = state.expenses.reduce((s, e) => s + e.amount_kobo, 0);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = expenseSchema.safeParse({
      category,
      description,
      amountNaira,
      expenseDate,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid expense");
      return;
    }
    try {
      await addExpense({
        category: parsed.data.category,
        description: parsed.data.description,
        amountKobo: nairaToKobo(parsed.data.amountNaira),
        expenseDate: parsed.data.expenseDate,
      });
      toast.success("Operating expense recorded");
      setShowAdd(false);
      setDescription("");
      setAmountNaira("");
    } catch (err) {
      toast.error((err as Error).message || "Could not record expense");
    }
  }

  return (
    <AppShell
      title="Operating Expenses"
      subtitle={`Total recorded: ${formatNaira(totalExpenses)} (deducted from Gross Profit to show Operating Profit)`}
      actions={
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus className="h-4 w-4" />
          Add Expense
        </Button>
      }
    >
      {showAdd && (
        <Card className="mb-5 border-[#0F766E]/30">
          <CardContent className="p-4 sm:p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="Power & Fuel">Power & Fuel</option>
                  <option value="Rent">Shop Rent</option>
                  <option value="Packaging">Packaging</option>
                  <option value="Transport">Transport / Delivery</option>
                  <option value="Staff Wages">Staff Wages</option>
                  <option value="Other">Other</option>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Description *</label>
                <Input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Fuel for shop generator" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Amount (₦) *</label>
                <Input type="number" min="1" step="0.01" required value={amountNaira} onChange={(e) => setAmountNaira(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
                <Input type="date" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
              </div>
              <div className="sm:col-span-3 flex items-end justify-end gap-2">
                <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Save Expense</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {state.expenses.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No operating expenses yet"
          description="Record shop rent, generator fuel, packaging, or delivery costs to see true Operating Profit."
          actionLabel="Add Expense"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="px-4 py-3 text-slate-600">{exp.expense_date}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{exp.category}</td>
                    <td className="px-4 py-3 text-slate-600">{exp.description}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatNaira(exp.amount_kobo)}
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
