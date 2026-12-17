"use client";

import { useState } from "react";
import { Plus, Truck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { supplierSchema } from "@/lib/validators";
import { toast } from "sonner";

export default function SuppliersPage() {
  const { state, addSupplier } = useStore();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = supplierSchema.safeParse({ name, phone, email, notes });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid supplier");
      return;
    }
    try {
      await addSupplier(parsed.data);
      toast.success(`${parsed.data.name} added`);
      setShowAdd(false);
      setName("");
      setPhone("");
      setEmail("");
      setNotes("");
    } catch (err) {
      toast.error((err as Error).message || "Could not add supplier");
    }
  }

  return (
    <AppShell
      title="Suppliers"
      subtitle="Manage wholesalers and direct brand distributors"
      actions={
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus className="h-4 w-4" />
          Add Supplier
        </Button>
      }
    >
      {showAdd && (
        <Card className="mb-5 border-[#0F766E]/30">
          <CardContent className="p-4 sm:p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2">
              <Input required placeholder="Supplier Name *" value={name} onChange={(e) => setName(e.target.value)} />
              <Input placeholder="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Input type="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Save Supplier</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {state.suppliers.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No suppliers yet"
          description="Add your wholesalers so you can track purchases and restock costs."
          actionLabel="Add Supplier"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.suppliers.map((s) => (
            <Card key={s.id}>
              <CardContent className="p-4">
                <h3 className="font-semibold text-slate-900">{s.name}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.phone || "No phone"}</p>
                {s.email && <p className="text-xs text-slate-500">{s.email}</p>}
                {s.notes && <p className="mt-2 text-xs text-slate-500">{s.notes}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
