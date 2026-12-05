"use client";

import { formatMoney } from "@/lib/expensesClient";
import { Chip } from "@/components/expenses/Chip";

// Budget's shared cards (ADR 0019): a progress card (a goal or a loan: icon, figures and a tinted bar) and a summary
// tile. Home, Goals and Loans use them.
// onOpen: the whole card is a button (Home). Without it, a card that can carry its own buttons: actions beside the icon,
// footer under the bar (Goals).
export function ProgressCard({ title, icon, color, note, done, total, currency, label, doneClass = "", onOpen, actions, footer }: {
  title: string; icon: string; color: string; note: string; done: number; total: number; currency: string; label?: string; doneClass?: string;
  onOpen?: () => void; actions?: React.ReactNode; footer?: React.ReactNode;
}) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (done / total) * 100)) : 0;
  return (
    <Box onOpen={onOpen} className="flex flex-col gap-2.5 rounded-card bg-surface p-5 text-start shadow-card" style={{ "--cat": color } as React.CSSProperties}>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0"><strong className="block truncate text-lg font-extrabold" title={title}>{title}</strong><span className="text-xs text-muted">{note}</span></span>
        <span className="flex shrink-0 items-center gap-1">{actions}<Chip icon={icon} color={color} size={44} round /></span>
      </span>
      <span className="text-sm tabular-nums">
        <strong className={`text-lg ${doneClass}`}>{formatMoney(done, currency)}</strong> <span className="text-muted">/ {formatMoney(total, currency)}{label ? ` ${label}` : ""}</span>
      </span>
      <span className="relative h-5 overflow-hidden rounded-full bg-surface-strong" role="progressbar" aria-label={`${title}: ${Math.round(pct)}%`} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <span className="cat-fill absolute inset-y-0 start-0 rounded-full" style={{ width: `${pct}%` }} />
        <span className="absolute inset-0 text-center text-xs font-extrabold leading-5 tabular-nums">{Math.round(pct)}%</span>
      </span>
      {footer}
    </Box>
  );
}

// A button when it opens something, else an article that can hold its own buttons.
function Box({ onOpen, className, style, children }: { onOpen?: () => void; className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return onOpen
    ? <button type="button" onClick={onOpen} className={className} style={style}>{children}</button>
    : <article className={className} style={style}>{children}</article>;
}

export function Tile({ title, value, note, tone = "", tint = "bg-surface", onOpen }: { title: string; value: string; note: string; tone?: string; tint?: string; onOpen?: () => void }) {
  return (
    <Box onOpen={onOpen} className={`flex flex-col items-center rounded-card p-3.5 text-center shadow-card ${tint}`}>
      <span className="text-sm font-bold">{title}</span>
      <span className={`my-1 text-xl font-extrabold tabular-nums ${tone}`}>{value}</span>
      {/* On a tinted tile the note keeps the text colour: no grey on colour. */}
      <span className={`text-xs ${tint === "bg-surface" ? "text-muted" : "text-fg"}`}>{note}</span>
    </Box>
  );
}
