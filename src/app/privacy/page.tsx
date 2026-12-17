import Link from "next/link";
import { StockPilotLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <StockPilotLogo href="/" />
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Create Account</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 text-sm text-slate-700 leading-relaxed">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Privacy Policy (NDPA Compliant)</h1>
            <p className="mt-1 text-xs text-slate-500">Last updated: December 2026</p>
          </div>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">1. Data We Collect</h2>
            <p>
              StockPilot collects only the information required to operate your shop: your name,
              email, phone number, shop profile, inventory, sales, supplier, and customer credit
              records. Payment card details are processed directly by Paystack and are never stored
              on StockPilot servers.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">2. Tenant Isolation & Security</h2>
            <p>
              Every business workspace is isolated using PostgreSQL Row-Level Security (RLS) so
              only authorized members of your shop can view or modify your records.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">3. Your Rights (NDPA Portability & Deletion)</h2>
            <p>
              In compliance with the Nigeria Data Protection Act (NDPA), you can export all your
              business data in JSON format from Shop Settings or request account closure from{" "}
              <Link href="/settings/account" className="font-semibold text-[#0F766E] hover:underline">
                Account Management
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
