"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Panel, TierTag, Heat, Kind, inr, usd, STAGE_LABEL } from "@/components/ui";
import type { AuditEntry, Deal, Interaction, Memory } from "@/lib/types";

interface CostSummary {
  runs: number;
  spentUsd: number;
  fullUsd: number;
  savedUsd: number;
  savingsPct: number;
  cheapShare: number;
  budget: { capUsd: number; spentUsd: number; runs: number; degraded: boolean };
}
interface NextAction {
  reasoning: string;
  memoriesUsed: Memory[];
  draft: string;
  audit: AuditEntry;
  mode: "live" | "mock";
  cost: CostSummary;
}

export default function Home() {
  const [deals, setDeals] = useState<(Deal & { interactions: number })[]>([]);
  const [cost, setCost] = useState<CostSummary | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ deal: Deal; interactions: Interaction[]; audit: AuditEntry[] } | null>(null);
  const [action, setAction] = useState<NextAction | null>(null);
  const [thinking, setThinking] = useState(false);
  const [mode, setMode] = useState<"live" | "mock">("mock");
  const booted = useRef(false);

  const loadDeals = useCallback(async () => {
    const r = await fetch("/api/deals").then((x) => x.json());
    if (!r.seeded) {
      const s = await fetch("/api/seed", { method: "POST" }).then((x) => x.json());
      setMode(s.memoryMode);
      return loadDeals();
    }
    setDeals(r.deals);
    setCost(r.cost);
    if (!selId && r.deals[0]) setSelId(r.deals[0].id);
  }, [selId]);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    loadDeals();
  }, [loadDeals]);

  useEffect(() => {
    if (!selId) return;
    setAction(null);
    fetch(`/api/deals/${selId}`)
      .then((x) => x.json())
      .then(setDetail);
  }, [selId]);

  const runNextAction = async () => {
    if (!selId) return;
    setThinking(true);
    setAction(null);
    try {
      const r: NextAction = await fetch(`/api/deals/${selId}/next-action`, { method: "POST" }).then((x) =>
        x.json(),
      );
      setAction(r);
      setCost(r.cost);
      setMode(r.mode);
      fetch(`/api/deals/${selId}`).then((x) => x.json()).then(setDetail);
      loadDeals();
    } finally {
      setThinking(false);
    }
  };

  const sel = detail?.deal;

  return (
    <main className="min-h-screen">
      <TopBar mode={mode} cost={cost} />
      <div className="mx-auto max-w-[1440px] px-4 pb-10 grid gap-4 grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)_360px]">
        {/* Pipeline */}
        <Panel eyebrow="Pipeline" title="Accounts" className="h-fit">
          <ul className="space-y-1.5">
            {deals.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => setSelId(d.id)}
                  className={`w-full text-left rounded-lg border px-3 py-2.5 transition ${
                    selId === d.id
                      ? "border-violet/60 bg-violet/10"
                      : "border-hair hover:border-hair/80 hover:bg-panel2/60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[13px] text-txt">{d.account}</span>
                    <span className="num text-[10px] text-sub">{inr(d.valueInr)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-sub num">
                    <span>{STAGE_LABEL[d.stage]}</span>
                    <span>{d.interactions} memories</span>
                  </div>
                  <div className="mt-1.5">
                    <Heat value={d.heat} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        {/* Deal + memory + next action */}
        <div className="space-y-4">
          {sel && (
            <Panel
              eyebrow={sel.industry}
              title={sel.account}
              right={
                <button
                  onClick={runNextAction}
                  disabled={thinking}
                  className={`rounded-lg border border-violet/50 bg-violet/15 px-3 py-1.5 text-[12px] font-medium text-txt transition hover:bg-violet/25 disabled:opacity-50 ${
                    thinking ? "pulse" : ""
                  }`}
                >
                  {thinking ? "Recalling + drafting…" : "Draft next best action"}
                </button>
              }
            >
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-sub">
                <span>
                  Champion <span className="text-txt">{sel.champion}</span>
                </span>
                <span>
                  Stage <span className="text-txt">{STAGE_LABEL[sel.stage]}</span>
                </span>
                <span>
                  ACV <span className="text-txt num">{inr(sel.valueInr)}</span>
                </span>
                <span>
                  Bank <span className="text-violet num">{sel.bank}</span>
                </span>
              </div>
            </Panel>
          )}

          {action && <NextActionView action={action} />}

          <MemoryTimeline interactions={detail?.interactions ?? []} used={action?.memoriesUsed?.length ?? 0} />
        </div>

        {/* cascadeflow cost panel */}
        <CostPanel cost={cost} audit={detail?.audit ?? []} />
      </div>
      <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-[11px] text-sub num">
        Memory: <a className="text-violet" href="https://hindsight.vectorize.io/">Hindsight</a> ·
        Runtime: <a className="text-signal" href="https://docs.cascadeflow.ai/">cascadeflow</a>
      </footer>
    </main>
  );
}

function TopBar({ mode, cost }: { mode: string; cost: CostSummary | null }) {
  const spent = cost?.budget.spentUsd ?? 0;
  const cap = cost?.budget.capUsd ?? 1;
  const pct = Math.min(100, Math.round((spent / cap) * 100));
  return (
    <header className="mx-auto max-w-[1440px] px-4 py-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet" />
          <h1 className="font-display text-2xl font-semibold tracking-tight">DealDNA</h1>
          <span
            className={`num text-[10px] px-2 py-0.5 rounded-full border ${
              mode === "live"
                ? "text-signal border-signal/40 bg-signal/10"
                : "text-sub border-hair bg-panel"
            }`}
          >
            {mode === "live" ? "LIVE" : "MOCK"}
          </span>
        </div>
        <p className="mt-1 text-[12px] text-sub max-w-md">
          The deal agent that remembers every account — and gets cheaper the more deals it runs.
        </p>
      </div>
      <div className="flex items-end gap-6">
        <Metric label="Runs" value={String(cost?.runs ?? 0)} />
        <Metric label="Saved vs all-premium" value={`${cost?.savingsPct ?? 0}%`} accent="signal" />
        <Metric label="On cheap tier" value={`${cost?.cheapShare ?? 0}%`} accent="signal" />
        <div className="min-w-[160px]">
          <div className="flex justify-between eyebrow mb-1">
            <span>Pipeline budget</span>
            <span className="num">{usd(spent)}/{usd(cap)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-hair overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${pct}%`, background: pct >= 100 ? "#F87171" : "#8B5CF6" }}
            />
          </div>
          {cost?.budget.degraded && (
            <div className="num text-[10px] text-alert mt-1">cap hit → degraded to local</div>
          )}
        </div>
      </div>
    </header>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: string }) {
  const c = accent === "signal" ? "text-signal" : "text-txt";
  return (
    <div>
      <div className="eyebrow mb-0.5">{label}</div>
      <div className={`font-display text-xl ${c} num`}>{value}</div>
    </div>
  );
}

function NextActionView({ action }: { action: NextAction }) {
  const a = action.audit;
  return (
    <Panel
      eyebrow="cascadeflow + Hindsight"
      title="Next best action"
      right={<TierTag tier={a.tier} escalated={a.escalated} degraded={a.degraded} />}
      className="fadein"
    >
      <div className="grid gap-3 md:grid-cols-[1fr_240px]">
        <div>
          <div className="eyebrow mb-1">Recalled reasoning · Hindsight reflect()</div>
          <pre className="whitespace-pre-wrap font-body text-[12px] text-sub leading-relaxed">
            {action.reasoning}
          </pre>
          <div className="eyebrow mt-3 mb-1">Drafted follow-up</div>
          <div className="rounded-lg border border-hair bg-ink/60 p-3 whitespace-pre-wrap text-[13px] text-txt leading-relaxed">
            {action.draft}
          </div>
        </div>
        <div>
          <div className="eyebrow mb-1">Routing decision</div>
          <div className="rounded-lg border border-hair bg-ink/60 p-3 text-[11px] num text-sub space-y-1.5">
            <Row k="model" v={a.model} />
            <Row k="provider" v={a.provider} />
            <Row k="cost" v={usd(a.costUsd)} accent="signal" />
            <Row k="all-premium" v={usd(a.fullCostUsd)} />
            <Row k="saved" v={`${a.savingsPct}%`} accent="signal" />
            <div className="pt-1.5 border-t border-hair text-[10px] leading-relaxed text-sub">
              {a.decision}
            </div>
          </div>
          <div className="eyebrow mt-3 mb-1">Memories used · recall()</div>
          <div className="num text-[11px] text-violet">{action.memoriesUsed.length} facts pulled from bank</div>
        </div>
      </div>
    </Panel>
  );
}

function Row({ k, v, accent }: { k: string; v: string; accent?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-sub">{k}</span>
      <span className={accent === "signal" ? "text-signal" : "text-txt"}>{v}</span>
    </div>
  );
}

function MemoryTimeline({ interactions, used }: { interactions: Interaction[]; used: number }) {
  return (
    <Panel
      eyebrow="Hindsight memory bank"
      title="Account memory"
      right={<span className="num text-[10px] text-sub">{interactions.length} retained</span>}
    >
      {interactions.length === 0 ? (
        <p className="text-[12px] text-sub">
          No memory yet. This account is cold — the agent will draft a generic discovery ask until it
          learns something.
        </p>
      ) : (
        <ol className="relative border-l border-hair ml-2 space-y-4">
          {interactions.map((it, i) => (
            <li key={it.id} className="pl-4 relative">
              <span
                className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border ${
                  used > 0 ? "border-violet bg-violet/40" : "border-hair bg-panel"
                }`}
              />
              <div className="flex items-center justify-between">
                <Kind kind={it.kind} />
                <span className="num text-[10px] text-sub">
                  {new Date(it.at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                </span>
              </div>
              <div className="font-display text-[13px] text-txt mt-0.5">{it.summary}</div>
              <p className="text-[12px] text-sub leading-relaxed mt-0.5">{it.content}</p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function CostPanel({ cost, audit }: { cost: CostSummary | null; audit: AuditEntry[] }) {
  return (
    <Panel eyebrow="cascadeflow" title="Runtime audit trail" className="h-fit">
      <div className="grid grid-cols-2 gap-3 mb-3">
        <Big label="Spent" value={cost ? usd(cost.spentUsd) : "—"} />
        <Big label="Would've cost" value={cost ? usd(cost.fullUsd) : "—"} dim />
        <Big label="Saved" value={cost ? usd(cost.savedUsd) : "—"} accent />
        <Big label="Runs" value={String(cost?.runs ?? 0)} />
      </div>
      <div className="eyebrow mb-1.5">Every decision, logged</div>
      {audit.length === 0 ? (
        <p className="text-[12px] text-sub">
          No runs on this account yet. Hit “Draft next best action” to see routing happen live.
        </p>
      ) : (
        <ul className="space-y-1.5 max-h-[420px] overflow-auto pr-1">
          {audit.map((a) => (
            <li key={a.id} className="rounded-lg border border-hair bg-ink/50 px-2.5 py-2 fadein">
              <div className="flex items-center justify-between">
                <span className="num text-[10px] text-sub">
                  {new Date(a.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </span>
                <TierTag tier={a.tier} escalated={a.escalated} degraded={a.degraded} />
              </div>
              <div className="num text-[11px] text-txt mt-1">{a.model}</div>
              <div className="flex justify-between num text-[10px] mt-0.5">
                <span className="text-sub">{usd(a.costUsd)}</span>
                <span className="text-signal">−{a.savingsPct}%</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Big({ label, value, accent, dim }: { label: string; value: string; accent?: boolean; dim?: boolean }) {
  return (
    <div className="rounded-lg border border-hair bg-ink/50 px-3 py-2">
      <div className="eyebrow mb-0.5">{label}</div>
      <div className={`font-display text-lg num ${accent ? "text-signal" : dim ? "text-sub" : "text-txt"}`}>
        {value}
      </div>
    </div>
  );
}
