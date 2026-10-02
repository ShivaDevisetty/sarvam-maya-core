"use client";

import { useEffect, useState } from "react";
import { formatInr, formatUsd, loadReminders, loadSavings, type RemindersInfo, type SavingsInfo } from "./infoData";
import { rateNote, total, useFx } from "@/lib/useFx";
import { CountUp } from "@/components/ui/CountUp";

const NET_IN_KEY = "dash.netWorthIn"; // which currency the combined net worth is shown in

const SERIF = "font-['Cormorant_Garamond',Georgia,serif]";

function Section({ label, value, sub }: { label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 border-line px-3 py-2.5 sm:px-[18px] sm:py-3 [&:not(:first-child)]:border-l max-sm:[&:nth-child(odd)]:border-l-0 max-sm:[&:nth-child(n+3)]:border-t">
      <span className="text-xs text-muted">{label}</span>
      <span className={`${SERIF} whitespace-nowrap text-[clamp(20px,2.2vw,28px)] font-semibold leading-[1.1] tabular-nums`}>{value}</span>
      <span className="truncate text-xs text-muted">{sub}</span>
    </div>
  );
}

// Four sections on laptops, 2x2 on phones. A section the user has no permission for is left out and the rest widen.
export function InfoBar() {
  const [now, setNow] = useState(() => new Date());
  const [reminders, setReminders] = useState<RemindersInfo | null | undefined>(undefined);
  const [savings, setSavings] = useState<SavingsInfo | null | undefined>(undefined);
  const [netIn, setNetIn] = useState<"INR" | "USD">("INR");
  const [vaultNotices, setVaultNotices] = useState<{ id: string; by: string; byMe: boolean; note: string | null }[]>([]);
  const [vaultExportDue, setVaultExportDue] = useState(false);
  const [storageAlerts, setStorageAlerts] = useState<{ kind: string; at: string; text: string }[]>([]);
  const fx = useFx();
  useEffect(() => { try { if (localStorage.getItem(NET_IN_KEY) === "USD") setNetIn("USD"); } catch { /* default INR */ } }, []);
  const flipNetIn = () => setNetIn((current) => { const next = current === "INR" ? "USD" : "INR"; try { localStorage.setItem(NET_IN_KEY, next); } catch { /* not saved */ } return next; });

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10_000);
    loadReminders().then(setReminders);
    loadSavings().then(setSavings);
    // Password Vault: forced check-ins in the last 24 hours (the other admin took over an account you had checked out).
    // Data & Storage: a failed scheduled backup stays here until a backup succeeds.
    fetch("/api/storage/alerts").then((r) => (r.ok ? r.json() : null)).then((d) => setStorageAlerts(d?.alerts ?? [])).catch(() => undefined);
    fetch("/api/vault/notices").then((r) => (r.ok ? r.json() : null)).then((d) => { setVaultNotices(d?.notices ?? []); setVaultExportDue(!!d?.exportDue); }).catch(() => undefined);
    return () => window.clearInterval(id);
  }, []);

  const year = now.getFullYear();
  const start = new Date(year, 0, 1), end = new Date(year, 11, 31, 23, 59, 59);
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
  const pctDone = Math.round(((now.getTime() - start.getTime()) / (end.getTime() - start.getTime())) * 100);

  const sections: React.ReactNode[] = [
    <Section key="time" label="Date and time" value={now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} sub={now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" })} />,
    <Section key="year" label={`Days left in ${year}`} value={<><CountUp value={daysLeft} /> days</>} sub={`${pctDone}% of ${year} done`} />,
  ];
  if (reminders !== null) {
    sections.push(<Section key="rem" label="Reminders" value={reminders === undefined ? "…" : `${reminders.dueToday} today`}
      sub={reminders?.next ? `Next: ${reminders.next.title}, ${reminders.next.due.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : reminders === undefined ? "" : "Nothing coming up"} />);
  }
  if (savings !== null) {
    const parts = savings ? [savings.usd !== null ? formatUsd(savings.usd) : null, savings.inr !== null ? formatInr(savings.inr) : null].filter(Boolean) : [];
    const held = savings ? [savings.usd !== null ? { amount: savings.usd, currency: "USD" } : null, savings.inr !== null ? { amount: savings.inr, currency: "INR" } : null].filter((p): p is { amount: number; currency: string } => !!p) : [];
    // Both currencies held and a rate known: one net worth (Frankfurter rate), tap to switch ₹/$.
    const combined = fx && held.length > 1 ? total(held, netIn, fx) : null;
    if (fx && combined !== null) {
      sections.push(<Section key="sav" label="Net worth" sub={`${parts.join(" + ")} · ${rateNote(fx)}`}
        value={<button type="button" onClick={flipNetIn} title={`Show in ${netIn === "INR" ? "US dollars" : "rupees"}`} className="hit pointer-events-auto"><CountUp value={combined} format={netIn === "INR" ? formatInr : formatUsd} /></button>} />);
    } else {
      sections.push(<Section key="sav" label="Savings" sub={parts.length ? "Net worth, kept separate by currency" : savings === undefined ? "" : "No accounts yet"}
        value={savings === undefined ? "…" : parts.length ? parts.map((p, i) => <span key={i}>{i > 0 && <em className="px-1 font-medium not-italic text-muted">|</em>}{p}</span>) : "—"} />);
    }
  }

  return (
    <div role="region" aria-label="Today at a glance" className="pointer-events-auto overflow-hidden rounded-2xl liquid-glass">
      <div className="grid max-sm:!grid-cols-2" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
        {sections}
      </div>
      {storageAlerts.map((a) => (
        <a key={a.kind + a.at} href="/settings?section=data" className="block border-t border-line px-3 py-2 text-xs font-medium text-danger sm:px-[18px]">
          {a.text} ({new Date(a.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}). Open Data &amp; Storage.
        </a>
      ))}
      {vaultExportDue && (
        <a href="/vault?export=1" className="block border-t border-line px-3 py-2 text-xs text-muted sm:px-[18px]">
          Password Vault: this month's locked export is due. Open the Vault to create it.
        </a>
      )}
      {vaultNotices.map((n) => (
        <a key={n.id} href="/vault" className="block border-t border-line px-3 py-2 text-xs text-danger sm:px-[18px]">
          Password Vault: {n.byMe ? "you" : n.by} forced a check-in{n.note ? ` of ${n.note}` : ""}.
        </a>
      ))}
    </div>
  );
}
