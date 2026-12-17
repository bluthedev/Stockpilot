"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { StockPilotLogo } from "@/components/brand/logo";
import { useStore } from "@/components/providers/store-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PLANS, type PlanId } from "@/lib/plans";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { startTrialForNewUser } = useStore();

  const planParam = searchParams.get("plan");
  const initialPlan: PlanId =
    planParam === "starter" || planParam === "growth" || planParam === "business"
      ? planParam
      : "growth";

  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptedTerms) {
      toast.error("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }

    if (!isSupabaseConfigured()) {
      startTrialForNewUser({ fullName, email, plan: selectedPlan });
      toast.success("Account created! Your 14-day free trial has started.");
      router.push("/onboarding");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, selected_plan: selectedPlan },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (error) throw error;

      startTrialForNewUser({ fullName, email, plan: selectedPlan });

      if (!data.session) {
        setVerificationSent(true);
        toast.success("Check your email to confirm your account.");
        return;
      }

      toast.success("Account created! Let's set up your shop.");
      router.push("/onboarding");
    } catch (err) {
      toast.error((err as Error).message || "Unable to sign up");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendConfirmation() {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (error) throw error;
      toast.success("Confirmation email resent!");
    } catch (err) {
      toast.error((err as Error).message || "Could not resend confirmation email");
    }
  }

  if (verificationSent) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F0FDFA] text-[#0F766E]">
            <MailCheck className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl">Confirm your email</CardTitle>
          <p className="text-sm text-slate-600">
            We sent a confirmation link to <span className="font-semibold text-slate-900">{email}</span>.
            Click the link in your inbox to activate your shop.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full" onClick={handleResendConfirmation}>
            Resend confirmation email
          </Button>
          <Link href="/login" className="block">
            <Button variant="ghost" className="w-full">
              Back to Sign in
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-xl">Create your StockPilot account</CardTitle>
          <Badge variant="brand">14-day free trial</Badge>
        </div>
        <p className="text-sm text-slate-600">
          Set up your shop in under 2 minutes. No card required to start.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg border border-teal-200 bg-[#F0FDFA] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F766E]">
                Selected Plan: {PLANS[selectedPlan].name} ({PLANS[selectedPlan].priceLabel})
              </span>
              <select
                aria-label="Choose plan"
                value={selectedPlan}
                onChange={(e) => setSelectedPlan(e.target.value as PlanId)}
                className="rounded border border-teal-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700"
              >
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="business">Business</option>
              </select>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
              {PLANS[selectedPlan].features[2]} • {PLANS[selectedPlan].features[1]}
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Full Name</label>
            <Input
              required
              autoComplete="name"
              placeholder="Amaka Okafor"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Work Email</label>
            <Input
              type="email"
              required
              autoComplete="email"
              placeholder="amaka@luxeglow.ng"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0F766E]"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="font-semibold text-[#0F766E] hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-semibold text-[#0F766E] hover:underline">
                Privacy Policy
              </Link>{" "}
              (NDPA compliant).
            </span>
          </label>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creating account..." : "Continue to Shop Setup"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#0F766E] hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <StockPilotLogo href="/" size="lg" />
      </div>
      <Suspense fallback={<div className="h-96 w-full max-w-md rounded-xl border border-slate-200 bg-white animate-pulse" />}>
        <SignupForm />
      </Suspense>
    </div>
  );
}
