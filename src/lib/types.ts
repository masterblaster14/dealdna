// Shared domain types for DealDNA.

export type InteractionKind = "call" | "email" | "meeting" | "note" | "demo";

export interface Interaction {
  id: string;
  dealId: string;
  kind: InteractionKind;
  /** Who spoke / the channel, e.g. "Discovery call with Priya (L&D Head)". */
  summary: string;
  /** The raw content that gets retained into the account's memory bank. */
  content: string;
  at: string; // ISO timestamp
}

export type Stage =
  | "prospect"
  | "discovery"
  | "evaluation"
  | "proposal"
  | "negotiation"
  | "closed_won"
  | "closed_lost";

export interface Deal {
  id: string;
  /** Memory bank id in Hindsight, e.g. "deal-bikaji". */
  bank: string;
  account: string;
  industry: string;
  champion: string;
  valueInr: number; // annual contract value in INR
  stage: Stage;
  /** 0-100 momentum heat, purely for the pipeline visual. */
  heat: number;
  createdAt: string;
}

/** A recalled memory returned by Hindsight (or the mock). */
export interface Memory {
  text: string;
  type: "world" | "experience" | "observation" | "mental_model" | string;
}

export type Tier = "cheap" | "premium" | "local";

/** One runtime decision logged by cascadeflow (or the mock). */
export interface AuditEntry {
  id: string;
  dealId: string;
  account: string;
  task: string;
  provider: string;
  model: string;
  tier: Tier;
  escalated: boolean;
  degraded: boolean; // forced down a tier because the budget was exhausted
  costUsd: number;
  fullCostUsd: number; // what an all-premium run would have cost
  savingsPct: number;
  decision: string; // human-readable routing rationale
  at: string;
}

export interface NextAction {
  dealId: string;
  reasoning: string; // Hindsight reflect() output
  memoriesUsed: Memory[]; // Hindsight recall() output
  draft: string; // the follow-up cascadeflow generated
  audit: AuditEntry; // the routing decision for this generation
  mode: "live" | "mock";
}

export interface BudgetState {
  capUsd: number;
  spentUsd: number;
  runs: number;
  degraded: boolean;
}
