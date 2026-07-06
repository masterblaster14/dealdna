import type { Interaction, Memory } from "./types";
import { interactionsFor } from "./store";

// Hindsight = agent memory. https://hindsight.vectorize.io/
// Each account is its own memory bank ("deal-<id>"). We retain every interaction,
// recall the account context before drafting, and reflect for the next best move.
//
// LIVE when HINDSIGHT_BASE_URL is set. Otherwise a deterministic mock keeps the
// full UX working offline so you can build without a server. For the judged demo,
// run LIVE so retain/recall/reflect are real.

export const memoryMode = (): "live" | "mock" =>
  process.env.HINDSIGHT_BASE_URL ? "live" : "mock";

let clientPromise: Promise<any> | null = null;
async function client(): Promise<any> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const mod: any = await import(
        /* webpackIgnore: true */ "@vectorize-io/hindsight-client"
      );
      const Ctor = mod.HindsightClient ?? mod.default;
      return new Ctor({
        baseUrl: process.env.HINDSIGHT_BASE_URL,
        apiKey: process.env.HINDSIGHT_API_KEY,
      });
    })();
  }
  return clientPromise;
}

const MISSION =
  "I am a deal-intelligence memory for one B2B account. I track stakeholders and their roles, " +
  "objections raised, budget and pricing signals, competitors mentioned, technical go/no-go " +
  "requirements, and the buying stage. I prioritise the most recent signals and flag when the " +
  "deal's posture has changed.";

export async function ensureBank(bank: string): Promise<void> {
  if (memoryMode() === "mock") return;
  const c = await client();
  try {
    await c.createBank(bank, {
      name: bank,
      mission: MISSION,
      disposition: { skepticism: 4, literalism: 4, empathy: 2 },
    });
  } catch {
    // Bank already exists — fine.
  }
}

export async function retain(bank: string, it: Interaction): Promise<void> {
  if (memoryMode() === "mock") return; // mock reads straight from the store
  const c = await client();
  await c.retain(bank, `[${it.kind}] ${it.summary}\n${it.content}`, {
    timestamp: new Date(it.at),
    context: `sales interaction (${it.kind})`,
    metadata: { dealId: it.dealId, kind: it.kind },
    async: false,
  });
}

export async function retainMany(bank: string, its: Interaction[]): Promise<void> {
  if (memoryMode() === "mock") return;
  const c = await client();
  await c.retainBatch(
    bank,
    its.map((it) => ({
      content: `[${it.kind}] ${it.summary}\n${it.content}`,
      context: `sales interaction (${it.kind})`,
    })),
    { async: false },
  );
}

const RECALL_QUERY =
  "objections, budget and pricing signals, key stakeholders, competitors, technical go/no-go " +
  "requirements, and current buying stage for this account";

export async function recall(bank: string, dealId: string): Promise<Memory[]> {
  if (memoryMode() === "live") {
    const c = await client();
    const res = await c.recall(bank, RECALL_QUERY, {
      types: ["world", "experience", "observation"],
      maxTokens: 2048,
      budget: "mid",
    });
    return (res?.results ?? []).map((r: any) => ({ text: r.text, type: r.type ?? "world" }));
  }
  // Mock: surface the retained interactions as recalled "world" facts, newest first.
  return interactionsFor(dealId)
    .slice()
    .reverse()
    .map((it) => ({ text: `${it.summary} — ${it.content}`, type: "world" as const }));
}

const REFLECT_QUERY =
  "What is the single best next action to move this deal forward, and why? " +
  "Ground it in the specific objections and signals on record.";

export async function reflect(bank: string, dealId: string): Promise<string> {
  if (memoryMode() === "live") {
    const c = await client();
    const ans = await c.reflect(bank, REFLECT_QUERY, {
      budget: "mid",
      context: "preparing the next sales touch",
    });
    return ans?.text ?? "";
  }
  return mockReflect(dealId);
}

// ---- Mock reasoning: deterministic, grounded in the seeded history ----------
function mockReflect(dealId: string): string {
  const its = interactionsFor(dealId);
  if (its.length === 0)
    return "No history on record yet. Next action: run a discovery call to capture the economic buyer, the primary pain, and any hard technical requirements before pitching anything.";

  const blob = its.map((i) => i.content.toLowerCase()).join(" ");
  const points: string[] = [];
  if (blob.includes("residency"))
    points.push(
      "Data residency is a hard go/no-go — lead with the India-hosting + PII guarantee, since a competitor already lost here on this exact point.",
    );
  if (blob.includes("darwinbox") || blob.includes("sso"))
    points.push("DarwinBox SSO is now a go/no-go item — commit to it explicitly in the next touch.");
  if (blob.includes("disprz") || blob.includes("re-quote") || blob.includes("cheaper"))
    points.push(
      "A cheaper competitor re-quote is on the table — the CFO needs a de-risking narrative (residency + SSO + offline), not a price cut.",
    );
  if (blob.includes("attrition") || blob.includes("time-to-competence") || blob.includes("competence"))
    points.push(
      "The buyer only cares about one number (time-to-competence / attrition) — anchor the whole follow-up on moving that metric, not on features.",
    );
  if (blob.includes("per-outlet") || blob.includes("per outlet"))
    points.push("Price per-outlet, not per-user — per-user billing is an ops dealbreaker for them.");
  if (blob.includes("adoption"))
    points.push("Two prior LMS vendors died on adoption — pre-empt with a 30-day adoption-proof plan.");

  const head =
    "Best next action: send a tightly-scoped follow-up that (a) reconfirms the champion's stated go/no-go items and (b) hands them internal ammunition for their own stakeholders.";
  return [head, ...points.map((p, i) => `${i + 1}. ${p}`)].join("\n");
}
