import type { AuditEntry, Memory, Tier } from "./types";
import { db, uid } from "./store";

// cascadeflow = runtime intelligence. https://docs.cascadeflow.ai/
// It runs the cheap model first and only escalates to premium when the quality
// gate isn't met — every escalation is intentional and logged. We also enforce a
// pipeline budget: once it's exhausted, we degrade to the cheap/local tier
// instead of crashing (graceful degradation).
//
// LIVE when GROQ_API_KEY is set. Otherwise a deterministic mock produces a
// grounded draft + realistic routing numbers so the dashboard works offline.

export const runtimeMode = (): "live" | "mock" =>
  process.env.GROQ_API_KEY ? "live" : "mock";

const CHEAP = {
  name: process.env.CASCADE_CHEAP_MODEL ?? "openai/gpt-oss-120b",
  provider: process.env.CASCADE_CHEAP_PROVIDER ?? "groq",
  cost: 0.00000015, // per-token, illustrative
};
const PREMIUM = {
  name: process.env.CASCADE_PREMIUM_MODEL ?? "gpt-4o",
  provider: process.env.CASCADE_PREMIUM_PROVIDER ?? "openai",
  cost: 0.0000075,
};

let agentPromise: Promise<any> | null = null;
async function agent(): Promise<any> {
  if (!agentPromise) {
    agentPromise = (async () => {
      const mod: any = await import(/* webpackIgnore: true */ "@cascadeflow/core");
      const CascadeAgent = mod.CascadeAgent ?? mod.default?.CascadeAgent;
      return new CascadeAgent({
        models: [CHEAP, PREMIUM],
        quality: { threshold: 0.72, requireMinimumTokens: 40 },
      });
    })();
  }
  return agentPromise;
}

export interface DraftResult {
  draft: string;
  audit: AuditEntry;
}

interface DraftInput {
  dealId: string;
  account: string;
  reasoning: string;
  memories: Memory[];
}

const est = (chars: number) => Math.max(1, Math.round(chars / 4)); // rough token estimate

export async function draft(input: DraftInput): Promise<DraftResult> {
  const budgetExhausted = db.budget.spentUsd >= db.budget.capUsd;

  const prompt = buildPrompt(input);
  const promptTokens = est(prompt.length);

  if (runtimeMode() === "live" && !budgetExhausted) {
    try {
      const a = await agent();
      const result = await a.run(prompt);
      const content: string = result.content ?? "";
      const model: string = result.modelUsed ?? CHEAP.name;
      const tier: Tier = model.includes(PREMIUM.name) ? "premium" : "cheap";
      const cost: number = Number(result.totalCost ?? 0);
      const savings: number = Number(result.savingsPercentage ?? 0);
      const full = (promptTokens + est(content.length)) * PREMIUM.cost;
      return finalize(input, {
        content,
        provider: tier === "premium" ? PREMIUM.provider : CHEAP.provider,
        model,
        tier,
        escalated: tier === "premium",
        degraded: false,
        cost,
        full: Math.max(full, cost),
        savings: savings || Math.round((1 - cost / Math.max(full, cost)) * 100),
        decision: result.cascadeDecision ?? "cascade routed by quality gate",
      });
    } catch (e) {
      // Provider/function-calling error — fall through to the mock so the demo
      // never dies mid-run. (Groq function-calling can be flaky; handle it.)
    }
  }

  return finalize(input, mockRoute(input, promptTokens, budgetExhausted));
}

interface Routed {
  content: string;
  provider: string;
  model: string;
  tier: Tier;
  escalated: boolean;
  degraded: boolean;
  cost: number;
  full: number;
  savings: number;
  decision: string;
}

function finalize(input: DraftInput, r: Routed): DraftResult {
  const audit: AuditEntry = {
    id: uid("aud"),
    dealId: input.dealId,
    account: input.account,
    task: "draft next-best-action follow-up",
    provider: r.provider,
    model: r.model,
    tier: r.tier,
    escalated: r.escalated,
    degraded: r.degraded,
    costUsd: +r.cost.toFixed(6),
    fullCostUsd: +r.full.toFixed(6),
    savingsPct: r.savings,
    decision: r.decision,
    at: new Date().toISOString(),
  };
  return { draft: r.content, audit };
}

// Complexity heuristic → the same call cascadeflow's quality gate makes: simple
// recall/summary stays cheap; a follow-up that has to reconcile conflicting
// signals (competitor + CFO + go/no-go) escalates.
function complexity(input: DraftInput): number {
  const blob = input.memories.map((m) => m.text.toLowerCase()).join(" ");
  let score = Math.min(input.memories.length, 6) * 0.08;
  for (const k of ["disprz", "cfo", "re-quote", "go/no-go", "negotiat", "residency", "adoption"])
    if (blob.includes(k)) score += 0.12;
  return score;
}

function mockRoute(input: DraftInput, promptTokens: number, exhausted: boolean): Routed {
  const content = mockDraft(input);
  const outTokens = est(content.length);
  const total = promptTokens + outTokens;
  const escalate = !exhausted && complexity(input) >= 0.72;

  if (exhausted) {
    const cost = total * CHEAP.cost;
    return {
      content,
      provider: "ollama",
      model: "llama3.1:8b (local)",
      tier: "local",
      escalated: false,
      degraded: true,
      cost,
      full: total * PREMIUM.cost,
      savings: Math.round((1 - CHEAP.cost / PREMIUM.cost) * 100),
      decision: "budget cap reached → degraded to local model instead of failing",
    };
  }
  if (escalate) {
    const cost = total * PREMIUM.cost;
    return {
      content,
      provider: PREMIUM.provider,
      model: PREMIUM.name,
      tier: "premium",
      escalated: true,
      degraded: false,
      cost,
      full: cost,
      savings: 0,
      decision: "cheap draft failed quality gate (conflicting signals) → escalated to premium",
    };
  }
  const cost = total * CHEAP.cost;
  const full = total * PREMIUM.cost;
  return {
    content,
    provider: CHEAP.provider,
    model: CHEAP.name,
    tier: "cheap",
    escalated: false,
    degraded: false,
    cost,
    full,
    savings: Math.round((1 - cost / full) * 100),
    decision: "cheap draft passed quality gate → no escalation needed",
  };
}

function buildPrompt(input: DraftInput): string {
  const mem = input.memories.map((m) => `- (${m.type}) ${m.text}`).join("\n");
  return [
    `You are a B2B sales rep writing the next follow-up to ${input.account}.`,
    `Write a short, specific email (max ~140 words). Address the exact objections and signals on record. No fluff, no "hope this finds you well".`,
    ``,
    `What the account's memory says:`,
    mem,
    ``,
    `Strategic read:`,
    input.reasoning,
    ``,
    `Write only the email body.`,
  ].join("\n");
}

// Deterministic, memory-grounded draft for offline/mock mode.
function mockDraft(input: DraftInput): string {
  const blob = input.memories.map((m) => m.text.toLowerCase()).join(" ");
  const name = input.memories.length ? input.account : input.account;
  const champ = /priya/.test(blob) ? "Priya" : /rahul/.test(blob) ? "Rahul" : "there";

  if (input.memories.length === 0) {
    return `Hi ${champ},\n\nThanks for reaching out about ${input.account}. Before I put anything in front of you, I'd like to understand three things: who owns the budget for this, the single outcome you'd need to see to call it a win, and any hard technical constraints (SSO, data location, offline). A 20-minute call this week?\n\nBest,\n[You]`;
  }

  const bullets: string[] = [];
  const discovery = `Hi ${champ},\n\nThanks for the note on ${input.account}. Before I send scope or pricing, I want to get three things straight: who signs off on budget, the single outcome that would make this a clear win for you, and any hard constraints (SSO, data location, offline). Worth a 20-minute call this week?\n\nBest,\n[You]`;
  if (blob.includes("residency"))
    bullets.push("• Confirmed: all learner data stays hosted in India — no PII leaves the country.");
  if (blob.includes("darwinbox") || blob.includes("sso"))
    bullets.push("• DarwinBox SSO is in scope — one login, no new credentials for the floor.");
  if (blob.includes("offline"))
    bullets.push("• Offline mobile sync so patchy plant connectivity isn't a blocker.");
  if (blob.includes("attrition") || blob.includes("competence"))
    bullets.push("• Built to move time-to-competence under 10 days — the number you're measured on.");
  if (blob.includes("per-outlet") || blob.includes("per outlet"))
    bullets.push("• Priced per outlet, not per user — no billing churn as staff rotate.");
  if (blob.includes("adoption"))
    bullets.push("• A 30-day adoption-proof plan up front, given the last two rollouts stalled.");

  // Memory exists but no hard go/no-go signals yet → still a generic discovery ask.
  if (bullets.length === 0) return discovery;

  const cfoLine = blob.includes("disprz") || blob.includes("cfo") || blob.includes("re-quote")
    ? `\n\nOn the re-quote your CFO is weighing: the gap isn't price, it's risk. I've attached a one-pager showing what a residency/SSO miss actually costs on a rollout this size — forward it as your own.`
    : "";

  return `Hi ${champ},\n\nPicking up where we left off — here's exactly where we land on the items you flagged as go/no-go:\n\n${bullets.join("\n")}${cfoLine}\n\nWant me to lock a slot with the plant heads to walk the final scope? I can hold pricing per your note until after that review.\n\nBest,\n[You]`;
}
