"use client";

import { useEffect, useState } from "react";
import { formatInr, formatUsd, loadReminders, loadSavings, type RemindersInfo, type SavingsInfo } from "./infoData";

const SERIF = "font-['Cormorant_Garamond',Georgia,serif]";

function Section({ label, value, sub }: { label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 border-[rgba(255,220,170,0.12)] px-3 py-2.5 sm:px-[18px] sm:py-3 [&:not(:first-child)]:border-l max-sm:[&:nth-child(odd)]:border-l-0 max-sm:[&:nth-child(n+3)]:border-t">
      <span className="text-xs text-[#B3A58E]">{label}</span>
      <span className={`${SERIF} whitespace-nowrap text-[clamp(20px,2.2vw,28px)] font-semibold leading-[1.1] tabular-nums`}>{value}</span>
      <span className="truncate text-xs text-[#B3A58E]">{sub}</span>
    </div>
  );
}

// Four sections on laptops, 2x2 on phones. A section the user has no permission for is left out and the rest widen.
export function InfoBar() {
  const [now, setNow] = useState(() => new Date());
  const [reminders, setReminders] = useState<RemindersInfo | null | undefined>(undefined);
  const [savings, setSavings] = useState<SavingsInfo | null | undefined>(undefined);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10_000);
    loadReminders().then(setReminders);
    loadSavings().then(setSavings);
    return () => window.clearInterval(id);
  }, []);

  const year = now.getFullYear();
  const start = new Date(year, 0, 1), end = new Date(year, 11, 31, 23, 59, 59);
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
  const pctDone = Math.round(((now.getTime() - start.getTime()) / (end.getTime() - start.getTime())) * 100);

  const sections: React.ReactNode[] = [
    <Section key="time" label="Date and time" value={now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} sub={now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" })} />,
    <Section key="year" label={`Days left in ${year}`} value={`${daysLeft} days`} sub={`${pctDone}% of ${year} done`} />,
  ];
  if (reminders !== null) {
    sections.push(<Section key="rem" label="Reminders" value={reminders === undefined ? "…" : `${reminders.dueToday} today`}
      sub={reminders?.next ? `Next: ${reminders.next.title}, ${reminders.next.due.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : reminders === undefined ? "" : "Nothing coming up"} />);
  }
  if (savings !== null) {
    const parts = savings ? [savings.usd !== null ? formatUsd(savings.usd) : null, savings.inr !== null ? formatInr(savings.inr) : null].filter(Boolean) : [];
    sections.push(<Section key="sav" label="Savings" sub={parts.length ? "Net worth, kept separate by currency" : savings === undefined ? "" : "No accounts yet"}
      value={savings === undefined ? "…" : parts.length ? parts.map((p, i) => <span key={i}>{i > 0 && <em className="px-1 font-medium not-italic text-[#B3A58E]">|</em>}{p}</span>) : "—"} />);
  }

  return (
    <div role="region" aria-label="Today at a glance"
      className="pointer-events-auto grid overflow-hidden rounded-2xl border border-[rgba(255,220,170,0.16)] bg-[rgba(12,10,18,0.55)] backdrop-blur-[14px] max-sm:!grid-cols-2"
      style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
      {sections}
    </div>
  );
}
