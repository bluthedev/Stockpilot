"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Upload } from "lucide-react";
import { StockPilotLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useStore } from "@/components/providers/store-provider";
import { parseProductsCsv, SAMPLE_PRODUCT_CSV } from "@/lib/csv";
import { businessOnboardingSchema } from "@/lib/validators";

export default function OnboardingPage() {
  const router = useRouter();
  const { state, bootstrapBusiness, bulkImportProducts } = useStore();
  const [step, setStep] = useState<1 | 2>(1);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(state.business.name);
  const [businessType, setBusinessType] = useState(state.business.business_type);
  const [openingDate, setOpeningDate] = useState(state.business.opening_date);
  const [csvText, setCsvText] = useState("");

  async function handleStep1(e: React.FormEvent) {
    e.preventDefault();
    const parsed = businessOnboardingSchema.safeParse({
      name,
      businessType,
      currency: "NGN",
      openingDate,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Check your shop details");
      return;
    }
    setSaving(true);
    try {
      await bootstrapBusiness({
        name: parsed.data.name,
        businessType: parsed.data.businessType,
        currency: "NGN",
        openingDate: parsed.data.openingDate,
      });
      setStep(2);
    } catch (err) {
      toast.error((err as Error).message || "Could not create shop");
    } finally {
      setSaving(false);
    }
  }

  async function handleImportCsv() {
    if (!csvText.trim()) {
      router.push("/dashboard");
      return;
    }
    const { rows, errors } = parseProductsCsv(csvText);
    if (errors.length > 0) {
      toast.error(errors[0]);
      return;
    }
    setSaving(true);
    try {
      const count = await bulkImportProducts(rows);
      toast.success(`Imported ${count} products into ${name}!`);
      router.push("/inventory");
    } catch (err) {
      toast.error((err as Error).message || "Could not import products");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <StockPilotLogo href="/" size="lg" />
      </div>

      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
            <span>Step {step} of 2</span>
            <span>•</span>
            <span>{step === 1 ? "Shop Profile" : "Opening Stock"}</span>
          </div>
          <CardTitle className="text-xl">
            {step === 1 ? "Tell us about your shop" : "Import your starting products"}
          </CardTitle>
        </CardHeader>

        <CardContent>
          {step === 1 ? (
            <form onSubmit={handleStep1} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Shop Name</label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Luxe Glow Beauty Store"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Retail Category
                </label>
                <Select value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
                  <option value="cosmetics_beauty">Cosmetics & Beauty Supplies</option>
                  <option value="provision_minimart">Provision Store / Mini-Mart</option>
                  <option value="phone_accessories">Phone Accessories</option>
                  <option value="fashion_footwear">Fashion & Footwear</option>
                  <option value="household_goods">Household Goods</option>
                  <option value="other">Other Retail</option>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Currency
                  </label>
                  <Input value="NGN (₦)" disabled />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Opening Date
                  </label>
                  <Input
                    type="date"
                    required
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? "Creating Shop..." : "Continue to Stock Setup"}
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Paste CSV rows below or load our sample cosmetics catalogue to get started
                immediately.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCsvText(SAMPLE_PRODUCT_CSV)}
                >
                  <Upload className="h-4 w-4" />
                  Load Sample Cosmetics CSV
                </Button>
              </div>
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="name,sku,category,unit,purchase_cost_ngn,selling_price_ngn,quantity,low_stock_threshold"
                className="w-full rounded-lg border border-slate-200 p-3 font-mono text-xs text-slate-800 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button variant="ghost" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button variant="ghost" onClick={() => router.push("/dashboard")}>
                    Skip for now
                  </Button>
                </div>
                <Button onClick={handleImportCsv}>
                  <CheckCircle2 className="h-4 w-4" />
                  {csvText.trim() ? "Import & Finish" : "Go to Dashboard"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
