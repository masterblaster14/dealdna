import { NextResponse } from "next/server";
import { getDeal, recordAudit, costSummary } from "@/lib/store";
import { recall, reflect, memoryMode } from "@/lib/hindsight";
import { draft } from "@/lib/cascade";
import type { NextAction } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The core loop: Hindsight recalls + reflects on the account, cascadeflow drafts
// the follow-up and decides which model tier to spend on.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const deal = getDeal(params.id);
  if (!deal) return NextResponse.json({ error: "deal not found" }, { status: 404 });

  const memoriesUsed = await recall(deal.bank, deal.id);
  const reasoning = await reflect(deal.bank, deal.id);
  const { draft: text, audit } = await draft({
    dealId: deal.id,
    account: deal.account,
    reasoning,
    memories: memoriesUsed,
  });
  recordAudit(audit);

  const payload: NextAction = {
    dealId: deal.id,
    reasoning,
    memoriesUsed,
    draft: text,
    audit,
    mode: memoryMode(),
  };
  return NextResponse.json({ ...payload, cost: costSummary() });
}
