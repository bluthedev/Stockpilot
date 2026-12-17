"use client";

import { useState } from "react";
import { Download, RotateCcw, Store } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { useStore } from "@/components/providers/store-provider";
import { SettingsNav } from "@/components/settings/settings-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { shopSettingsSchema } from "@/lib/validators";

export default function SettingsPage() {
  const { state, updateBusiness, resetDemoData } = useStore();
  const [name, setName] = useState(state.business.name);
  const [businessType, setBusinessType] = useState(state.business.business_type);
  const [phone, setPhone] = useState(state.business.phone ?? "");
  const [address, setAddress] = useState(state.business.address ?? "");
  const [receiptFooter, setReceiptFooter] = useState(state.business.receipt_footer ?? "");
  const [defaultThreshold, setDefaultThreshold] = useState(
    String(state.business.default_low_stock_threshold ?? 5)
  );
  const [allowNegative, setAllowNegative] = useState(state.business.allow_negative_stock);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const parsed = shopSettingsSchema.safeParse({
      name,
      businessType,
      phone,
      address,
      receiptFooter,
      defaultLowStockThreshold: defaultThreshold,
      allowNegativeStock: allowNegative,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Check your shop settings");
      return;
    }

    try {
      await updateBusiness({
        name: parsed.data.name,
        business_type: parsed.data.businessType,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        receipt_footer: parsed.data.receiptFooter || null,
        default_low_stock_threshold: parsed.data.defaultLowStockThreshold,
        allow_negative_stock: parsed.data.allowNegativeStock,
      });
      toast.success("Business settings saved");
    } catch (err) {
      toast.error((err as Error).message || "Could not save settings");
    }
  }

  function handleExportAllData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stockpilot-data-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Full business data exported (NDPA portability)");
  }

  return (
    <AppShell
      title="Business Settings"
      subtitle="Manage shop profile, receipt details, stock rules, and data portability"
    >
      <SettingsNav />

      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="h-5 w-5 text-[#0F766E]" />
              Shop Profile & Preferences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Shop Name
                  </label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Retail Category
                  </label>
                  <Select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                  >
                    <option value="cosmetics_beauty">Cosmetics & Beauty Supplies</option>
                    <option value="provision_minimart">Provision Store / Mini-Mart</option>
                    <option value="phone_accessories">Phone Accessories</option>
                    <option value="fashion_footwear">Fashion & Footwear</option>
                    <option value="household_goods">Household Goods</option>
                    <option value="other">Other Retail</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Shop Phone / WhatsApp
                  </label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0803 412 8890"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Default Low-Stock Threshold
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={500}
                    value={defaultThreshold}
                    onChange={(e) => setDefaultThreshold(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Shop Address (shown on receipts)
                </label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Suite 14, Balogun Plaza, Ikeja, Lagos"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Receipt Footer Note
                </label>
                <Input
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  placeholder="Thank you for shopping with us!"
                />
              </div>

              <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowNegative}
                  onChange={(e) => setAllowNegative(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#0F766E]"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">Allow negative stock</p>
                  <p className="text-xs text-slate-500">
                    Disabled by default to prevent accidental overselling. Enable only if your shop
                    regularly sells before entering restocks.
                  </p>
                </div>
              </label>

              <Button type="submit">Save Changes</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Privacy, Backups & Demo Controls</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={handleExportAllData}>
              <Download className="h-4 w-4" />
              Export All Shop Data (JSON)
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                resetDemoData();
                toast.success("Demo shop data reset to defaults");
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Reset Preview Data
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
