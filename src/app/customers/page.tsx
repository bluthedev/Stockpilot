"use client";

import { useState } from "react";
import { Plus, Users } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { customerSchema } from "@/lib/validators";
import { toast } from "sonner";

export default function CustomersPage() {
  const { state, addCustomer, recordCustomerPayment } = useStore();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");

  const totalReceivable = state.customers.reduce((sum, c) => sum + c.balance_kobo, 0);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = customerSchema.safeParse({ name, phone, dueDate, notes });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid customer");
      return;
    }
    try {
      await addCustomer(parsed.data);
      toast.success(`${parsed.data.name} added`);
      setShowAdd(false);
      setName("");
      setPhone("");
      setDueDate("");
      setNotes("");
    } catch (err) {
      toast.error((err as Error).message || "Could not add customer");
    }
  }

  async function handleRecordPayment(customerId: string) {
    const kobo = nairaToKobo(payAmount || "0");
    if (kobo <= 0) {
      toast.error("Enter a valid payment amount");
      return;
    }
    try {
      await recordCustomerPayment(customerId, kobo);
      toast.success(`Payment of ${formatNaira(kobo)} recorded`);
      setPayingId(null);
      setPayAmount("");
    } catch (err) {
      toast.error((err as Error).message || "Could not record payment");
    }
  }

  return (
    <AppShell
      title="Customers & Credit"
      subtitle={`Total outstanding credit: ${formatNaira(totalReceivable)}`}
      actions={
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      }
    >
      {showAdd && (
        <Card className="mb-5 border-[#0F766E]/30">
          <CardContent className="p-4 sm:p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2">
              <Input required placeholder="Customer Name *" value={name} onChange={(e) => setName(e.target.value)} />
              <Input placeholder="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Input type="date" placeholder="Due Date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              <Input placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Save Customer</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {state.customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers yet"
          description="Add customers to track part-payments, credit balances, and due dates."
          actionLabel="Add Customer"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Due Date</th>
                  <th className="px-4 py-3 text-right">Balance Owed</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.phone || "No phone"}</p>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-slate-600">
                      {c.due_date || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge variant={c.balance_kobo > 0 ? "danger" : "success"}>
                        {formatNaira(c.balance_kobo)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {c.balance_kobo > 0 && (
                        payingId === c.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Input
                              type="number"
                              min="1"
                              placeholder="₦"
                              value={payAmount}
                              onChange={(e) => setPayAmount(e.target.value)}
                              className="h-9 w-28"
                            />
                            <Button size="sm" onClick={() => handleRecordPayment(c.id)}>
                              Save
                            </Button>
                          </div>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => setPayingId(c.id)}>
                            Record Payment
                          </Button>
                        )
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
