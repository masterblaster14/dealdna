import { NextResponse } from "next/server";
import { getDeal, db, uid, interactionsFor } from "@/lib/store";
import { retain, memoryMode } from "@/lib/hindsight";
import type { Interaction } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Log a new interaction and retain it into the account's Hindsight memory bank.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const deal = getDeal(params.id);
  if (!deal) return NextResponse.json({ error: "deal not found" }, { status: 404 });
  const b = await req.json();
  const it: Interaction = {
    id: uid("int"),
    dealId: deal.id,
    kind: b.kind ?? "note",
    summary: b.summary ?? "New interaction",
    content: b.content ?? "",
    at: new Date().toISOString(),
  };
  db.interactions.push(it);
  if (memoryMode() === "live") await retain(deal.bank, it);
  return NextResponse.json({ ok: true, interaction: it, count: interactionsFor(deal.id).length });
}
