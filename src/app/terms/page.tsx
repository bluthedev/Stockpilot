import Link from "next/link";
import { StockPilotLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function TermsPage() {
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
            <h1 className="text-2xl font-bold text-slate-900">Terms of Service</h1>
            <p className="mt-1 text-xs text-slate-500">Last updated: December 2026</p>
          </div>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">1. Account & Shop Ownership</h2>
            <p>
              You are responsible for safeguarding your StockPilot login credentials and managing
              role permissions for cashiers and stock managers invited to your shop workspace.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">2. Subscriptions & Paystack Billing</h2>
            <p>
              New accounts receive a 14-day free trial. Paid plans (Starter, Growth, Business) are
              billed monthly in Nigerian Naira (NGN) via Paystack. You may upgrade, downgrade, or
              cancel renewal at any time from Billing &amp; Plan.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">3. Your Business Data</h2>
            <p>
              You retain 100% ownership of your product catalogue, stock movements, sales, customer,
              and supplier records. You may export your full business dataset in JSON or CSV format
              at any time.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">4. Support</h2>
            <p>
              For billing, account recovery, or technical assistance, visit the{" "}
              <Link href="/support" className="font-semibold text-[#0F766E] hover:underline">
                Help &amp; Support Center
              </Link>{" "}
              or email support@stockpilot.ng.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
