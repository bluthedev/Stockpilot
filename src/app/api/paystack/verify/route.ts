import { NextResponse } from "next/server";
import { z } from "zod";
import { PLANS, type PlanId } from "@/lib/plans";

const verifySchema = z.object({
  reference: z.string().min(3),
  fallbackPlan: z.enum(["starter", "growth", "business"]).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment reference" }, { status: 400 });
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey || secretKey.includes("your_paystack_secret_key")) {
      const plan: PlanId = parsed.data.fallbackPlan ?? "growth";
      return NextResponse.json({
        verified: true,
        mode: "preview",
        plan,
        reference: parsed.data.reference,
        channel: "Preview Checkout",
        amountKobo: PLANS[plan].priceKobo,
      });
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(parsed.data.reference)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
      }
    );

    const payload = await response.json();
    if (!response.ok || !payload.status || payload.data?.status !== "success") {
      return NextResponse.json(
        { verified: false, error: payload.message || "Payment verification failed" },
        { status: 400 }
      );
    }

    const metaPlan = payload.data?.metadata?.plan;
    const plan: PlanId =
      metaPlan === "starter" || metaPlan === "growth" || metaPlan === "business"
        ? metaPlan
        : parsed.data.fallbackPlan ?? "growth";

    return NextResponse.json({
      verified: true,
      mode: "live",
      plan,
      reference: payload.data.reference as string,
      channel: `Paystack • ${(payload.data.channel as string) || "card"}`,
      amountKobo: payload.data.amount as number,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
