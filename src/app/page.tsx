import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, PackageCheck, ShoppingCart } from "lucide-react";
import { StockPilotLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <StockPilotLogo href="/" />
          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/signup">
              <Button variant="outline" size="sm">
                Create Account
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm">Open Shop Demo</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-teal-200 bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E]">
              Built for Nigerian Independent Retailers
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Know your stock. Track your sales. Understand your profit.
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Replace scattered notebooks, calculators, and memory-based stock tracking with a
              fast, mobile-first daily operating system for your shop.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/dashboard">
                <Button size="lg">
                  Launch Interactive Demo
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/onboarding">
                <Button variant="outline" size="lg">
                  Set Up a New Shop
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0F766E]">
                <ShoppingCart className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">15-Second POS Checkout</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Tap products, pick cash, bank transfer, or part-payment, deduct stock atomically,
                and share a WhatsApp or printed receipt.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0F766E]">
                <PackageCheck className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">Auditable Stock Ledger</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Every sale, supplier receipt, and damaged/missing adjustment is recorded in an
                append-only stock ledger—no silent overwrites.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0F766E]">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">Real Gross & Operating Profit</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Weighted-average costing calculates true COGS so you never confuse daily revenue
                with actual gross or operating profit.
              </p>
            </div>
          </div>

          <div className="mt-12 rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Simple, Transparent Plans
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                { id: "starter", name: "Starter", price: "₦3,500/mo", desc: "1 location, 1 user, up to 100 products" },
                { id: "growth", name: "Growth", price: "₦5,500/mo", desc: "Up to 1,000 products, 3 staff, purchases & credit" },
                { id: "business", name: "Business", price: "₦7,000/mo", desc: "Up to 3,000 products, 5 staff, audit logs & exports" },
              ].map((tier) => (
                <div key={tier.name} className="rounded-lg border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{tier.name}</span>
                      <span className="font-bold text-[#0F766E] tabular-nums">{tier.price}</span>
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                      {tier.desc}
                    </p>
                  </div>
                  <Link href={`/signup?plan=${tier.id}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      Start 14-Day Trial
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} StockPilot. Built for independent retailers.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/support" className="hover:text-slate-900">Help &amp; Support</Link>
            <Link href="/terms" className="hover:text-slate-900">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-slate-900">Privacy Policy</Link>
            <Link href="/login" className="hover:text-slate-900">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
