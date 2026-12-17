"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { StockPilotLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (!isSupabaseConfigured()) {
        setSent(true);
        toast.success("Password recovery link prepared (Preview Mode)");
        return;
      }
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success("Recovery email sent! Check your inbox.");
    } catch (err) {
      toast.error((err as Error).message || "Unable to send recovery email");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <StockPilotLogo href="/" size="lg" />
      </div>

      <Card className="w-full max-w-md">
        {sent ? (
          <>
            <CardHeader className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F0FDFA] text-[#0F766E]">
                <MailCheck className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl">Check your email</CardTitle>
              <p className="text-sm text-slate-600">
                If an account exists for <span className="font-semibold text-slate-900">{email}</span>,
                we sent instructions to reset your password.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {!isSupabaseConfigured() && (
                <Link href="/reset-password" className="block">
                  <Button className="w-full">Continue to Reset Password (Preview Mode)</Button>
                </Link>
              )}
              <Button variant="outline" className="w-full" onClick={() => setSent(false)}>
                Try a different email
              </Button>
              <Link href="/login" className="block">
                <Button variant="ghost" className="w-full">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Sign in
                </Button>
              </Link>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader>
              <CardTitle className="text-xl">Reset your password</CardTitle>
              <p className="text-sm text-slate-600">
                Enter the email address linked to your StockPilot shop and we&apos;ll send a reset link.
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
                  <Input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="owner@myshop.ng"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Sending reset link..." : "Send reset link"}
                </Button>
              </form>
              <div className="mt-4 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign in
                </Link>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
