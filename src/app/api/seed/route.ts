import { NextResponse } from "next/server";
import { loadSeed, db, costSummary } from "@/lib/store";
import { ensureBank, retainMany, memoryMode } from "@/lib/hindsight";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Seed the pipeline and, in LIVE mode, retain every interaction into Hindsight
// so recall/reflect have real memory to work with.
export async function POST() {
  const created = loadSeed();
  if (memoryMode() === "live") {
    for (const deal of db.deals) {
      await ensureBank(deal.bank);
      const its = created.filter((i) => i.dealId === deal.id);
      if (its.length) await retainMany(deal.bank, its);
    }
  }
  return NextResponse.json({
    ok: true,
    memoryMode: memoryMode(),
    deals: db.deals.length,
    interactions: created.length,
    cost: costSummary(),
  });
}
