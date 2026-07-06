import type { AuditEntry, BudgetState, Deal, Interaction } from "./types";
import { SEED } from "./seed-data";

// A tiny in-process store. In LIVE mode the durable memory lives in Hindsight;
// this store only holds pipeline metadata + the cascadeflow audit trail for the
// dashboard. Kept on globalThis so it survives hot-reloads in dev.

interface DB {
  deals: Deal[];
  interactions: Interaction[];
  audit: AuditEntry[];
  budget: BudgetState;
  seeded: boolean;
}

const CAP = Number(process.env.DEALDNA_BUDGET_USD ?? "1.00");

function fresh(): DB {
  return {
    deals: [],
    interactions: [],
    audit: [],
    budget: { capUsd: CAP, spentUsd: 0, runs: 0, degraded: false },
    seeded: false,
  };
}

const g = globalThis as unknown as { __dealdna?: DB };
export const db: DB = g.__dealdna ?? (g.__dealdna = fresh());

let counter = 0;
export const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${(counter++).toString(36)}`;

export function resetDb() {
  Object.assign(db, fresh());
}

/** Load seed pipeline metadata + interactions. Returns the interactions so the
 *  caller can retain them into Hindsight. Idempotent. */
export function loadSeed(): Interaction[] {
  resetDb();
  const now = Date.now();
  const created: Interaction[] = [];
  for (const s of SEED) {
    const deal: Deal = {
      id: s.id,
      bank: s.bank,
      account: s.account,
      industry: s.industry,
      champion: s.champion,
      valueInr: s.valueInr,
      stage: s.stage,
      heat: s.heat,
      createdAt: new Date(now).toISOString(),
    };
    db.deals.push(deal);
    for (const it of s.interactions) {
      const rec: Interaction = {
        id: uid("int"),
        dealId: s.id,
        kind: it.kind,
        summary: it.summary,
        content: it.content,
        at: new Date(now - it.daysAgo * 86400_000).toISOString(),
      };
      db.interactions.push(rec);
      created.push(rec);
    }
  }
  db.interactions.sort((a, b) => +new Date(a.at) - +new Date(b.at));
  db.seeded = true;
  return created;
}

export const getDeal = (id: string) => db.deals.find((d) => d.id === id);
export const interactionsFor = (id: string) =>
  db.interactions.filter((i) => i.dealId === id).sort((a, b) => +new Date(a.at) - +new Date(b.at));
export const auditFor = (id: string) => db.audit.filter((a) => a.dealId === id);

export function recordAudit(a: AuditEntry) {
  db.audit.unshift(a);
  db.budget.spentUsd = +(db.budget.spentUsd + a.costUsd).toFixed(6);
  db.budget.runs += 1;
  if (db.budget.spentUsd >= db.budget.capUsd) db.budget.degraded = true;
}

/** Aggregate savings across the whole pipeline — the cascadeflow money shot. */
export function costSummary() {
  const a = db.audit;
  const spent = a.reduce((s, x) => s + x.costUsd, 0);
  const full = a.reduce((s, x) => s + x.fullCostUsd, 0);
  const cheap = a.filter((x) => x.tier !== "premium").length;
  return {
    runs: a.length,
    spentUsd: +spent.toFixed(4),
    fullUsd: +full.toFixed(4),
    savedUsd: +(full - spent).toFixed(4),
    savingsPct: full > 0 ? Math.round(((full - spent) / full) * 100) : 0,
    cheapShare: a.length ? Math.round((cheap / a.length) * 100) : 0,
    budget: db.budget,
  };
}
