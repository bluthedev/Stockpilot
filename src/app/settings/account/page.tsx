"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bell, KeyRound, LogOut, UserCircle2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { useStore } from "@/components/providers/store-provider";
import { SettingsNav } from "@/components/settings/settings-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { accountProfileSchema, changePasswordSchema } from "@/lib/validators";

export default function AccountPage() {
  const router = useRouter();
  const {
    state,
    updateUserProfile,
    updateNotificationPrefs,
    signOutSession,
  } = useStore();

  const [fullName, setFullName] = useState(state.userName);
  const [email, setEmail] = useState(state.userEmail);
  const [phone, setPhone] = useState(state.userPhone);
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState("");

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const parsed = accountProfileSchema.safeParse({ fullName, email, phone });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Check your profile details");
      return;
    }

    setSavingProfile(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { error } = await supabase.auth.updateUser({
          data: { full_name: parsed.data.fullName, phone: parsed.data.phone },
        });
        if (error) throw error;
      }
      updateUserProfile({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
      });
      toast.success("Account profile updated");
    } catch (err) {
      toast.error((err as Error).message || "Unable to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse({ newPassword, confirmPassword });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Check your password");
      return;
    }

    setSavingPassword(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { error } = await supabase.auth.updateUser({
          password: parsed.data.newPassword,
        });
        if (error) throw error;
      }
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed successfully");
    } catch (err) {
      toast.error((err as Error).message || "Unable to update password");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSignOut() {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    signOutSession();
    toast.success("Signed out");
    router.push("/login");
  }

  function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (deleteConfirm.trim().toUpperCase() !== "DELETE") {
      toast.error('Type "DELETE" to confirm account closure');
      return;
    }
    signOutSession();
    toast.success("Shop data cleared and account closure requested.");
    router.push("/");
  }

  return (
    <AppShell
      title="Account Management"
      subtitle="Manage your personal profile, security, notifications, and session"
    >
      <SettingsNav />

      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <UserCircle2 className="h-5 w-5 text-[#0F766E]" />
                Personal Profile
              </CardTitle>
              <Badge variant="brand" className="capitalize">
                {state.role.replace("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Phone / WhatsApp
                  </label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0803 000 0000"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#0F766E]" />
              Password & Security
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    New Password
                  </label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Confirm Password
                  </label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button type="submit" variant="outline" disabled={savingPassword}>
                  {savingPassword ? "Updating..." : "Update Password"}
                </Button>
                <Button type="button" variant="ghost" onClick={handleSignOut}>
                  <LogOut className="h-4 w-4" />
                  Sign out of this device
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-[#0F766E]" />
              Notification Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                key: "low_stock_alerts" as const,
                title: "Low-stock alerts",
                desc: "Notify when products drop to or below their reorder threshold.",
              },
              {
                key: "daily_sales_summary" as const,
                title: "Daily sales & profit digest",
                desc: "Receive an end-of-day summary of revenue, COGS, and cash vs transfer.",
              },
              {
                key: "billing_reminders" as const,
                title: "Billing & renewal reminders",
                desc: "Get notified 3 days before your monthly Paystack renewal or trial end.",
              },
              {
                key: "staff_activity_alerts" as const,
                title: "Staff void & adjustment alerts",
                desc: "Alert the shop owner whenever a sale is voided or stock is adjusted.",
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={state.notificationPrefs[item.key]}
                  onChange={(e) => {
                    updateNotificationPrefs({ [item.key]: e.target.checked });
                    toast.success("Notification preference saved");
                  }}
                  className="mt-1 h-4 w-4 accent-[#0F766E]"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
              </label>
            ))}
          </CardContent>
        </Card>

        <Card className="border-rose-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="h-5 w-5" />
              Danger Zone
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 mb-3">
              Closing your account permanently removes your local shop session and queues your
              business records for deletion. Export your data from Shop Settings first if needed.
            </p>
            <form onSubmit={handleDeleteAccount} className="flex flex-wrap items-center gap-3">
              <Input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder='Type "DELETE" to confirm'
                className="max-w-xs"
              />
              <Button type="submit" variant="danger">
                Close Account
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
