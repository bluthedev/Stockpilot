import { NextResponse } from "next/server";
import { supportTicketSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = supportTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid support ticket" },
        { status: 400 }
      );
    }

    const ticketNo = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;
    return NextResponse.json({
      received: true,
      ticketNo,
      status: "open",
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
