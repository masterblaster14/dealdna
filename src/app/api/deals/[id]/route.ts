import { NextResponse } from "next/server";
import { getDeal, interactionsFor, auditFor } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const deal = getDeal(params.id);
  if (!deal) return NextResponse.json({ error: "deal not found" }, { status: 404 });
  return NextResponse.json({
    deal,
    interactions: interactionsFor(params.id),
    audit: auditFor(params.id),
  });
}
