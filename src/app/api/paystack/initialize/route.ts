import { NextResponse } from "next/server";
import { z } from "zod";
import { PLANS } from "@/lib/plans";

const initSchema = z.object({
  plan: z.enum(["starter", "growth", "business"]),
  email: z.string().email(),
  businessId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = initSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subscription payload" }, { status: 400 });
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey || secretKey.includes("your_paystack_secret_key")) {
      return NextResponse.json({
        mode: "preview",
        message: "PAYSTACK_SECRET_KEY not configured; handled in preview mode.",
      });
    }

    const planDef = PLANS[parsed.data.plan];
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: parsed.data.email,
        amount: planDef.priceKobo,
        currency: "NGN",
        callback_url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/settings/billing`,
        metadata: {
          business_id: parsed.data.businessId,
          plan: parsed.data.plan,
        },
      }),
    });

    const payload = await response.json();
    if (!response.ok || !payload.status) {
      return NextResponse.json(
        { error: payload.message || "Paystack initialization failed" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      authorizationUrl: payload.data.authorization_url,
      reference: payload.data.reference,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
