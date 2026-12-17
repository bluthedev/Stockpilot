"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { useStore } from "@/components/providers/store-provider";
import { SettingsNav } from "@/components/settings/settings-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PLANS } from "@/lib/plans";
import { staffInviteSchema } from "@/lib/validators";
import type { UserRole } from "@/types/database";

export default function StaffPage() {
  const { state, setRole, inviteStaff, updateStaffRole, removeStaff } = useStore();
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("cashier");

  const maxStaff = PLANS[state.plan].maxStaff;
  const atSeatLimit = state.staff.length >= maxStaff;

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (atSeatLimit) {
      toast.error(`Your ${PLANS[state.plan].name} plan allows up to ${maxStaff} staff seat(s).`);
      return;
    }

    const parsed = staffInviteSchema.safeParse({
      name: inviteName,
      email: inviteEmail,
      role: inviteRole,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Check staff invite details");
      return;
    }

    if (state.staff.some((m) => m.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      toast.error("This email is already on your team.");
      return;
    }

    inviteStaff({
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
    });
    toast.success(`Invitation sent to ${parsed.data.email}`);
    setInviteName("");
    setInviteEmail("");
  }

  return (
    <AppShell
      title="Staff & Role Permissions"
      subtitle="Control who can sell, adjust stock, or view profit"
    >
      <SettingsNav />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#0F766E]" />
                Invite Staff
              </CardTitle>
              <Badge variant={atSeatLimit ? "warning" : "brand"}>
                {state.staff.length} / {maxStaff} seats
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {atSeatLimit ? (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-semibold">Seat limit reached on {PLANS[state.plan].name} plan</p>
                <p>
                  Upgrade your plan to invite more cashiers or stock managers.
                </p>
                <Link href="/settings/billing" className="block">
                  <Button size="sm" className="w-full">
                    Upgrade Plan
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleInvite} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Staff Name
                  </label>
                  <Input
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Kemi Adeyemi"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Staff Email
                  </label>
                  <Input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="cashier@myshop.ng"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
                  <Select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  >
                    <option value="cashier">Cashier (POS & Sales only)</option>
                    <option value="stock_manager">Stock Manager (Inventory & Purchases)</option>
                    <option value="owner">Owner (Full Access)</option>
                  </Select>
                </div>
                <Button type="submit" className="w-full">
                  Send Invite
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
              Team Members ({state.staff.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-100">
              {state.staff.map((m) => {
                const isPrimaryOwner = m.email === state.userEmail;
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {m.name}{" "}
                        {isPrimaryOwner && (
                          <span className="text-xs font-normal text-slate-500">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={m.status === "active" ? "success" : "info"}>
                        {m.status}
                      </Badge>
                      {!isPrimaryOwner ? (
                        <select
                          aria-label={`Role for ${m.name}`}
                          value={m.role}
                          onChange={(e) => {
                            updateStaffRole(m.id, e.target.value as UserRole);
                            toast.success(`Updated ${m.name}'s role`);
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                        >
                          <option value="cashier">Cashier</option>
                          <option value="stock_manager">Stock Manager</option>
                          <option value="owner">Owner</option>
                        </select>
                      ) : (
                        <Badge variant="brand" className="capitalize">
                          {m.role.replace("_", " ")}
                        </Badge>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRole(m.role);
                          toast.info(`Switched preview view to ${m.role.replace("_", " ")}`);
                        }}
                      >
                        Preview View
                      </Button>
                      {m.status === "invited" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Resend invite"
                          onClick={() => toast.success(`Invite resent to ${m.email}`)}
                        >
                          <Mail className="h-4 w-4" />
                        </Button>
                      )}
                      {!isPrimaryOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Remove staff member"
                          onClick={() => {
                            removeStaff(m.id);
                            toast.success(`Removed ${m.name}`);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
