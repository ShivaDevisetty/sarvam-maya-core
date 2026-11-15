"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { ChevronRight } from "@/components/icons/lucide";
import { AppIcon } from "@/components/icons/AppIcon";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { useDisplay } from "@/components/DisplayProvider";
import { loadSavings, type SavingsInfo } from "@/components/mood/infoData";
import { formatMoney } from "@/lib/bankingSections";
import { daysSince, nextOccurrence } from "@/lib/contactSections";
import { weekStart } from "@/lib/display";
import { dateLocale, hour12 } from "@/lib/displayState";
import { total, useFx } from "@/lib/useFx";
import type { WidgetId } from "@/lib/homeLayout";

// Home's widgets (ADR 0018, lib/homeLayout.ts). Each reads its module's own route, which checks the role and scopes to
// the data owner; several widgets asking for the same address share one request (HomeData). A part that fails or isn't
// allowed shows a dash or a short note, never a made-up zero. Dates and times are worked out after mount, in this browser.

// ---- Shared data ----
type Res<T> = { ok: true; data: T } | { ok: false };
export const HomeData = createContext<Map<string, Promise<Res<unknown>>>>(new Map());
export const HomeRole = createContext("ADMIN"); // the account's role, from the server page
function useJson<T>(url: string | null): { data: T | null; loading: boolean; failed: boolean } {
  const cache = useContext(HomeData);
  const [state, setState] = useState<{ data: T | null; loading: boolean; failed: boolean }>({ data: null, loading: Boolean(url), failed: false });
  useEffect(() => {
    if (!url) return;
    let live = true;
    if (!cache.has(url)) cache.set(url, fetch(url, { cache: "no-store" }).then(async (r) => (r.ok ? { ok: true as const, data: await r.json() } : { ok: false as const })).catch(() => ({ ok: false as const })));
    void cache.get(url)!.then((res) => {
      if (!res.ok) cache.delete(url); // not remembered: asked again next time
      if (live) setState(res.ok ? { data: res.data as T, loading: false, failed: false } : { data: null, loading: false, failed: true });
    });
    return () => { live = false; };
  }, [url, cache]);
  return state;
}
const useAfterMount = () => { const [now, setNow] = useState<Date | null>(null); useEffect(() => setNow(new Date()), []); return now; };

type Summary = { currencies?: Record<string, { totals: { expense: number; income: number }; trend: { month: string; expense: number }[]; budgets?: { categoryId: string; name: string; limit: number; spent: number; status: string }[] }> };
type Tx = { id: string; type: string; description: string; merchant: string | null; currency: string; amount: string; date: string; category?: { name: string } | null; account?: { name: string } | null };
type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; active: string; notes: string };
type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; paid: string };
type Contact = { id: string; name: string; phone: string | null; email: string | null; birthday: string | null; anniversary: string | null; lastContacted: string | null; pinned?: boolean };
type Task = { id: string; title: string; dueDate: string | null; completed: boolean };

const DAY = 86_400_000;
const DASH = "—";
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const localDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00`); // a stored date, as a day in this browser's time zone
const initials = (name: string) => name.trim().split(/\s+/).map((w) => [...w][0] ?? "").slice(0, 2).join("").toUpperCase() || "?";
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const useCurrency = () => (useDisplay().currency === "USD" ? "USD" : "INR");
const useSummary = () => useJson<Summary>(`/api/expenses/summary?currency=${useCurrency()}`);

// The card every widget sits in.
function Card({ id, title, action, children, className = "" }: { id: string; title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={`w-${id}`} className={`flex h-full min-w-0 flex-col gap-3 rounded-card bg-surface p-5 shadow-card ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`w-${id}`} className="min-w-0 truncate text-base font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
const Note = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted">{children}</p>;
const SmallLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="flex h-8 shrink-0 items-center rounded-lg border border-line px-3 text-xs font-semibold">{children}</Link>
);

// ---- Net worth, as a stack of the account cards it comes from ----
function NetWorth() {
  const currency = useCurrency();
  const fx = useFx();
  const [savings, setSavings] = useState<SavingsInfo | null | undefined>(undefined);
  useEffect(() => { void loadSavings().then(setSavings); }, []);
  const banks = useJson<{ id: string; institution: string | null; accountName: string }[]>("/api/banking/accounts");
  const cards = useJson<{ id: string; issuer: string | null; cardName: string }[]>("/api/banking/cards");
  const held = savings ? ([["USD", savings.usd], ["INR", savings.inr]] as const).filter(([, v]) => v !== null).map(([c, v]) => ({ currency: c, amount: v as number })) : [];
  const worth = savings === undefined ? "…" : !held.length ? DASH : held.length === 1 ? formatMoney(held[0].amount, held[0].currency) : fx ? formatMoney(total(held, currency, fx) ?? 0, currency) : held.map((h) => formatMoney(h.amount, h.currency)).join(" + ");
  const names = [...(banks.data ?? []).map((b) => b.institution || b.accountName), ...(cards.data ?? []).map((c) => c.issuer || c.cardName)];
  const brands = Array.from(new Set(names)).slice(0, 3);
  const count = (banks.data?.length ?? 0) + (cards.data?.length ?? 0);
  return (
    <Card id="networth" title="Net worth" action={<SmallLink href="/banking">Accounts</SmallLink>}>
      <Link href="/banking" aria-label="Open Net Worth" className="relative block h-[118px]">
        <span aria-hidden="true" className="absolute inset-x-6 top-0 h-24 rounded-2xl bg-container" />
        <span aria-hidden="true" className="absolute inset-x-3 top-2.5 h-24 rounded-2xl bg-accent/50" />
        <span className="absolute inset-x-0 top-5 flex h-24 flex-col justify-between rounded-2xl bg-accent px-4 py-3.5 text-on-accent">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-bold">{brands[0] ?? "Your accounts"}</span>
            <span className="flex shrink-0">{brands.map((b, i) => <span key={b} className={i ? "-ml-2" : ""}><MerchantAvatar name={b} size={26} /></span>)}</span>
          </span>
          <span className="text-xs">{banks.loading || cards.loading ? "…" : count ? `${count} account${count === 1 ? "" : "s"}, cards included` : "Add accounts in Net Worth"}</span>
        </span>
      </Link>
      <div>
        <p className="text-[28px] font-extrabold leading-tight tabular-nums [overflow-wrap:anywhere]">{worth}</p>
        <p className="text-sm text-muted">{held.length > 1 && !fx ? "Kept separate by currency" : "Across your accounts"}</p>
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Link href="/budget?action=new" className="grid h-10 place-items-center whitespace-nowrap rounded-full bg-accent px-2 text-[13px] font-bold text-on-accent">Add transaction</Link>
        <Link href="/budget?action=new" className="grid h-10 place-items-center whitespace-nowrap rounded-full bg-container px-2 text-[13px] font-bold text-on-container">Import statement</Link>
      </div>
    </Card>
  );
}

// The whole month's transactions (the route sends at most 200 at a time), up to 2,000.
function useMonthTransactions(month: string | null) {
  const [state, setState] = useState<{ data: Tx[] | null; loading: boolean; failed: boolean }>({ data: null, loading: true, failed: false });
  useEffect(() => {
    if (!month) return;
    let live = true;
    (async () => {
      const all: Tx[] = [];
      for (let page = 0; page < 10; page++) {
        const cursor = all.length ? `&cursor=${encodeURIComponent(all[all.length - 1].id)}` : "";
        const res = await fetch(`/api/expenses/transactions?month=${month}&take=200${cursor}`, { cache: "no-store" }).catch(() => null);
        if (!res?.ok) { if (live) setState({ data: all.length ? all : null, loading: false, failed: true }); return; }
        const rows = (await res.json()) as Tx[];
        all.push(...rows);
        if (rows.length < 200) break;
      }
      if (live) setState({ data: all, loading: false, failed: false });
    })();
    return () => { live = false; };
  }, [month]);
  return state;
}

// ---- This month as day bubbles: filled = transactions that day, ringed = bills due that day (paid of due) ----
function TransactionDays() {
  const now = useAfterMount();
  const { firstDay, dateFormat } = useDisplay();
  const month = now ? ymd(now).slice(0, 7) : null;
  const txs = useMonthTransactions(month);
  const bills = useJson<Bill[]>(useContext(HomeRole) === "MEMBER" ? null : "/api/budget/scheduled"); // bills are the admin's
  if (!now || !month) return <Card id="txdays" title="Transaction days"><Note>…</Note></Card>;
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const length = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const start = weekStart(firstDay, dateFormat);
  const lead = (first.getDay() - start + 7) % 7;
  const perDay = new Map<number, number>();
  for (const t of txs.data ?? []) if (t.date.slice(0, 7) === month) perDay.set(Number(t.date.slice(8, 10)), (perDay.get(Number(t.date.slice(8, 10))) ?? 0) + 1);
  const due = new Map<number, { paid: number; all: number }>();
  for (const b of bills.data ?? []) if (b.dueDate?.slice(0, 7) === month) { const d = Number(b.dueDate.slice(8, 10)); const c = due.get(d) ?? { paid: 0, all: 0 }; due.set(d, { paid: c.paid + (b.paid === "true" ? 1 : 0), all: c.all + 1 }); }
  const today = now.getDate();
  const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + start + i).toLocaleDateString(dateLocale(), { weekday: "narrow" }));
  const monthName = now.toLocaleDateString(dateLocale(), { month: "long" });
  const href = `/budget?tab=transactions&month=${month}`;
  return (
    <Card id="txdays" title={`${length} days · ${monthName}`} action={<span className="rounded-full bg-container px-2.5 py-1 text-xs font-bold text-on-container">{txs.loading ? "…" : `${perDay.size} active`}</span>}>
      <div className="grid grid-cols-7 justify-items-center gap-1.5 text-[11px] font-bold text-muted" aria-hidden="true">{names.map((n, i) => <span key={i}>{n}</span>)}</div>
      <ol className="grid grid-cols-7 justify-items-center gap-1.5" aria-label={`${monthName}: days with transactions`}>
        {Array.from({ length: lead }, (_, i) => <li key={`b${i}`} aria-hidden="true" className="h-8 w-8" />)}
        {Array.from({ length }, (_, i) => i + 1).map((d) => {
          const n = perDay.get(d), b = due.get(d);
          const label = `${d} ${monthName}: ${n ? `${n} transaction${n === 1 ? "" : "s"}` : "no transactions"}${b ? `, ${b.paid} of ${b.all} bill${b.all === 1 ? "" : "s"} paid` : ""}`;
          return (
            <li key={d}>
              <Link href={href} title={label} aria-label={label}
                className={`grid h-8 w-8 place-items-center rounded-full text-[11px] font-bold tabular-nums ${n ? "bg-accent text-on-accent" : b ? "border-2 border-accent text-accent" : d > today ? "bg-surface-muted font-medium text-muted" : "bg-surface-muted text-muted"} ${d === today ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : ""}`}>
                {n ? n : b ? `${b.paid}/${b.all}` : d}
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-auto text-xs text-muted">Filled: transactions that day · ringed: bills paid of due{txs.failed ? " · transactions couldn't load" : ""}</p>
    </Card>
  );
}

// ---- This month's spending and income ----
function SpentIncome() {
  const currency = useCurrency();
  const { data, loading, failed } = useSummary();
  const mine = data?.currencies?.[currency];
  const money = (v: number | undefined) => (loading ? "…" : failed || v === undefined ? DASH : formatMoney(v, currency));
  return (
    <Card id="spent" title="This month" action={<SmallLink href="/budget">Budget</SmallLink>}>
      <div className="grid flex-1 grid-cols-2 gap-3">
        <div className="flex flex-col justify-center rounded-2xl bg-surface-muted p-3"><span className="text-xs font-semibold text-muted">Spent</span><span className="text-lg font-extrabold tabular-nums text-expense [overflow-wrap:anywhere]">{money(mine?.totals.expense)}</span></div>
        <div className="flex flex-col justify-center rounded-2xl bg-surface-muted p-3"><span className="text-xs font-semibold text-muted">Income</span><span className="text-lg font-extrabold tabular-nums text-income [overflow-wrap:anywhere]">{money(mine?.totals.income)}</span></div>
      </div>
    </Card>
  );
}

// ---- Tasks due by tonight, ticked off right here ----
function TasksDue() {
  const now = useAfterMount();
  const { data, loading, failed } = useJson<Task[]>("/api/tasks?view=planned");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const tonight = now ? startOfToday().getTime() + DAY : 0;
  const open = (data ?? []).filter((t) => !t.completed && t.dueDate && localDay(t.dueDate).getTime() < tonight).slice(0, 6);
  const tick = async (t: Task) => {
    setDone((cur) => new Set(cur).add(t.id));
    const res = await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, completed: true }) }).catch(() => null);
    if (!res?.ok) { setDone((cur) => { const n = new Set(cur); n.delete(t.id); return n; }); setError(`Couldn't tick "${t.title}".`); }
  };
  return (
    <Card id="tasks" title="Tasks due" action={<SmallLink href="/tasks">To-Do</SmallLink>}>
      {loading || !now ? <Note>…</Note> : failed ? <Note>Tasks couldn&apos;t load.</Note> : !open.length ? <Note>Nothing due today.</Note> : (
        <ul className="flex flex-col gap-1">
          {open.map((t) => (
            <li key={t.id}>
              <label className={`flex min-h-10 items-center gap-3 text-sm ${done.has(t.id) ? "text-muted line-through" : ""}`}>
                <input type="checkbox" className="h-[18px] w-[18px] accent-[var(--accent)]" checked={done.has(t.id)} disabled={done.has(t.id)} onChange={() => tick(t)} />
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                {t.dueDate && localDay(t.dueDate) < startOfToday() && <span className="shrink-0 rounded-md bg-tint-peach px-2 py-0.5 text-[11px] font-semibold">Overdue</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </Card>
  );
}

// ---- Your circle: pinned contacts, with quick actions ----
const RINGS = ["ring-tint-pink", "ring-tint-mint", "ring-tint-lilac", "ring-tint-peach", "ring-tint-yellow"];
function Circle() {
  const { data, loading, failed } = useJson<Contact[]>("/api/contacts");
  const [menu, setMenu] = useState<string | null>(null);
  const pinned = (data ?? []).filter((c) => c.pinned).slice(0, 8);
  const open = pinned.find((c) => c.id === menu);
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  return (
    <Card id="circle" title="Your circle" action={<SmallLink href="/contacts">All contacts</SmallLink>}>
      <div className="relative flex flex-1 flex-col justify-center gap-3 rounded-2xl" style={{ backgroundImage: "radial-gradient(var(--line) 1.2px, transparent 1.2px)", backgroundSize: "16px 16px" }}>
        {loading ? <Note>…</Note> : failed ? <Note>Contacts couldn&apos;t load.</Note> : (
          <ul className="flex flex-wrap items-start justify-around gap-3 py-2">
            {pinned.map((c, i) => (
              <li key={c.id}>
                <button type="button" title={c.name} onClick={() => setMenu(menu === c.id ? null : c.id)} aria-expanded={menu === c.id} aria-haspopup="menu"
                  className="flex w-[72px] flex-col items-center gap-1.5">
                  <span className={`grid h-14 w-14 place-items-center rounded-full bg-container text-lg font-extrabold text-on-container ring-4 ring-offset-2 ring-offset-surface ${RINGS[i % RINGS.length]}`}>{initials(c.name)}</span>
                  <span className="w-full truncate text-center text-xs font-bold">{c.name}</span>
                </button>
              </li>
            ))}
            <li>
              <Link href="/contacts" aria-label="Pin someone to your circle (in Contacts)" className="flex w-[72px] flex-col items-center gap-1.5">
                <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-dashed border-line text-muted"><AppIcon name="add" size={24} /></span>
                <span className="w-full truncate text-center text-xs font-semibold text-muted">{pinned.length ? "Pin more" : "Pin people"}</span>
              </Link>
            </li>
          </ul>
        )}
        {open && (
          <div role="menu" aria-label={`${open.name}: quick actions`} className="flex flex-wrap items-center justify-center gap-1.5 self-center rounded-full bg-surface p-1.5 text-xs font-bold shadow-card">
            <Link role="menuitem" href={`/contacts?open=${encodeURIComponent(open.id)}`} className="rounded-full bg-surface-muted px-3 py-2">View contact</Link>
            <Link role="menuitem" href="/banking?tab=cashflow" className="rounded-full bg-surface-muted px-3 py-2">Log a split</Link>
            {open.phone && <a role="menuitem" href={`tel:${open.phone.replace(/[^\d+]/g, "")}`} className="rounded-full bg-surface-muted px-3 py-2">Call</a>}
            {open.phone && <a role="menuitem" href={`sms:${open.phone.replace(/[^\d+]/g, "")}`} className="rounded-full bg-surface-muted px-3 py-2">Message</a>}
            {!open.phone && open.email && <a role="menuitem" href={`mailto:${open.email}`} className="rounded-full bg-surface-muted px-3 py-2">Email</a>}
          </div>
        )}
      </div>
    </Card>
  );
}

// ---- Birthdays and anniversaries in the next 30 days ----
function Birthdays() {
  const now = useAfterMount();
  const { data, loading, failed } = useJson<Contact[]>("/api/contacts");
  const coming = now ? (data ?? []).flatMap((c) => {
    const out: { key: string; name: string; what: string; days: number }[] = [];
    const b = nextOccurrence(c.birthday), a = nextOccurrence(c.anniversary);
    if (b && b.days <= 30) out.push({ key: `b${c.id}`, name: c.name, what: `Birthday${b.years ? ` · turns ${b.years}` : ""}`, days: b.days });
    if (a && a.days <= 30) out.push({ key: `a${c.id}`, name: c.name, what: `Anniversary${a.years ? ` · ${a.years} years` : ""}`, days: a.days });
    return out;
  }).sort((x, y) => x.days - y.days).slice(0, 5) : [];
  const when = (d: number) => (d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`);
  return (
    <Card id="birthdays" title="Birthdays & anniversaries">
      {loading || !now ? <Note>…</Note> : failed ? <Note>Contacts couldn&apos;t load.</Note> : !coming.length ? <Note>Nothing in the next 30 days.</Note> : (
        <ul className="flex flex-col gap-2.5">
          {coming.map((p) => (
            <li key={p.key} className="flex items-center gap-3">
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint-pink text-sm font-bold">{initials(p.name)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{p.name}</span><span className="block truncate text-xs text-muted">{p.what}</span></span>
              <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${p.days <= 1 ? "bg-accent text-on-accent" : "bg-surface-muted text-muted"}`}>{when(p.days)}</span>
            </li>
          ))}
        </ul>
      )}
      <Link href="/contacts" className="mt-auto text-sm font-semibold text-accent">Add a birthday in Contacts</Link>
    </Card>
  );
}

// ---- Six months of spending ----
function Chart() {
  const currency = useCurrency();
  const { data, loading } = useSummary();
  const [picked, setPicked] = useState<string | null>(null);
  const trend = data?.currencies?.[currency]?.trend ?? [];
  const top = Math.max(1, ...trend.map((t) => t.expense));
  const shown = trend.find((t) => t.month === picked) ?? trend[trend.length - 1];
  const monthName = (m: string, style: "short" | "long") => new Date(`${m}-01T00:00`).toLocaleDateString(dateLocale(), { month: style });
  return (
    <Card id="chart" title={shown ? `Spent in ${monthName(shown.month, "long")}` : "Spending"} action={<SmallLink href="/budget?tab=all-spending">All Spending</SmallLink>}>
      <span className="text-2xl font-extrabold tabular-nums">{loading ? "…" : shown ? formatMoney(shown.expense, currency) : DASH}</span>
      {trend.length > 0 ? (
        <div className="grid min-h-[110px] flex-1 grid-cols-6 items-end gap-3" role="group" aria-label="Spending per month">
          {trend.map((t) => {
            const on = t.month === shown?.month;
            return (
              <button key={t.month} type="button" onClick={() => setPicked(t.month)} aria-pressed={on} aria-label={`${monthName(t.month, "long")}: ${formatMoney(t.expense, currency)}`} className="flex h-full flex-col items-center justify-end gap-2">
                <span className={`w-full max-w-[44px] rounded-b-sm rounded-t-lg ${on ? "bg-accent" : "bg-accent/20"}`} style={{ height: `${Math.max(6, (t.expense / top) * 100)}%` }} />
                <span className={`text-xs ${on ? "font-bold" : "text-muted"}`}>{monthName(t.month, "short")}</span>
              </button>
            );
          })}
        </div>
      ) : <Note>{loading ? "…" : "No spending logged yet."}</Note>}
    </Card>
  );
}

// ---- Upcoming bills and renewals ----
function UpcomingBills() {
  const now = useAfterMount();
  const subs = useJson<Sub[]>("/api/budget/subscriptions");
  const bills = useJson<Bill[]>("/api/budget/scheduled");
  const [sheet, setSheet] = useState<Sub | null>(null);
  const today = now ? startOfToday() : null;
  const list = today ? [
    ...(subs.data ?? []).filter((s) => s.active === "true" && s.nextRenewal && localDay(s.nextRenewal) >= today).map((s) => ({ key: `s${s.id}`, id: s.id, sub: s, name: s.name, when: localDay(s.nextRenewal), amount: s.amount, currency: s.currency, cycle: s.billingCycle.toLowerCase() })),
    ...(bills.data ?? []).filter((b) => b.paid !== "true" && b.dueDate && localDay(b.dueDate) >= today).map((b) => ({ key: `b${b.id}`, id: b.id, sub: null, name: b.name, when: localDay(b.dueDate), amount: b.amount, currency: b.currency, cycle: "bill" })),
  ].sort((a, b) => a.when.getTime() - b.when.getTime()).slice(0, 4) : [];
  const loading = subs.loading || bills.loading || !today;
  return (
    <Card id="upcoming" title="Upcoming bills" action={<Link href="/budget" aria-label="Add a bill in Budget" className="grid h-8 w-8 place-items-center rounded-lg border border-line"><AppIcon name="add" size={18} /></Link>}>
      {loading ? <Note>…</Note> : subs.failed && bills.failed ? <Note>Bills couldn&apos;t load.</Note> : !list.length ? <Note>Nothing due. Bills and subscriptions are kept in Budget.</Note> : list.map((u) => {
        const dueToday = u.when.getTime() === today!.getTime();
        return (
          <button key={u.key} data-search-id={u.id} data-search-open type="button" onClick={() => u.sub && setSheet(u.sub)} className="flex flex-col gap-1.5 rounded-2xl border border-line p-3 text-left">
            <span className="flex items-center gap-2.5">
              <MerchantAvatar name={u.name} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{u.name}</span>
                <span className="block text-xs text-muted">{u.when.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · {u.cycle}</span>
              </span>
              {u.sub && <ChevronRight size={16} className="shrink-0 text-muted" />}
            </span>
            <span className="flex items-center justify-between gap-2">
              <span className="text-base font-extrabold tabular-nums">{formatMoney(u.amount, u.currency)}</span>
              <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${dueToday ? "bg-tint-peach" : "bg-surface-muted"}`}>{dueToday ? "Due today" : "Scheduled"}</span>
            </span>
          </button>
        );
      })}
      <Link href="/budget" className="mt-auto grid h-10 place-items-center rounded-xl bg-surface-muted text-sm font-bold">View all</Link>
      {sheet && today && (
        <Sheet label={sheet.name} onClose={() => setSheet(null)}>
          <RenewalDetail sub={sheet} days={Math.round((localDay(sheet.nextRenewal).getTime() - today.getTime()) / DAY)} />
        </Sheet>
      )}
    </Card>
  );
}

// The renewal's detail as a sheet: when, how often, what it costs a year. Pausing or cancelling happens with the
// provider, so the sheet links to Budget, where the subscription is kept.
function RenewalDetail({ sub, days }: { sub: Sub; days: number }) {
  const cycle = sub.billingCycle.toLowerCase();
  const perYear = cycle === "yearly" ? sub.amount : cycle === "weekly" ? sub.amount * 52 : sub.amount * 12;
  const when = localDay(sub.nextRenewal).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
  const tiles = [
    ["Next payment", when, days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`],
    ["Billing cycle", cycle.charAt(0).toUpperCase() + cycle.slice(1), ""],
    ["Per year", formatMoney(perYear, sub.currency), "At today's price"],
    ["Notes", sub.notes || DASH, ""],
  ];
  return (
    <div className="flex flex-col gap-4 p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-container text-on-container"><AppIcon name="bill" size={22} /></span>
        <h2 className="line-clamp-2 min-w-0 flex-1 text-xl font-bold [overflow-wrap:anywhere]">{sub.name}</h2>
        <SheetCloseButton className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-muted" />
      </div>
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[32px] font-extrabold leading-tight tabular-nums [overflow-wrap:anywhere]">{formatMoney(sub.amount, sub.currency)}</span>
        <span className="text-sm text-muted">per {cycle === "yearly" ? "year" : cycle === "weekly" ? "week" : "month"}</span>
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="min-w-0 rounded-2xl bg-surface-muted px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
            <p className="mt-1 line-clamp-3 text-base font-bold tabular-nums [overflow-wrap:anywhere]">{value}</p>
            {hint && <p className="text-xs text-muted">{hint}</p>}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">Renewal reminders never show the amount on the lock screen.</p>
      <Link href="/budget" className="flex h-12 items-center justify-center gap-1 rounded-full bg-accent text-[15px] font-bold text-on-accent">
        Open in Budget <ChevronRight size={18} />
      </Link>
    </div>
  );
}

// ---- The latest transactions ----
function Recent() {
  const { data, loading } = useJson<Tx[]>("/api/expenses/transactions?take=6");
  return (
    <Card id="recent" title="Recent transactions" action={<SmallLink href="/budget?tab=transactions">All transactions</SmallLink>}>
      {loading ? <Note>…</Note> : !data ? <Note>Transactions couldn&apos;t load.</Note> : !data.length ? <Note>No transactions yet.</Note> : (
        <ul className="flex flex-col divide-y divide-line">
          {data.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2">
              <MerchantAvatar name={t.merchant || t.description} fallback={t.description || t.merchant || ""} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{t.description || t.merchant || DASH}</span>
                <span className="block truncate text-xs text-muted">{[t.category?.name, t.account?.name, new Date(t.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", timeZone: "UTC" })].filter(Boolean).join(" · ")}</span>
              </span>
              <span className={`shrink-0 whitespace-nowrap text-sm font-bold tabular-nums ${t.type === "INCOME" ? "text-income" : t.type === "EXPENSE" ? "text-expense" : ""}`}>{t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{formatMoney(Number(t.amount), t.currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---- Budget: each category against its limit ----
function Budget() {
  const currency = useCurrency();
  const { data, loading } = useSummary();
  const budgets = data?.currencies?.[currency]?.budgets ?? [];
  return (
    <Card id="budget" title="Budget" action={<SmallLink href="/budget?tab=budgets">Budgets</SmallLink>}>
      {loading ? <Note>…</Note> : !budgets.length ? <Note>No budgets set for this month.</Note> : (
        <ul className="flex flex-col gap-3">
          {budgets.slice(0, 5).map((b) => (
            <li key={b.categoryId} className="flex flex-col gap-1">
              <span className="flex justify-between gap-2 text-sm font-semibold"><span className="truncate">{b.name}</span><span className="shrink-0 tabular-nums text-muted">{formatMoney(b.spent, currency)} / {formatMoney(b.limit, currency)}</span></span>
              <span className="h-2 overflow-hidden rounded-full bg-surface-muted"><span className={`block h-full rounded-full ${b.status === "over" ? "bg-expense" : "bg-accent"}`} style={{ width: `${Math.min(100, b.limit > 0 ? (b.spent / b.limit) * 100 : 0)}%` }} /></span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---- This week at a glance ----
function Week() {
  const now = useAfterMount();
  const tasks = useJson<Task[]>("/api/tasks?view=planned");
  const subs = useJson<Sub[]>("/api/budget/subscriptions");
  const bills = useJson<Bill[]>("/api/budget/scheduled");
  const today = now ? startOfToday().getTime() : 0, week = today + 7 * DAY;
  const n = (v: number | null) => (!now ? "…" : v === null ? DASH : String(v));
  const cells: [string, string][] = [
    ["Due today", n(tasks.data ? tasks.data.filter((t) => !t.completed && t.dueDate && localDay(t.dueDate).getTime() === today).length : null)],
    ["Bills this week", n(bills.data ? bills.data.filter((b) => b.paid !== "true" && b.dueDate && localDay(b.dueDate).getTime() >= today && localDay(b.dueDate).getTime() < week).length : null)],
    ["Renewals", n(subs.data ? subs.data.filter((s) => s.active === "true" && s.nextRenewal && localDay(s.nextRenewal).getTime() >= today && localDay(s.nextRenewal).getTime() < week).length : null)],
  ];
  return (
    <Card id="week" title="This week">
      <div className="grid flex-1 grid-cols-3 items-center">
        {cells.map(([label, v], i) => (
          <div key={label} className={`flex flex-col items-center gap-0.5 px-1 ${i ? "border-l border-line" : ""}`}>
            <span className="text-xl font-extrabold tabular-nums">{v}</span>
            <span className="text-center text-xs text-muted">{label}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ---- People to get back in touch with: birthdays soon, or 90+ days quiet ----
function KeepInTouch() {
  const now = useAfterMount();
  const { data, loading, failed } = useJson<Contact[]>("/api/contacts");
  const people = now ? (data ?? []).flatMap((c) => {
    const b = nextOccurrence(c.birthday);
    if (b && b.days <= 30) return [{ id: c.id, name: c.name, why: b.days === 0 ? "Birthday today" : b.days === 1 ? "Birthday tomorrow" : `Birthday in ${b.days} days`, badge: `${b.days}d`, sort: b.days }];
    const quiet = c.lastContacted ? daysSince(c.lastContacted) : null;
    if (quiet !== null && quiet >= 90) return [{ id: c.id, name: c.name, why: `${quiet} days since you talked`, badge: "90+", sort: 100 + quiet }];
    return [];
  }).sort((a, b) => a.sort - b.sort).slice(0, 6) : [];
  return (
    <Card id="keepintouch" title="Keep in touch" action={<SmallLink href="/contacts">Contacts</SmallLink>}>
      {loading || !now ? <Note>…</Note> : failed ? <Note>Contacts couldn&apos;t load.</Note> : !people.length ? <Note>No birthdays in the next 30 days, and nobody you haven&apos;t talked to in 90.</Note> : (
        <ul className="flex gap-3 overflow-x-auto pb-1">
          {people.map((p) => (
            <li key={p.id} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 text-center">
              <span className="relative grid h-14 w-14 place-items-center rounded-full bg-container text-base font-bold text-on-container">
                {initials(p.name)}
                <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[var(--bg)] bg-accent px-1 text-[10px] font-extrabold text-on-accent">{p.badge}</span>
              </span>
              <span className="w-full truncate text-xs font-semibold">{p.name}</span>
              <span className="text-[11px] leading-tight text-muted">{p.why}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---- Pinned notes ----
function PinnedNotes() {
  const { data, loading, failed } = useJson<{ id: string; title: string; content: string; pinned: boolean; deletedAt: string | null }[]>("/api/notes");
  const notes = (data ?? []).filter((n) => n.pinned && !n.deletedAt).slice(0, 4);
  const plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/[#*_`>]/g, "").replace(/\s+/g, " ").trim();
  return (
    <Card id="notes" title="Pinned notes" action={<SmallLink href="/notes">Notes</SmallLink>}>
      {loading ? <Note>…</Note> : failed ? <Note>Notes couldn&apos;t load.</Note> : !notes.length ? <Note>Pin a note in Notes and it shows here.</Note> : (
        <ul className="flex flex-col gap-2">
          {notes.map((n) => (
            <li key={n.id}><Link href={`/notes?open=${encodeURIComponent(n.id)}`} className="block rounded-xl bg-tint-yellow px-3 py-2"><span className="block truncate text-sm font-bold">{n.title || "Untitled note"}</span><span className="line-clamp-2 text-xs text-fg">{plain(n.content)}</span></Link></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---- Today's calendar ----
function Today() {
  const now = useAfterMount();
  const range = now ? `start=${encodeURIComponent(startOfToday().toISOString())}&end=${encodeURIComponent(new Date(startOfToday().getTime() + DAY).toISOString())}` : null;
  const { data, loading, failed } = useJson<{ id: string; title: string; startsAt: string; allDay: boolean; location: string | null }[]>(range ? `/api/calendar?${range}` : null);
  return (
    <Card id="today" title="Today" action={<SmallLink href="/calendar">Calendar</SmallLink>}>
      {loading || !now ? <Note>…</Note> : failed ? <Note>The calendar couldn&apos;t load.</Note> : !data?.length ? <Note>Nothing on the calendar today.</Note> : (
        <ul className="flex flex-col gap-2">
          {data.slice(0, 5).map((e) => (
            <li key={e.id}><Link href={`/calendar?at=${encodeURIComponent(e.startsAt)}&open=${encodeURIComponent(e.id)}`} className="flex items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{e.title}</span>
              <span className="shrink-0 text-xs text-muted">{e.allDay ? "All day" : new Date(e.startsAt).toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit", hour12: hour12() })}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---- Fitness: the latest weigh-in ----
function Fitness() {
  const { data, loading, failed } = useJson<{ id: string; date: string; weightKg: number | null }[]>("/api/fitness/body");
  const latest = (data ?? []).filter((r) => r.weightKg !== null).sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <Card id="fitness" title="Fitness" action={<SmallLink href="/fitness">Fitness</SmallLink>}>
      {loading ? <Note>…</Note> : failed ? <Note>Fitness couldn&apos;t load.</Note> : !latest ? <Note>No weigh-ins yet.</Note> : (
        <div><p className="text-[28px] font-extrabold tabular-nums">{latest.weightKg} kg</p><p className="text-sm text-muted">Last weigh-in · {localDay(latest.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</p></div>
      )}
    </Card>
  );
}

// ---- My Journey: milestones in progress ----
function Journey() {
  const { data, loading, failed } = useJson<{ milestones: { id: string; title: string; status: string; year: string; institutionOrOrg: string | null }[] }>("/api/profile/journey");
  const list = (data?.milestones ?? []).filter((m) => m.status === "IN_PROGRESS").slice(0, 4);
  return (
    <Card id="journey" title="Journey milestones" action={<SmallLink href="/profile/journey">My Journey</SmallLink>}>
      {loading ? <Note>…</Note> : failed ? <Note>Your journey couldn&apos;t load.</Note> : !list.length ? <Note>Nothing in progress right now.</Note> : (
        <ul className="flex flex-col gap-2">
          {list.map((m) => <li key={m.id}><Link href={`/profile/journey?open=${encodeURIComponent(m.id)}`} className="block rounded-xl bg-surface-muted px-3 py-2"><span className="block truncate text-sm font-bold">{m.title}</span><span className="block truncate text-xs text-muted">{[m.institutionOrOrg, m.year].filter(Boolean).join(" · ")}</span></Link></li>)}
        </ul>
      )}
    </Card>
  );
}

// ---- Upcoming travel ----
function Travel() {
  const now = useAfterMount();
  const { data, loading, failed } = useJson<{ id: string; title: string; destination: string; status: string; startDate: string | null }[]>("/api/trips");
  const list = now ? (data ?? []).filter((t) => t.status === "planned" && t.startDate && localDay(t.startDate) >= startOfToday()).sort((a, b) => a.startDate!.localeCompare(b.startDate!)).slice(0, 3) : [];
  return (
    <Card id="travel" title="Upcoming travel" action={<SmallLink href="/trips">Travel</SmallLink>}>
      {loading || !now ? <Note>…</Note> : failed ? <Note>Trips couldn&apos;t load.</Note> : !list.length ? <Note>No planned trips with a date.</Note> : (
        <ul className="flex flex-col gap-2">
          {list.map((t) => <li key={t.id}><Link href={`/trips?open=${encodeURIComponent(t.id)}`} className="flex items-center gap-3 rounded-xl bg-surface-muted px-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{t.title}</span><span className="block truncate text-xs text-muted">{t.destination}</span></span><span className="shrink-0 text-xs font-semibold">{localDay(t.startDate!).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</span></Link></li>)}
        </ul>
      )}
    </Card>
  );
}

export const WIDGET_VIEWS: Record<WidgetId, () => React.ReactElement> = {
  networth: NetWorth, txdays: TransactionDays, spent: SpentIncome, tasks: TasksDue, circle: Circle, birthdays: Birthdays,
  chart: Chart, upcoming: UpcomingBills, recent: Recent, budget: Budget, week: Week, keepintouch: KeepInTouch,
  notes: PinnedNotes, today: Today, fitness: Fitness, journey: Journey, travel: Travel,
};
