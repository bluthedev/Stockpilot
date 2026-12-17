import crypto from "crypto";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ error: "Paystack secret not configured" }, { status: 500 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");
  const expected = crypto.createHmac("sha512", secretKey).update(rawBody).digest("hex");

  if (!signature || signature !== expected) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    event: string;
    data?: {
      reference?: string;
      status?: string;
      amount?: number;
      metadata?: { business_id?: string; plan?: string };
    };
  };

  switch (event.event) {
    case "charge.success":
      return NextResponse.json({
        received: true,
        handled: true,
        event: event.event,
        businessId: event.data?.metadata?.business_id ?? null,
        plan: event.data?.metadata?.plan ?? null,
        reference: event.data?.reference ?? null,
      });
    case "subscription.create":
    case "subscription.disable":
      return NextResponse.json({
        received: true,
        handled: true,
        event: event.event,
      });
    default:
      return NextResponse.json({
        received: true,
        handled: false,
        event: event.event,
      });
  }
}
