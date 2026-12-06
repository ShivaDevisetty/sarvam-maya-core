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
import { LiveNumber } from "@/components/ui/LiveNumber";
import { Sparkline } from "@/components/ui/Sparkline";
import type { IconName } from "@/components/icons/iconRegistry";
import { searchHref } from "@/lib/searchCore";
import { weekStart } from "@/lib/display";
import { dateLocale, hour12, percent } from "@/lib/displayState";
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

type Summary = { currencies?: Record<string, { totals: { expense: number; income: number }; trend: { month: string; expense: number; income: number }[]; budgets?: { id: string; name: string; limit: number; spent: number; status: string }[] }> };
type Tx = { id: string; type: string; description: string; merchant: string | null; currency: string; amount: string; date: string; category?: { name: string } | null; account?: { name: string } | null };
type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; active: string; notes: string };
type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; paid: string };
type Task = { id: string; title: string; dueDate: string | null; completed: boolean };

const DAY = 86_400_000;
const DASH = "—";
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const localDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00`); // a stored date, as a day in this browser's time zone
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
  <Link href={href} className="hit-44 flex h-8 shrink-0 items-center rounded-lg border border-line px-3 text-xs font-semibold">{children}</Link>
);

// ---- Net worth: the figure, two quick ways in, and three of the accounts behind it ----
type Held = { id: string; currency: string; currentBalance: number | null };
function NetWorth() {
  const currency = useCurrency();
  const fx = useFx();
  const [savings, setSavings] = useState<SavingsInfo | null | undefined>(undefined);
  useEffect(() => { void loadSavings().then(setSavings); }, []);
  const banks = useJson<(Held & { institution: string | null; accountName: string })[]>("/api/banking/accounts");
  const cards = useJson<(Held & { issuer: string | null; cardName: string; creditLimit: number | null; paymentDueDay: number | null })[]>("/api/banking/cards");
  const held = savings ? ([["USD", savings.usd], ["INR", savings.inr]] as const).filter(([, v]) => v !== null).map(([c, v]) => ({ currency: c, amount: v as number })) : [];
  const worth = savings === undefined ? "…" : !held.length ? DASH : held.length === 1 ? formatMoney(held[0].amount, held[0].currency) : fx ? formatMoney(total(held, currency, fx) ?? 0, currency) : held.map((h) => formatMoney(h.amount, h.currency)).join(" + ");
  // One figure counts up; text like "…" or two currencies side by side stays as it is.
  const worthFigure = savings && held.length === 1 ? { value: held[0].amount, currency: held[0].currency } : savings && held.length > 1 && fx ? { value: total(held, currency, fx) ?? 0, currency } : null;
  const minis = [
    ...(banks.data ?? []).map((b) => ({ key: `a${b.id}`, name: b.institution || b.accountName, sub: b.institution && b.accountName ? b.accountName : "Bank account", amount: b.currentBalance, currency: b.currency, note: "Bank", owed: false })),
    ...(cards.data ?? []).map((c) => ({ key: `c${c.id}`, name: c.issuer || c.cardName, sub: c.creditLimit ? `Limit ${formatMoney(c.creditLimit, c.currency, { short: true })}` : "Card", amount: c.currentBalance, currency: c.currency, note: c.paymentDueDay ? `Due on the ${c.paymentDueDay}${["th", "st", "nd", "rd"][c.paymentDueDay % 10 > 3 || [11, 12, 13].includes(c.paymentDueDay % 100) ? 0 : c.paymentDueDay % 10]}` : "Owed", owed: true })),
  ].slice(0, 3);
  const count = (banks.data?.length ?? 0) + (cards.data?.length ?? 0);
  return (
    <Card id="networth" title="Net worth" action={<SmallLink href="/banking">Wealth</SmallLink>}>
      <div>
        <p className="text-[30px] font-semibold leading-tight tabular-nums [overflow-wrap:anywhere]">{worthFigure ? <LiveNumber id="networth" value={worthFigure.value} format={(v) => formatMoney(v, worthFigure.currency)} /> : worth}</p>
        <p className="text-sm text-muted">{held.length > 1 && !fx ? "Kept separate by currency" : "Across your accounts"}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/budget?action=new" className="sx-press grid h-11 place-items-center whitespace-nowrap rounded-full bg-[var(--btn-bg)] px-2 text-sm font-semibold text-[var(--btn-fg)]">Add transaction</Link>
        <Link href="/banking" className="sx-press grid h-11 place-items-center whitespace-nowrap rounded-full bg-surface-muted px-2 text-sm font-semibold">Open Wealth</Link>
      </div>
      <div className="mt-auto rounded-inner bg-surface-muted p-3">
        <p className="text-xs text-muted"><span className="font-semibold text-fg">Accounts</span> · {banks.loading || cards.loading ? "…" : `${count} in Wealth`}</p>
        {minis.length ? (
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {minis.map((m) => (
              <li key={m.key} className="min-w-0">
                <Link href="/banking" title={m.amount === null ? m.name : `${m.name}: ${formatMoney(m.amount, m.currency)}`} className="sx-lift flex h-full min-w-0 flex-col gap-1 rounded-inner bg-surface p-2.5">
                  <span className="flex min-w-0 items-center gap-1.5"><MerchantAvatar name={m.name} size={20} /><span className="min-w-0 truncate text-xs font-semibold">{m.name}</span></span>
                  <span className="mt-1 whitespace-nowrap text-[13px] font-semibold tabular-nums">{m.amount === null ? DASH : formatMoney(m.amount, m.currency, { short: true })}</span>
                  <span className="truncate text-[10px] text-muted">{m.sub}</span>
                  <span className={`text-[11px] font-semibold ${m.owed ? "text-expense" : "text-income"}`}>{m.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-xs text-muted">{banks.loading || cards.loading ? "…" : "Add accounts in Wealth and they show here."}</p>}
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
  const money = (id: string, v: number | undefined) => (loading ? "…" : failed || v === undefined ? DASH : <LiveNumber id={id} value={v} format={(n) => formatMoney(n, currency)} />);
  return (
    <Card id="spent" title="This month" action={<SmallLink href="/budget">Cashflow</SmallLink>}>
      <div className="grid flex-1 grid-cols-2 gap-3">
        <div className="flex flex-col justify-center rounded-inner bg-surface-muted p-3"><span className="text-xs font-semibold text-muted">Spent</span><span className="text-lg font-extrabold tabular-nums text-expense [overflow-wrap:anywhere]">{money("spent", mine?.totals.expense)}</span></div>
        <div className="flex flex-col justify-center rounded-inner bg-surface-muted p-3"><span className="text-xs font-semibold text-muted">Income</span><span className="text-lg font-extrabold tabular-nums text-income [overflow-wrap:anywhere]">{money("income", mine?.totals.income)}</span></div>
      </div>
    </Card>
  );
}

// ---- This month in four figures: spent (the coloured one), income, tasks due (a member: budget used), savings rate.
// Each change compares with last month from the same summary; nothing is shown when there's no month to compare.
function Delta({ fraction, goodWhenUp, points = false, hot = false }: { fraction: number | null; goodWhenUp: boolean; points?: boolean; hot?: boolean }) {
  if (fraction === null || !Number.isFinite(fraction)) return null;
  const up = fraction >= 0;
  const text = points ? `${Math.abs(Math.round(fraction * 100))} pts` : percent(Math.abs(fraction));
  const tone = hot ? "bg-surface text-fg" : up === goodWhenUp ? "bg-income/15 text-income" : "bg-expense/15 text-expense";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tone}`}><span aria-hidden="true">{up ? "▲" : "▼"}</span><span className="sr-only">{up ? "up" : "down"}</span> {text}</span>;
}
function Tile({ hot = false, label, icon, value, chip, note, href, full }: { hot?: boolean; label: string; icon: IconName; value: React.ReactNode; chip: React.ReactNode; note: string; href: string; full?: string }) {
  return (
    <Link href={href} title={full} className={`sx-lift flex min-h-32 min-w-0 flex-col justify-between gap-3 rounded-card p-4 ${hot ? "bg-accent text-on-accent" : "bg-surface shadow-card"}`}>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-sm font-medium">{label}</span>
        <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${hot ? "bg-surface text-fg" : "bg-surface-muted"}`}><AppIcon name={icon} size={16} /></span>
      </span>
      <span className="whitespace-nowrap text-[26px] font-semibold leading-tight tabular-nums">{value}</span>
      <span className="flex flex-wrap items-center gap-1.5 text-xs">{chip}<span className={hot ? "" : "text-muted"}>{note}</span></span>
    </Link>
  );
}
function Kpis() {
  const currency = useCurrency();
  const member = useContext(HomeRole) === "MEMBER";
  const now = useAfterMount();
  const { data, loading, failed } = useSummary();
  const tasks = useJson<Task[]>(member ? null : "/api/tasks?view=planned");
  const mine = data?.currencies?.[currency];
  const trend = mine?.trend ?? [];
  const prev = trend.length > 1 ? trend[trend.length - 2] : null;
  const spent = mine?.totals.expense, income = mine?.totals.income;
  const change = (cur: number | undefined, before: number | undefined) => (cur !== undefined && before ? (cur - before) / before : null);
  const rate = (inc: number | undefined, exp: number | undefined) => (inc && exp !== undefined ? (inc - exp) / inc : null);
  const savings = rate(income, spent), savedBefore = prev ? rate(prev.income, prev.expense) : null;
  // Half-width tiles: the short form (₹1.85L) so a full amount never breaks mid-number; the exact one is the tile's title.
  const money = (id: string, v: number | undefined) => (loading ? "…" : failed || v === undefined ? DASH : <LiveNumber id={id} value={v} format={(n) => formatMoney(n, currency, { short: true })} />);
  const exact = (v: number | undefined) => (v === undefined ? undefined : formatMoney(v, currency));
  const share = (id: string, v: number | null) => (loading ? "…" : v === null ? DASH : <LiveNumber id={id} value={v} format={percent} />);
  const tonight = now ? startOfToday().getTime() + DAY : 0;
  const open = now && tasks.data ? tasks.data.filter((t) => !t.completed && t.dueDate && localDay(t.dueDate).getTime() < tonight) : null;
  const overdue = open ? open.filter((t) => localDay(t.dueDate!) < startOfToday()).length : 0;
  const budgets = mine?.budgets ?? [];
  const limit = budgets.reduce((n, b) => n + b.limit, 0), used = limit > 0 ? budgets.reduce((n, b) => n + b.spent, 0) / limit : null;
  return (
    <section aria-labelledby="w-kpis" className="grid h-full min-w-0 grid-cols-2 gap-3">
      <h2 id="w-kpis" className="sr-only">This month at a glance</h2>
      <Tile hot label="Spent this month" icon="send" href="/budget" full={exact(spent)} value={money("spent", spent)} chip={<Delta hot fraction={change(spent, prev?.expense)} goodWhenUp={false} />} note="vs last month" />
      <Tile label="Income" icon="receive" href="/budget" full={exact(income)} value={money("income", income)} chip={<Delta fraction={change(income, prev?.income)} goodWhenUp />} note="vs last month" />
      {member ? (
        <Tile label="Budget used" icon="budget" href="/budget?tab=budgets" value={share("budget-used", used)} chip={null} note={limit ? `of ${formatMoney(limit, currency, { short: true })}` : "No budgets this month"} />
      ) : (
        <Tile label="Tasks due" icon="tasks" href="/tasks" value={!open ? (tasks.failed ? DASH : "…") : <LiveNumber id="tasks-due" value={open.length} format={(n) => String(Math.round(n))} />}
          chip={overdue ? <span className="rounded-full bg-expense/15 px-2 py-0.5 text-[11px] font-semibold text-expense">{overdue} overdue</span> : null} note="by tonight" />
      )}
      <Tile label="Savings rate" icon="target" href="/budget?tab=all-spending" value={share("savings-rate", savings)} chip={<Delta points fraction={savings !== null && savedBefore !== null ? savings - savedBefore : null} goodWhenUp />} note="of income kept" />
    </section>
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

// ---- Cashflow: income against spending for each recent month; a month picked shows what was kept ----
function Chart() {
  const currency = useCurrency();
  const { data, loading } = useSummary();
  const [picked, setPicked] = useState<string | null>(null);
  const trend = (data?.currencies?.[currency]?.trend ?? []).slice(-8);
  const top = Math.max(1, ...trend.flatMap((t) => [t.expense, t.income]));
  const shown = trend.find((t) => t.month === picked) ?? trend[trend.length - 1];
  const monthName = (m: string, style: "short" | "long") => new Date(`${m}-01T00:00`).toLocaleDateString(dateLocale(), { month: style });
  const bar = (v: number) => `${Math.max(3, (v / top) * 100)}%`;
  return (
    <Card id="chart" title="Cashflow" action={<SmallLink href="/budget?tab=all-spending">Reports</SmallLink>}>
      <p className="-mt-2 text-xs text-muted">Income and spending, month by month</p>
      <div className="flex min-h-[200px] flex-1 flex-col gap-3 rounded-inner bg-surface-muted p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="min-w-0">{loading ? "…" : shown ? <><span className="text-muted">Kept in {monthName(shown.month, "long")} </span><span className="font-semibold tabular-nums text-fg"><LiveNumber id={`kept:${shown.month}`} value={shown.income - shown.expense} format={(n) => formatMoney(n, currency)} /></span></> : <span className="text-muted">No months yet</span>}</span>
          <span className="flex gap-3 text-muted" aria-hidden="true"><span className="flex items-center gap-1.5"><span className="sx-hatch h-2 w-2 rounded-sm" />Income</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[var(--btn-bg)]" />Spent</span></span>
        </div>
        {trend.length > 0 ? (
          <div className="grid flex-1 items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))` }} role="group" aria-label="Income and spending per month">
            {trend.map((t) => {
              const on = t.month === shown?.month;
              return (
                <button key={t.month} type="button" onClick={() => setPicked(t.month)} aria-pressed={on}
                  aria-label={`${monthName(t.month, "short")}: income ${formatMoney(t.income, currency)}, spent ${formatMoney(t.expense, currency)}`}
                  className={`flex h-full min-h-[120px] flex-col items-center justify-end gap-1.5 rounded-xl pt-1 ${on ? "bg-surface" : ""}`}>
                  <span className="flex h-full w-full items-end justify-center gap-[3px]">
                    <span className="sx-grow-y sx-bar-y sx-hatch w-[38%] max-w-4 rounded-t-md rounded-b-sm" style={{ height: bar(t.income) }} />
                    <span className="sx-grow-y sx-bar-y w-[38%] max-w-4 rounded-t-md rounded-b-sm bg-[var(--btn-bg)]" style={{ height: bar(t.expense) }} />
                  </span>
                  <span className={`text-[11px] ${on ? "font-semibold" : "text-muted"}`}>{monthName(t.month, "short")}</span>
                </button>
              );
            })}
          </div>
        ) : <Note>{loading ? "…" : "No spending logged yet."}</Note>}
      </div>
    </Card>
  );
}

// ---- Upcoming bills and renewals, as cards in a row: the next one dark, the one after in the accent ----
function UpcomingBills() {
  const now = useAfterMount();
  const subs = useJson<Sub[]>("/api/budget/subscriptions");
  const bills = useJson<Bill[]>("/api/budget/scheduled");
  const [sheet, setSheet] = useState<Sub | null>(null);
  const today = now ? startOfToday() : null;
  const list = today ? [
    ...(subs.data ?? []).filter((s) => s.active === "true" && s.nextRenewal && localDay(s.nextRenewal) >= today).map((s) => ({ key: `s${s.id}`, id: s.id, sub: s, name: s.name, when: localDay(s.nextRenewal), amount: s.amount, currency: s.currency, kind: "Renewal" })),
    ...(bills.data ?? []).filter((b) => b.paid !== "true" && b.dueDate && localDay(b.dueDate) >= today).map((b) => ({ key: `b${b.id}`, id: b.id, sub: null, name: b.name, when: localDay(b.dueDate), amount: b.amount, currency: b.currency, kind: "Bill" })),
  ].sort((a, b) => a.when.getTime() - b.when.getTime()).slice(0, 6) : [];
  const loading = subs.loading || bills.loading || !today;
  const tones = ["bg-[var(--btn-bg)] text-[var(--btn-fg)]", "bg-accent text-on-accent"];
  return (
    <Card id="upcoming" title="Upcoming bills" action={<SmallLink href="/budget">See all</SmallLink>}>
      {loading ? <Note>…</Note> : subs.failed && bills.failed ? <Note>Bills couldn&apos;t load.</Note> : !list.length ? <Note>Nothing due. Bills and subscriptions are kept in Cashflow.</Note> : (
        <ul className="-mx-1 -my-1 flex snap-x gap-2.5 overflow-x-auto p-1 [scrollbar-width:thin]">
          {list.map((u, i) => {
            const days = Math.round((u.when.getTime() - today!.getTime()) / DAY);
            const tag = days === 0 ? "Due today" : days === 1 ? "Tomorrow" : `In ${days} days`;
            const body = (
              <>
                <span className="self-start rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-fg">{tag}</span>
                <span className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 text-[11px]">
                  <span className="min-w-0"><span className="block">{u.kind}</span><span className="block truncate text-sm font-semibold" title={u.name}>{u.name}</span></span>
                  <span className="text-end"><span className="block">{u.when.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</span><span className="block whitespace-nowrap text-sm font-semibold tabular-nums">{formatMoney(u.amount, u.currency)}</span></span>
                </span>
              </>
            );
            const cls = `sx-lift flex h-full min-h-[120px] w-48 flex-col justify-between gap-3 rounded-inner p-3.5 text-start ${tones[i] ?? "bg-surface-muted"}`;
            return (
              <li key={u.key} className="shrink-0 snap-start">
                {u.sub ? <button data-search-id={u.id} data-search-open type="button" onClick={() => setSheet(u.sub)} className={cls}>{body}</button>
                  : <Link href="/budget" data-search-id={u.id} className={cls}>{body}</Link>}
              </li>
            );
          })}
        </ul>
      )}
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
          <div key={label} className="min-w-0 rounded-inner bg-surface-muted px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
            <p className="mt-1 line-clamp-3 text-base font-bold tabular-nums [overflow-wrap:anywhere]">{value}</p>
            {hint && <p className="text-xs text-muted">{hint}</p>}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">Renewal reminders never show the amount on the lock screen.</p>
      <Link href="/budget" className="flex h-12 items-center justify-center gap-1 rounded-full bg-accent text-[15px] font-bold text-on-accent">
        Open in Cashflow <ChevronRight size={18} />
      </Link>
    </div>
  );
}

// ---- The latest transactions: a table on wider screens, a list on phones; search opens Search everything ----
const TYPE_LABEL: Record<string, [string, string]> = { INCOME: ["Income", "text-income"], EXPENSE: ["Expense", "text-expense"], TRANSFER: ["Transfer", "text-muted"] };
function Recent() {
  const { data, loading } = useJson<Tx[]>("/api/expenses/transactions?take=6");
  const [query, setQuery] = useState("");
  const when = (t: Tx) => new Date(t.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", timeZone: "UTC" });
  const sign = (t: Tx) => (t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : "");
  const search = (event: React.FormEvent) => { event.preventDefault(); window.dispatchEvent(new CustomEvent("palette:open", { detail: query.trim() })); };
  return (
    <Card id="recent" title="Recent transactions" action={
      <span className="flex items-center gap-2">
        <form role="search" onSubmit={search} className="hidden h-9 items-center gap-2 rounded-full border border-line px-3 sm:flex">
          <AppIcon name="search" size={16} className="text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search transactions" placeholder="Search" className="w-28 bg-transparent text-sm outline-none placeholder:text-muted" />
        </form>
        <SmallLink href="/budget?tab=transactions">All</SmallLink>
      </span>
    }>
      {loading ? <Note>…</Note> : !data ? <Note>Transactions couldn&apos;t load.</Note> : !data.length ? <Note>No transactions yet.</Note> : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-line sm:block">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-surface-muted text-start text-xs text-muted">
                <tr>{["Date", "Merchant", "Category", "Account", "Amount", "Type"].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.map((t) => {
                  const [type, tone] = TYPE_LABEL[t.type] ?? [t.type, "text-muted"];
                  return (
                    <tr key={t.id} className="border-t border-line">
                      <td className="whitespace-nowrap px-3 py-2.5 text-muted">{when(t)}</td>
                      <td className="px-3 py-2.5"><Link href={searchHref.transaction(t.id, new Date(t.date), t.currency)} className="flex w-[200px] min-w-0 items-center gap-2"><MerchantAvatar name={t.merchant || t.description} fallback={t.description || t.merchant || ""} size={24} /><span className="truncate font-medium" title={t.description || t.merchant || ""}>{t.description || t.merchant || DASH}</span></Link></td>
                      <td className="px-3 py-2.5"><span className="block max-w-[130px] truncate" title={t.category?.name}>{t.category?.name ?? DASH}</span></td>
                      <td className="px-3 py-2.5"><span className="block max-w-[130px] truncate" title={t.account?.name}>{t.account?.name ?? DASH}</span></td>
                      <td className={`whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums ${t.type === "INCOME" ? "text-income" : ""}`}>{sign(t)}{formatMoney(Number(t.amount), t.currency)}</td>
                      <td className={`whitespace-nowrap px-3 py-2.5 ${tone}`}><span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{type}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col divide-y divide-line sm:hidden">
            {data.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2">
                <MerchantAvatar name={t.merchant || t.description} fallback={t.description || t.merchant || ""} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t.description || t.merchant || DASH}</span>
                  <span className="block truncate text-xs text-muted">{[t.category?.name, t.account?.name, when(t)].filter(Boolean).join(" · ")}</span>
                </span>
                <span className={`shrink-0 whitespace-nowrap text-sm font-bold tabular-nums ${t.type === "INCOME" ? "text-income" : t.type === "EXPENSE" ? "text-expense" : ""}`}>{sign(t)}{formatMoney(Number(t.amount), t.currency)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

// ---- Budget this month: everything against the total limit, then the three closest to theirs ----
function Budget() {
  const currency = useCurrency();
  const now = useAfterMount();
  const { data, loading } = useSummary();
  const budgets = data?.currencies?.[currency]?.budgets ?? [];
  const limit = budgets.reduce((n, b) => n + b.limit, 0), spent = budgets.reduce((n, b) => n + b.spent, 0);
  const left = now ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() : null;
  const closest = [...budgets].sort((a, b) => (b.limit ? b.spent / b.limit : 0) - (a.limit ? a.spent / a.limit : 0)).slice(0, 3);
  const fill = (v: number, of: number) => ({ transform: `scaleX(${Math.max(0, Math.min(1, of > 0 ? v / of : 0))})` });
  return (
    <Card id="budget" title="Budget this month" action={<span className="text-xs text-muted">{left === null ? "" : left === 0 ? "Last day" : `${left} day${left === 1 ? "" : "s"} left`}</span>}>
      {loading ? <Note>…</Note> : !budgets.length ? <Note>No budgets set for this month. <Link href="/budget?tab=budgets" className="font-semibold text-fg underline">Set one in Cashflow</Link></Note> : (
        <>
          <span className="sx-track relative block h-3 overflow-hidden rounded-full" role="img" aria-label={`${formatMoney(spent, currency)} spent of ${formatMoney(limit, currency)}`}>
            <span className={`anim-grow sx-bar-x absolute inset-0 rounded-full ${spent > limit ? "bg-expense" : "bg-accent"}`} style={fill(spent, limit)} />
          </span>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span><span className="font-semibold tabular-nums"><LiveNumber id="budget-spent" value={spent} format={(n) => formatMoney(n, currency)} /></span> <span className="text-muted">spent of</span></span>
            <span className="font-semibold tabular-nums">{formatMoney(limit, currency)}</span>
          </p>
          <ul className="mt-auto flex flex-col gap-2">
            {closest.map((b) => (
              <li key={b.id} className="flex flex-col gap-1 text-xs">
                <span className="flex justify-between gap-2"><span className="truncate font-medium" title={b.name}>{b.name}</span><span className="shrink-0 tabular-nums text-muted">{formatMoney(b.spent, currency)} / {formatMoney(b.limit, currency)}</span></span>
                <span className="h-1.5 overflow-hidden rounded-full bg-surface-muted"><span className={`anim-grow sx-bar-x block h-full w-full rounded-full ${b.status === "over" ? "bg-expense" : "bg-accent"}`} style={fill(b.spent, b.limit)} /></span>
              </li>
            ))}
          </ul>
        </>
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
          <div key={label} className={`flex flex-col items-center gap-0.5 px-1 ${i ? "border-s border-line" : ""}`}>
            <span className="text-xl font-extrabold tabular-nums">{v}</span>
            <span className="text-center text-xs text-muted">{label}</span>
          </div>
        ))}
      </div>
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
            <li key={n.id}><Link href={`/notes?open=${encodeURIComponent(n.id)}`} className="block rounded-inner bg-tint-yellow px-3 py-2"><span className="block truncate text-sm font-bold">{n.title || "Untitled note"}</span><span className="line-clamp-2 text-xs text-fg">{plain(n.content)}</span></Link></li>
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
            <li key={e.id}><Link href={`/calendar?at=${encodeURIComponent(e.startsAt)}&open=${encodeURIComponent(e.id)}`} className="flex items-center gap-2.5 rounded-inner bg-surface-muted px-3 py-2">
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

// ---- Fitness: the latest weigh-in and the last 30 days of them ----
function Fitness() {
  const { data, loading, failed } = useJson<{ id: string; date: string; weightKg: number | null }[]>("/api/fitness/body");
  const rows = (data ?? []).filter((r): r is { id: string; date: string; weightKg: number } => r.weightKg !== null).sort((a, b) => a.date.localeCompare(b.date));
  const latest = rows[rows.length - 1];
  const since = latest ? localDay(latest.date).getTime() - 30 * DAY : 0;
  const month = rows.filter((r) => localDay(r.date).getTime() >= since);
  const moved = month.length > 1 ? Math.round((latest.weightKg - month[0].weightKg) * 10) / 10 : 0;
  return (
    <Card id="fitness" title="Fitness" action={<SmallLink href="/fitness">Fitness</SmallLink>}>
      {loading ? <Note>…</Note> : failed ? <Note>Fitness couldn&apos;t load.</Note> : !latest ? <Note>No weigh-ins yet.</Note> : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[28px] font-semibold tabular-nums">{latest.weightKg} kg</span>
            {moved !== 0 && <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums"><span aria-hidden="true">{moved < 0 ? "▼" : "▲"}</span> {Math.abs(moved)} kg in 30 days</span>}
          </p>
          <p className="-mt-2 text-sm text-muted">Last weigh-in · {localDay(latest.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</p>
          {month.length > 1 && <Sparkline data={month.map((r) => r.weightKg)} width={280} height={56} className="mt-auto h-14 w-full" />}
        </>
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
          {list.map((m) => <li key={m.id}><Link href={`/profile/journey?open=${encodeURIComponent(m.id)}`} className="block rounded-inner bg-surface-muted px-3 py-2"><span className="block truncate text-sm font-bold">{m.title}</span><span className="block truncate text-xs text-muted">{[m.institutionOrOrg, m.year].filter(Boolean).join(" · ")}</span></Link></li>)}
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
          {list.map((t) => <li key={t.id}><Link href={`/trips?open=${encodeURIComponent(t.id)}`} className="flex items-center gap-3 rounded-inner bg-surface-muted px-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{t.title}</span><span className="block truncate text-xs text-muted">{t.destination}</span></span><span className="shrink-0 text-xs font-semibold">{localDay(t.startDate!).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</span></Link></li>)}
        </ul>
      )}
    </Card>
  );
}

export const WIDGET_VIEWS: Record<WidgetId, () => React.ReactElement> = {
  networth: NetWorth, kpis: Kpis, txdays: TransactionDays, spent: SpentIncome, tasks: TasksDue,
  chart: Chart, upcoming: UpcomingBills, recent: Recent, budget: Budget, week: Week,
  notes: PinnedNotes, today: Today, fitness: Fitness, journey: Journey, travel: Travel,
};
