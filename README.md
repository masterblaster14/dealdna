# DealDNA

**A sales deal-intelligence agent that remembers every account — and gets cheaper the more deals it runs.**

Most sales copilots have amnesia. Every draft starts from a blank prompt, so the rep re-explains the deal every time, and every draft burns a premium-model call whether it needed one or not. DealDNA fixes both halves:

- **Memory — [Hindsight](https://hindsight.vectorize.io/):** every call, email, demo and note is retained into a per-account memory bank. Before drafting, the agent `recall()`s the account's objections, budget signals, stakeholders and competitors, and `reflect()`s on the single best next move. Interaction #1 is generic; interaction #6 knows the deal cold.
- **Runtime — [cascadeflow](https://docs.cascadeflow.ai/):** the drafting call runs the cheap model first and only escalates to a premium model when the quality gate fails (e.g. a follow-up that has to reconcile a competitor re-quote *and* a CFO objection *and* a go/no-go item). A pipeline budget is enforced across every run — when it's exhausted the agent degrades to a local model instead of crashing. Every routing decision is logged.

The result: a follow-up that addresses the exact objections on record, produced for cents instead of dollars, with a full audit trail of what it spent and why.

---

## Quickstart (mock mode — zero keys, runs offline)

```bash
npm install
npm run dev        # http://localhost:3000
```

The app seeds a realistic pipeline on first load and works end-to-end with a deterministic mock so you can build and demo the UX without any accounts. **Mock mode is for development only** — for the judged demo, run live (below) so `retain / recall / reflect` and model routing are real.

## Live mode (real Hindsight + real routing)

```bash
cp .env.example .env.local
npm install @vectorize-io/hindsight-client @cascadeflow/core
```

Then set in `.env.local`:

- `HINDSIGHT_BASE_URL` + `HINDSIGHT_API_KEY` — spin up an instance at
  [ui.hindsight.vectorize.io](https://ui.hindsight.vectorize.io) (promo `MEMHACK625` = $50 credits),
  or self-host (`http://localhost:8888`).
- `GROQ_API_KEY` — free tier at [groq.com](https://groq.com). The cascade drafts on
  `openai/gpt-oss-120b` and escalates to `gpt-4o` (`OPENAI_API_KEY`) only when the quality gate requires it.
- `DEALDNA_BUDGET_USD` — the pipeline spend cap the runtime enforces.

Restart. The header badge flips from **MOCK** to **LIVE**. The seed interactions are retained into Hindsight; `recall`/`reflect` and cascade routing now hit the real services.

---

## The 60-second demo

1. **Cold account** — open *PolicyWala Insurance* (near-empty memory) → hit **Draft next best action**. The agent has nothing to work with, so it writes a generic discovery ask, on the **cheap** model.
2. **Hot account** — open *Bikaji Foods* (5 retained interactions) → **Draft next best action**. Now watch the delta: it recalls the India **data-residency** go/no-go, the **DarwinBox SSO** requirement, the **Disprz** re-quote and the **CFO** pressure, and drafts a follow-up that hands the champion internal ammunition. The quality gate sees conflicting signals and **escalates to premium** — logged, in the audit panel.
3. **The cost curve** — the header shows *saved vs all-premium* climbing and *% on cheap tier*. Keep running until the **pipeline budget** is hit: the agent **degrades to a local model** instead of failing. Nothing crashes; every decision is in the trail on the right.

That's the whole thesis on screen: **memory makes the draft good, runtime makes it cheap.**

---

## Architecture

```
                 ┌─────────────────────────── DealDNA (Next.js / Vercel) ──────────────────────────┐
                 │                                                                                  │
  Rep logs a     │   POST /api/deals/[id]/interaction                                               │
  call / email ──┼──▶  retain() ─────────────────────────────────▶  ┌───────────────────────────┐  │
                 │                                                   │  HINDSIGHT  memory bank    │  │
  "Draft next    │   POST /api/deals/[id]/next-action                │  per account (deal-<id>)   │  │
   best action" ─┼──▶  recall() + reflect() ◀──────────────────────  │  retain · recall · reflect │  │
                 │        │                                          └───────────────────────────┘  │
                 │        ▼  (account memory + strategic read)                                       │
                 │   cascade.draft(prompt) ─────────────────────────▶ ┌──────────────────────────┐  │
                 │        │  cheap model first, escalate on quality    │  CASCADEFLOW runtime     │  │
                 │        │  gate, enforce pipeline budget, log        │  route · budget · audit  │  │
                 │        ▼                                            └──────────────────────────┘  │
                 │   { draft, memoriesUsed, reasoning, routing+cost }                                │
                 └──────────────────────────────────────────────────────────────────────────────────┘
```

- `src/lib/hindsight.ts` — memory adapter (`retain / recall / reflect`, per-account banks with a sales `mission`).
- `src/lib/cascade.ts` — runtime adapter (cheap→premium cascade, budget enforcement + graceful local degrade, audit entries).
- `src/lib/store.ts` — pipeline metadata + the cascadeflow audit trail powering the cost dashboard.
- `src/app/api/*` — the agent loop as route handlers.
- `src/app/page.tsx` — the three-pane cockpit: pipeline · account memory + next action · runtime audit.

Both adapters are **real-first**: they call the live SDK when keys are present and fall back to a deterministic mock otherwise, so the build never depends on a running service. Groq function-calling errors are caught mid-run so a flaky provider can't kill a live demo.

---

## Where each technology does the work

| Judging lens | How DealDNA answers it |
| --- | --- |
| **Memory is central** | The draft is only good *because* of `recall`/`reflect` — the cold-vs-hot contrast is the demo. Hindsight's auto-consolidated **observations** capture when a deal's posture shifts (price-sensitive → budget-approved). |
| **Runtime is central** | Every draft is a logged routing decision: model, tier, cost, savings, rationale. Budget is enforced across the whole pipeline, with graceful degradation, not just one call. |
| **Real business problem** | Reps genuinely re-explain deals to their tools daily, and premium-model spend on trivial drafts is real waste. This is Gong/Clay-adjacent — a workflow companies pay for. |
| **Demo tells a story** | One button, two accounts, a visible before/after and a visible cost curve. |

## API

| Route | Does |
| --- | --- |
| `POST /api/seed` | Load the pipeline; retain seed interactions into Hindsight (live mode). |
| `GET /api/deals` | Pipeline + rolled-up cost summary. |
| `POST /api/deals/[id]/interaction` | Log an interaction and `retain()` it. |
| `POST /api/deals/[id]/next-action` | `recall` + `reflect` + cascade `draft`; returns the follow-up, memories used, and the routing decision. |
| `GET /api/audit` | Full runtime audit trail + savings. |

## Deploy

`vercel deploy`. Set the same env vars in the Vercel project. Route handlers run on the Node.js runtime (the Hindsight client speaks HTTP to your instance).

Memory by [Hindsight](https://github.com/vectorize-io/hindsight) · runtime by [cascadeflow](https://github.com/lemony-ai/cascadeflow).
