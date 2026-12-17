"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  LifeBuoy,
  Mail,
  MessageSquare,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { useStore } from "@/components/providers/store-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PLANS } from "@/lib/plans";
import { supportTicketSchema } from "@/lib/validators";
import type { SupportTicket } from "@/types/database";

const FAQS = [
  {
    q: "How does StockPilot calculate my Cost of Goods Sold (COGS) and profit?",
    a: "StockPilot uses Weighted-Average Costing (WAC). Whenever you receive a supplier purchase at a new unit cost, the product's average cost updates automatically. Each POS sale locks in that unit cost so your Gross Profit stays accurate even if prices change later.",
  },
  {
    q: "How do Paystack monthly subscriptions and upgrades work?",
    a: "All plans are billed monthly in Naira via Paystack (card, bank transfer, or USSD). When you upgrade on the Billing & Plan page, your new product and staff limits unlock immediately after Paystack verifies the payment.",
  },
  {
    q: "What happens if a cashier makes a mistake on a sale?",
    a: "Sales are never silently deleted. Instead, open the sale in Sales History and void it with a reason. StockPilot records a reversal movement in the stock ledger, restores the inventory quantities, and logs the void in Audit Logs.",
  },
  {
    q: "How do I invite my cashier or stock manager?",
    a: "Go to Settings -> Staff & Roles, enter your team member's email, and choose Cashier (POS & Sales only) or Stock Manager (Inventory & Purchases). Growth supports up to 3 seats and Business supports up to 5 seats.",
  },
  {
    q: "Can I export all my shop data for backup or NDPA compliance?",
    a: "Yes. Go to Settings -> Shop Settings and click 'Export All Shop Data (JSON)' to download a complete copy of your products, stock movements, sales, customers, suppliers, and expenses at any time.",
  },
];

export default function SupportPage() {
  const { state, createSupportTicket } = useStore();
  const [search, setSearch] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<SupportTicket["category"]>("inventory_pos");
  const [priority, setPriority] = useState<SupportTicket["priority"]>("normal");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filteredFaqs = FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    const parsed = supportTicketSchema.safeParse({
      subject,
      category,
      priority,
      message,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Check your support request");
      return;
    }

    setSubmitting(true);
    try {
      await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const ticket = createSupportTicket(parsed.data);
      toast.success(`Support ticket ${ticket.ticket_no} created!`);
      setSubject("");
      setMessage("");
    } catch {
      toast.error("Unable to submit ticket right now");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell
      title="Help & Support Center"
      subtitle="Search guides, submit a support request, or track your open tickets"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 cols: FAQ + Ticket History */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-[#0F766E]" />
                  Frequently Asked Questions
                </CardTitle>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search help articles..."
                    className="pl-8"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {filteredFaqs.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">
                  No help articles match &ldquo;{search}&rdquo;. Submit a ticket on the right and
                  our team will help you.
                </p>
              ) : (
                filteredFaqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={faq.q} className="py-3">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold text-slate-900 hover:text-[#0F766E]"
                      >
                        <span>{faq.q}</span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">{faq.a}</p>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="h-4 w-4 text-[#0F766E]" />
                Your Support Tickets ({state.supportTickets.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {state.supportTickets.length === 0 ? (
                <p className="text-sm text-slate-500">
                  You have no support tickets yet. Need help? Use the form to reach our team.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {state.supportTickets.map((t) => (
                    <div key={t.id} className="py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#0F766E]">
                            {t.ticket_no}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {t.subject}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {t.priority === "high" && <Badge variant="warning">High Priority</Badge>}
                          <Badge variant={t.status === "resolved" ? "success" : "info"}>
                            {t.status.replace("_", " ")}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600">{t.message}</p>
                      <p className="text-[11px] text-slate-400">
                        Submitted {new Date(t.created_at).toLocaleString("en-NG")} •{" "}
                        {t.category.replace("_", " ")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right col: Ticket Form + Direct Channels */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LifeBuoy className="h-5 w-5 text-[#0F766E]" />
                Submit a Support Request
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitTicket} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Subject
                  </label>
                  <Input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Need help importing CSV stock"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Category
                    </label>
                    <Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SupportTicket["category"])}
                    >
                      <option value="inventory_pos">Inventory & POS</option>
                      <option value="billing">Billing & Paystack</option>
                      <option value="account_access">Account & Login</option>
                      <option value="feature_request">Feature Request</option>
                      <option value="bug">Report a Bug</option>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Priority
                    </label>
                    <Select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as SupportTicket["priority"])}
                    >
                      <option value="normal">Normal</option>
                      <option value="high">High (Urgent)</option>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Details
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe what happened and what you were trying to do..."
                    className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-800 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  <Send className="h-4 w-4" />
                  {submitting ? "Sending..." : "Submit Ticket"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-teal-200 bg-[#F0FDFA]/60">
            <CardContent className="p-5 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">Support SLA</span>
                <Badge variant="brand">{PLANS[state.plan].name} Plan</Badge>
              </div>
              <p className="text-xs text-slate-600">
                {state.plan === "business"
                  ? "Priority onboarding & same-day WhatsApp/email response (Mon–Sat, 8am–7pm WAT)."
                  : "Standard response within 24 hours (Mon–Sat, 8am–6pm WAT)."}
              </p>
              <div className="pt-1 flex items-center gap-2 text-xs font-medium text-[#0F766E]">
                <Mail className="h-4 w-4" />
                <span>support@stockpilot.ng</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
