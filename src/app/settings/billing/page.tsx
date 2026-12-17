"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Printer,
  Receipt,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { useStore } from "@/components/providers/store-provider";
import { SettingsNav } from "@/components/settings/settings-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNaira } from "@/lib/money";
import { PLANS, type PlanId } from "@/lib/plans";

function BillingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    state,
    recordBillingPayment,
    cancelSubscription,
    reactivateSubscription,
  } = useStore();

  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const verifiedRef = useRef<string | null>(null);

  const referenceParam = searchParams.get("reference") || searchParams.get("trxref");

  useEffect(() => {
    if (!referenceParam || verifiedRef.current === referenceParam) return;
    verifiedRef.current = referenceParam;

    fetch("/api/paystack/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: referenceParam, fallbackPlan: state.plan }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.verified) {
          recordBillingPayment({
            plan: data.plan as PlanId,
            reference: data.reference || referenceParam,
            channel: data.channel || "Paystack Checkout",
          });
          toast.success(`Payment verified! Switched to ${PLANS[data.plan as PlanId].name} plan.`);
          router.replace("/settings/billing");
        } else {
          toast.error(data.error || "Could not verify Paystack payment");
        }
      })
      .catch(() => {
        toast.error("Unable to verify payment right now");
      });
  }, [referenceParam, state.plan, recordBillingPayment, router]);

  async function handleSubscribe(planId: PlanId) {
    setLoadingPlan(planId);
    try {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          email: state.userEmail,
          businessId: state.business.id,
        }),
      });
      const data = await res.json();
      if (data.authorizationUrl) {
        window.location.assign(data.authorizationUrl);
        return;
      }

      const previewRef = `SP-PREV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      recordBillingPayment({
        plan: planId,
        reference: previewRef,
        channel: "Preview Mode • Instant Activation",
      });
      toast.success(`Switched to ${PLANS[planId].name} plan (Preview Mode)`);
    } catch {
      toast.error("Could not initialize Paystack checkout");
    } finally {
      setLoadingPlan(null);
    }
  }

  const currentPlan = PLANS[state.plan];
  const activeProductsCount = state.products.filter((p) => !p.is_archived).length;
  const productUsagePct = Math.min(
    100,
    Math.round((activeProductsCount / currentPlan.maxProducts) * 100)
  );
  const staffCount = state.staff.length;
  const staffUsagePct = Math.min(
    100,
    Math.round((staffCount / currentPlan.maxStaff) * 100)
  );

  const statusBadge =
    state.subscriptionStatus === "active"
      ? { label: "Active", variant: "success" as const }
      : state.subscriptionStatus === "trialing"
        ? { label: "14-Day Trial", variant: "brand" as const }
        : state.subscriptionStatus === "cancelled"
          ? { label: "Cancelled", variant: "warning" as const }
          : { label: "Past Due", variant: "danger" as const };

  return (
    <div className="space-y-6">
      {/* Subscription Status & Usage */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 border-teal-200 bg-[#F0FDFA]/60">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#0F766E]" />
                <span className="text-sm font-semibold text-slate-900">
                  {currentPlan.name} Plan
                </span>
                <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
              </div>
              <p className="text-sm text-slate-600">
                {currentPlan.priceLabel} •{" "}
                {state.subscriptionStatus === "cancelled"
                  ? "Access continues until the end of your current period."
                  : state.subscriptionStatus === "trialing"
                    ? `Trial ends ${new Date(state.trialEndsAt).toLocaleDateString("en-NG")}`
                    : `Next renewal: ${new Date(state.nextBillingDate).toLocaleDateString("en-NG")}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {state.subscriptionStatus === "cancelled" ? (
                <Button
                  size="sm"
                  onClick={() => {
                    reactivateSubscription();
                    toast.success("Subscription reactivated");
                  }}
                >
                  Reactivate Plan
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmCancel((v) => !v)}
                >
                  {confirmCancel ? "Keep Plan" : "Cancel Plan"}
                </Button>
              )}
            </div>
          </CardContent>
          {confirmCancel && (
            <div className="border-t border-teal-200 bg-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                Cancel automatic Paystack renewal? Your shop data remains safe and exportable.
              </p>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  cancelSubscription();
                  setConfirmCancel(false);
                  toast.success("Subscription renewal cancelled");
                }}
              >
                Confirm Cancellation
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Plan Usage
            </p>
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                <span>Active Products</span>
                <span className="tabular-nums">
                  {activeProductsCount} / {currentPlan.maxProducts}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0F766E]"
                  style={{ width: `${productUsagePct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                <span>Staff Seats</span>
                <span className="tabular-nums">
                  {staffCount} / {currentPlan.maxStaff}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0F766E]"
                  style={{ width: `${staffUsagePct}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Plan Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        {(Object.keys(PLANS) as PlanId[]).map((planId) => {
          const plan = PLANS[planId];
          const isCurrent = state.plan === planId;
          return (
            <Card
              key={plan.id}
              className={isCurrent ? "border-[#0F766E] ring-1 ring-[#0F766E]" : ""}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    {plan.name}
                    {plan.id === "growth" && !isCurrent && (
                      <Sparkles className="h-4 w-4 text-[#0F766E]" />
                    )}
                  </CardTitle>
                  {isCurrent && <Badge variant="brand">Current</Badge>}
                </div>
                <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">
                  {plan.priceLabel}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm text-slate-600">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={isCurrent ? "outline" : "primary"}
                  disabled={isCurrent || loadingPlan === planId}
                  onClick={() => handleSubscribe(planId)}
                >
                  {isCurrent
                    ? "Active Plan"
                    : loadingPlan === planId
                      ? "Connecting Paystack..."
                      : `Switch to ${plan.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Billing History */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4 text-[#0F766E]" />
            Billing History & Invoices
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="no-print"
          >
            <Printer className="h-4 w-4" />
            Print Statement
          </Button>
        </CardHeader>
        <CardContent>
          {state.billingHistory.length === 0 ? (
            <p className="text-sm text-slate-500">
              No invoices yet. Your first invoice will appear here after your trial or upgrade.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Plan</th>
                    <th className="py-2.5 pr-4">Channel</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.billingHistory.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-3 pr-4 text-slate-600 tabular-nums">
                        {new Date(inv.paid_at).toLocaleDateString("en-NG")}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-800">
                        {inv.reference}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {inv.plan_name}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{inv.channel}</td>
                      <td className="py-3 pr-4 font-semibold tabular-nums text-slate-900">
                        {formatNaira(inv.amount_kobo)}
                      </td>
                      <td className="py-3">
                        <Badge
                          variant={
                            inv.status === "paid"
                              ? "success"
                              : inv.status === "pending"
                                ? "warning"
                                : "danger"
                          }
                          className="capitalize"
                        >
                          {inv.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function BillingPage() {
  return (
    <AppShell
      title="Billing & Subscription"
      subtitle="Manage your Naira plan, usage limits, and Paystack invoices"
    >
      <SettingsNav />
      <Suspense fallback={<div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />}>
        <BillingContent />
      </Suspense>
    </AppShell>
  );
}
