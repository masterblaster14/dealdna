"use client";
import React from "react";

export const inr = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${n.toLocaleString("en-IN")}`;

export const usd = (n: number) => `$${n < 0.01 ? n.toFixed(5) : n.toFixed(4)}`;

export const STAGE_LABEL: Record<string, string> = {
  prospect: "Prospect",
  discovery: "Discovery",
  evaluation: "Evaluation",
  proposal: "Proposal",
  negotiation: "Negotiation",
  closed_won: "Won",
  closed_lost: "Lost",
};

export function Panel({
  title,
  eyebrow,
  right,
  children,
  className = "",
}: {
  title?: string;
  eyebrow?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-hair bg-panel/70 backdrop-blur-sm ${className}`}
    >
      {(title || eyebrow || right) && (
        <header className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-hair/70">
          <div>
            {eyebrow && <div className="eyebrow mb-0.5">{eyebrow}</div>}
            {title && <h2 className="font-display text-[15px] font-medium text-txt">{title}</h2>}
          </div>
          {right}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function TierTag({ tier, escalated, degraded }: { tier: string; escalated?: boolean; degraded?: boolean }) {
  const map: Record<string, string> = {
    cheap: "text-signal border-signal/40 bg-signal/10",
    premium: "text-amber border-amber/40 bg-amber/10",
    local: "text-alert border-alert/40 bg-alert/10",
  };
  const label = degraded ? "LOCAL · degraded" : escalated ? "PREMIUM · escalated" : "CHEAP · held";
  return (
    <span
      className={`num text-[10px] px-2 py-0.5 rounded-full border ${map[tier] ?? map.cheap}`}
    >
      {label}
    </span>
  );
}

export function Heat({ value }: { value: number }) {
  const color = value >= 70 ? "#34D399" : value >= 45 ? "#F59E0B" : "#8A94A6";
  return (
    <div className="h-1 w-full rounded-full bg-hair overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}

export function Kind({ kind }: { kind: string }) {
  const icon: Record<string, string> = {
    call: "◉",
    email: "✉",
    meeting: "▤",
    demo: "▶",
    note: "✎",
  };
  return (
    <span className="num text-[11px] text-sub" title={kind}>
      {icon[kind] ?? "•"} {kind}
    </span>
  );
}
