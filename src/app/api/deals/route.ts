import { NextResponse } from "next/server";
import { db, costSummary, interactionsFor, uid } from "@/lib/store";
import { ensureBank, retain, memoryMode } from "@/lib/hindsight";
import type { Deal } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const deals = db.deals
    .map((d) => ({ ...d, interactions: interactionsFor(d.id).length }))
    .sort((a, b) => b.heat - a.heat);
  return NextResponse.json({ deals, cost: costSummary(), seeded: db.seeded });
}

export async function POST(req: Request) {
  const b = await req.json();
  const id = (b.id ?? b.account ?? uid("deal")).toString().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const deal: Deal = {
    id,
    bank: `deal-${id}`,
    account: b.account ?? "New account",
    industry: b.industry ?? "—",
    champion: b.champion ?? "—",
    valueInr: Number(b.valueInr ?? 0),
    stage: b.stage ?? "prospect",
    heat: Number(b.heat ?? 20),
    createdAt: new Date().toISOString(),
  };
  db.deals.push(deal);
  if (memoryMode() === "live") await ensureBank(deal.bank);
  return NextResponse.json({ ok: true, deal });
}
