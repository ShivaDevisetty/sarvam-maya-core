"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronRight } from "@/components/icons/lucide";
import { AppIcon } from "@/components/icons/AppIcon";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { useDisplay } from "@/components/DisplayProvider";
import { formatMoney } from "@/lib/bankingSections";
import { daysSince, nextOccurrence } from "@/lib/contactSections";
import { dateLocale } from "@/lib/displayState";
import { total, useFx } from "@/lib/useFx";
import { loadSavings, type SavingsInfo } from "@/components/mood/infoData";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { useDesktop } from "@/lib/useDesktop";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";

// Home (admin only, (dashboard)/dashboard/page.tsx): a 2x2 summary of the modules the day starts with, a strip of what's
// due, and the people to get back in touch with. Everything comes from the modules' own routes, which check the role and
// scope to the data owner; a section that fails or isn't allowed shows a dash instead of a zero.

type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; active: string; notes: string };
type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; paid: string };
type Tx = { id: string; type: string; description: string; merchant: string | null; currency: string; amount: string; date: string; category?: { name: string } | null; account?: { name: string } | null };
type Upcoming = { key: string; name: string; when: Date; amount: number; currency: string; cycle: string };
type Task = { title: string; dueDate: string | null; completed: boolean };
type Contact = { id: string; name: string; birthday?: string | null; lastContacted?: string | null };
type Data = {
  savings: SavingsInfo | null; spent: number | null; tasksDue: number | null; tasksToday: number | null;
  next: Sub | null | undefined; billsThisWeek: number | null; renewalsThisWeek: number | null; people: { id: string; name: string; why: string; badge: string }[] | null;
  income: number | null; trend: { month: string; expense: number }[] | null; recent: Tx[] | null; upcoming: Upcoming[] | null;
};

const json = async <T,>(url: string): Promise<T | null> => {
  try { const r = await fetch(url, { cache: "no-store" }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; }
};
const DAY = 86_400_000;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const localDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00`); // a stored date, as a day in this device's time zone
const initials = (name: string) => name.trim().split(/\s+/).map((w) => [...w][0] ?? "").slice(0, 2).join("").toUpperCase() || "?";
const DASH = "—";
// A tile's figure shrinks with the screen, and further when long (two currencies), so it's never cut or broken mid-number.
const figure = (v: string) => `block font-extrabold leading-tight tabular-nums [overflow-wrap:anywhere] ${v.length > 12 ? "text-base" : "text-[clamp(17px,5.6vw,22px)]"}`;

async function load(currency: string): Promise<Data> {
  const today = startOfToday();
  const [savings, summary, tasks, subs, bills, contacts, recent] = await Promise.all([
    loadSavings(),
    json<{ currencies: Record<string, { totals: { expense: number; income: number }; trend: { month: string; expense: number }[] }> }>(`/api/expenses/summary?currency=${encodeURIComponent(currency)}`),
    json<Task[]>("/api/tasks?view=planned"),
    json<Sub[]>("/api/budget/subscriptions"),
    json<Bill[]>("/api/budget/scheduled"),
    json<Contact[]>("/api/contacts"),
    json<Tx[]>("/api/expenses/transactions?take=6"),
  ]);
  const mine = summary?.currencies?.[currency];
  const open = tasks?.filter((t) => !t.completed && t.dueDate) ?? null;
  const endOfToday = today.getTime() + DAY;
  const upcoming = subs?.filter((s) => s.active === "true" && s.nextRenewal && localDay(s.nextRenewal) >= today)
    .sort((a, b) => a.nextRenewal.localeCompare(b.nextRenewal));
  const people = contacts?.flatMap((c) => {
    const b = nextOccurrence(c.birthday);
    if (b && b.days <= 30) return [{ id: c.id, name: c.name, why: b.days === 0 ? "Birthday today" : b.days === 1 ? "Birthday tomorrow" : `Birthday in ${b.days} days`, badge: `${b.days}d`, sort: b.days }];
    const quiet = c.lastContacted ? daysSince(c.lastContacted) : null;
    if (quiet !== null && quiet >= 90) return [{ id: c.id, name: c.name, why: `${quiet} days since you talked`, badge: "90+", sort: 100 + quiet }];
    return [];
  }).sort((a, b) => a.sort - b.sort).slice(0, 4).map(({ sort: _sort, ...p }) => p) ?? null;
  return {
    savings,
    spent: mine?.totals.expense ?? null,
    income: mine?.totals.income ?? null,
    trend: mine?.trend ?? null,
    recent,
    upcoming: subs || bills ? [
      ...(upcoming ?? []).map((u) => ({ key: `s${u.id}`, name: u.name, when: localDay(u.nextRenewal), amount: u.amount, currency: u.currency, cycle: u.billingCycle.toLowerCase() })),
      ...(bills ?? []).filter((b) => b.paid !== "true" && b.dueDate && localDay(b.dueDate) >= today).map((b) => ({ key: `b${b.id}`, name: b.name, when: localDay(b.dueDate), amount: b.amount, currency: b.currency, cycle: "bill" })),
    ].sort((a, b) => a.when.getTime() - b.when.getTime()).slice(0, 3) : null,
    tasksDue: open ? open.filter((t) => new Date(t.dueDate!).getTime() < endOfToday).length : null,
    tasksToday: open ? open.filter((t) => { const d = new Date(t.dueDate!).getTime(); return d >= today.getTime() && d < endOfToday; }).length : null,
    next: subs ? upcoming?.[0] ?? null : undefined,
    renewalsThisWeek: upcoming ? upcoming.filter((s) => localDay(s.nextRenewal).getTime() < today.getTime() + 7 * DAY).length : null,
    billsThisWeek: bills ? bills.filter((b) => b.paid !== "true" && b.dueDate && localDay(b.dueDate) >= today && localDay(b.dueDate).getTime() < today.getTime() + 7 * DAY).length : null,
    people,
  };
}

export function HomeBento({ name }: { name: string }) {
  const display = useDisplay();
  const desktop = useDesktop(); // laptops have the bell in the top bar
  const currency = display.currency === "USD" ? "USD" : "INR";
  const fx = useFx();
  const [data, setData] = useState<Data | null>(null);
  const [greeting, setGreeting] = useState("Hello");
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    const h = new Date().getHours(); // after mount: the server's HTML doesn't depend on its time zone
    setGreeting(h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
    void load(currency).then(setData);
  }, [currency]);

  const held = data?.savings ? ([["USD", data.savings.usd], ["INR", data.savings.inr]] as const).filter(([, v]) => v !== null).map(([c, v]) => ({ currency: c, amount: v as number })) : [];
  const worth = held.length === 0 ? null : held.length === 1 ? formatMoney(held[0].amount, held[0].currency) : fx ? formatMoney(total(held, currency, fx) ?? 0, currency) : held.map((h) => formatMoney(h.amount, h.currency)).join(" + ");
  const next = data?.next;
  const days = next ? Math.round((localDay(next.nextRenewal).getTime() - startOfToday().getTime()) / DAY) : null;
  const loading = data === null;
  const renewal = loading ? "…" : next === undefined ? DASH : !next ? "None" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`;

  const tiles = [
    { label: "Net worth", value: loading ? "…" : worth ?? DASH, hint: held.length > 1 && !fx ? "Kept separate by currency" : "Across your accounts", href: "/banking", accent: true },
    { label: `Spent in ${new Date().toLocaleDateString(dateLocale(), { month: "long" })}`, value: loading ? "…" : data.spent === null ? DASH : formatMoney(data.spent, currency), hint: "All accounts", href: "/expenses", tint: "bg-surface" },
    { label: "Tasks due", value: loading ? "…" : data.tasksDue === null ? DASH : String(data.tasksDue), hint: data?.tasksToday ? `${data.tasksToday} today` : "Including overdue", href: "/tasks", tint: "bg-tint-mint" },
  ];

  return (
    <>
    <DesktopHome data={data} worth={worth} currency={currency} onRenewal={(u) => u.key === `s${next?.id}` && setSheet(true)} />
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-10 pt-6 sm:px-6 md:hidden">
      <header className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-container text-base font-bold text-on-container">{initials(name).charAt(0)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{greeting}</p>
          <h1 className="truncate text-xl font-bold">{name}</h1>
        </div>
        {!desktop && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface shadow-card"><NotificationCenter /></span>}
      </header>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className={`flex min-h-[132px] min-w-0 flex-col justify-between rounded-card p-3.5 shadow-card ${t.accent ? "bg-accent text-on-accent" : `${t.tint} text-fg`}`}>
            <span className="flex items-start justify-between gap-2">
              <span className="text-[13px] font-semibold">{t.label}</span>
              <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${t.accent ? "bg-on-accent text-accent" : "bg-surface-muted"}`}><ArrowUpRight size={16} /></span>
            </span>
            <span className="min-w-0">
              <span className={figure(t.value)}>{t.value}</span>
              <span className={`block truncate text-xs ${t.accent ? "" : "text-muted"}`}>{t.hint}</span>
            </span>
          </Link>
        ))}
        <button type="button" onClick={() => next && setSheet(true)} disabled={!next}
          className="flex min-h-[132px] min-w-0 flex-col justify-between rounded-card bg-tint-peach p-3.5 text-left text-fg shadow-card disabled:cursor-default">
          <span className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-semibold">Next renewal</span>
            {next && <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-muted"><ArrowUpRight size={16} /></span>}
          </span>
          <span className="min-w-0">
            <span className={figure(renewal)}>{renewal}</span>
            <span className="block truncate text-xs text-muted">{next ? next.name : "No active subscriptions"}</span>
          </span>
        </button>
      </section>

      <section aria-label="Due soon" className="grid grid-cols-3 rounded-card bg-surface py-3 shadow-card">
        {[
          ["Due today", data?.tasksToday],
          ["Bills this week", data?.billsThisWeek],
          ["Renewals", data?.renewalsThisWeek],
        ].map(([label, n], i) => (
          <div key={label as string} className={`flex flex-col items-center gap-0.5 px-1 ${i ? "border-l border-line" : ""}`}>
            <span className="text-xl font-extrabold tabular-nums">{loading ? "…" : n === null || n === undefined ? DASH : String(n)}</span>
            <span className="text-center text-xs text-muted">{label}</span>
          </div>
        ))}
      </section>

      <section aria-labelledby="keep-in-touch" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 id="keep-in-touch" className="text-lg font-bold">Keep in touch</h2>
          <Link href="/contacts" className="text-sm font-semibold text-accent">Contacts</Link>
        </div>
        {loading ? <p className="text-sm text-muted">…</p> : data.people === null ? (
          <p className="text-sm text-muted">Contacts couldn&apos;t load. Try again later.</p>
        ) : !data.people.length ? (
          <p className="text-sm text-muted">No birthdays in the next 30 days, and nobody you haven&apos;t talked to in 90.</p>
        ) : (
          <ul className="flex gap-3 overflow-x-auto pb-1">
            {data.people.map((p) => (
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
      </section>
    </div>
    {sheet && next && (
      <Sheet label={next.name} onClose={() => setSheet(false)}>
        <RenewalDetail sub={next} days={days ?? 0} />
      </Sheet>
    )}
    </>
  );
}

// Laptops (md and up): the overview in the web layout, under the top bar (components/TopBar.tsx). Net worth, this month's
// spending and income, six months of spending, recent transactions and what's due next. Phones keep the summary above.
function DesktopHome({ data, worth, currency, onRenewal }: { data: Data | null; worth: string | null; currency: string; onRenewal: (u: Upcoming) => void }) {
  const loading = data === null;
  const [today, setToday] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setToday(new Date().toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })), []);
  const money = (v: number | null | undefined) => (loading ? "…" : v === null || v === undefined ? DASH : formatMoney(v, currency));
  const trend = data?.trend ?? [];
  const top = Math.max(1, ...trend.map((t) => t.expense));
  const shown = trend.find((t) => t.month === picked) ?? trend[trend.length - 1];
  const monthName = (m: string, style: "short" | "long") => new Date(`${m}-01T00:00`).toLocaleDateString(dateLocale(), { month: style });
  const stats = [
    { label: "Spent", value: money(data?.spent), hint: "This month", href: "/expenses", icon: "expenses" as const },
    { label: "Income", value: money(data?.income), hint: "This month", href: "/expenses", icon: "receive" as const },
    { label: "Tasks due", value: loading ? "…" : data.tasksDue === null ? DASH : String(data.tasksDue), hint: data?.tasksToday ? `${data.tasksToday} today` : "Including overdue", href: "/tasks", icon: "tasks" as const },
  ];

  return (
    <div className="hidden flex-col gap-4 px-6 pb-8 pt-5 md:flex">
      <div>
        <h1 className="text-[30px] font-bold leading-tight">Overview</h1>
        <p className="mt-1 text-sm text-muted">Home <span aria-hidden="true">›</span> Overview{today && ` · ${today}`}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,250px)_minmax(0,1fr)]">
        <section aria-label="Net worth" className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
          <Link href="/banking" className="text-xs font-bold uppercase tracking-[0.06em] text-muted hover:text-fg">Net worth</Link>
          <span className="text-[28px] font-extrabold leading-tight tabular-nums [overflow-wrap:anywhere]">{loading ? "…" : worth ?? DASH}</span>
          <span className="text-sm text-muted">Across your accounts</span>
          {/* The add form; it also takes a bank statement (CSV or PDF) dropped on it. */}
          <div className="mt-auto grid grid-cols-2 gap-2">
            <Link href="/expenses?action=new" className="grid h-10 place-items-center whitespace-nowrap rounded-xl bg-fg px-2 text-[13px] font-bold text-[var(--bg)]">Add transaction</Link>
            <Link href="/expenses?action=new" className="grid h-10 place-items-center whitespace-nowrap rounded-xl border border-line px-2 text-[13px] font-bold">Import statement</Link>
          </div>
        </section>

        <div className="flex flex-col gap-3">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className="flex flex-1 items-center gap-3 rounded-card bg-surface px-4 py-3 shadow-card">
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><AppIcon name={s.icon} size={20} /></span>
              <span className="min-w-0">
                <span className="block text-xs text-muted">{s.label}</span>
                <span className="block text-lg font-extrabold tabular-nums [overflow-wrap:anywhere]">{s.value}</span>
                <span className="block text-xs text-muted">{s.hint}</span>
              </span>
            </Link>
          ))}
        </div>

        <figure className="flex min-h-[230px] flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
          <figcaption className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-sm text-muted">{shown ? `Spent in ${monthName(shown.month, "long")}` : "Spending"}</span>
              <span className="block text-2xl font-extrabold tabular-nums">{loading ? "…" : shown ? formatMoney(shown.expense, currency) : DASH}</span>
            </span>
            <Link href="/expenses" className="rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-bold">Reports</Link>
          </figcaption>
          {trend.length > 0 ? (
            <div className="grid flex-1 grid-cols-6 items-end gap-3" role="group" aria-label="Spending per month">
              {trend.map((t) => {
                const on = t.month === shown?.month;
                return (
                  <button key={t.month} type="button" onClick={() => setPicked(t.month)} aria-pressed={on}
                    aria-label={`${monthName(t.month, "long")}: ${formatMoney(t.expense, currency)}`}
                    className="flex h-full flex-col items-center justify-end gap-2">
                    <span className={`w-full max-w-[44px] rounded-b-sm rounded-t-lg ${on ? "bg-accent" : "bg-accent/20"}`} style={{ height: `${Math.max(6, (t.expense / top) * 100)}%` }} />
                    <span className={`text-xs ${on ? "font-bold" : "text-muted"}`}>{monthName(t.month, "short")}</span>
                  </button>
                );
              })}
            </div>
          ) : <p className="text-sm text-muted">{loading ? "…" : "No spending logged yet."}</p>}
        </figure>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="recent-tx" className="min-w-0 rounded-card bg-surface p-5 shadow-card">
          <div className="mb-2 flex items-center justify-between gap-3"><h2 id="recent-tx" className="text-base font-bold">Recent transactions</h2><Link href="/expenses" className="flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold">All transactions</Link></div>
          {loading ? <p className="text-sm text-muted">…</p> : !data.recent ? <p className="text-sm text-muted">Transactions couldn&apos;t load.</p> : !data.recent.length ? <p className="text-sm text-muted">No transactions yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="py-2 font-semibold">Description</th><th className="font-semibold">Category</th><th className="hidden font-semibold 2xl:table-cell">Account</th><th className="font-semibold">Date</th><th className="text-right font-semibold">Amount</th></tr></thead>
                <tbody>
                  {data.recent.map((t) => (
                    <tr key={t.id} className="border-t border-line">
                      <td className="max-w-[240px] py-2 pr-3 font-semibold"><span className="flex min-w-0 items-center gap-2.5"><MerchantAvatar name={t.merchant || t.description} fallback={t.description || t.merchant || ""} size={30} /><span className="truncate">{t.description || t.merchant || DASH}</span></span></td>
                      <td className="pr-3"><span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold">{t.category?.name ?? DASH}</span></td>
                      <td className="hidden max-w-[160px] truncate pr-3 text-muted 2xl:table-cell">{t.account?.name ?? DASH}</td>
                      <td className="whitespace-nowrap pr-3 text-muted">{new Date(t.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</td>
                      <td className={`whitespace-nowrap text-right font-bold tabular-nums ${t.type === "INCOME" ? "text-income" : t.type === "EXPENSE" ? "text-expense" : ""}`}>{t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{formatMoney(Number(t.amount), t.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="upcoming" className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 id="upcoming" className="text-base font-bold">Upcoming bills</h2>
            <Link href="/budget" aria-label="Add a bill in Budget" className="grid h-8 w-8 place-items-center rounded-lg border border-line"><AppIcon name="add" size={18} /></Link>
          </div>
          {loading ? <p className="text-sm text-muted">…</p> : !data.upcoming ? <p className="text-sm text-muted">Bills couldn&apos;t load.</p> : !data.upcoming.length ? <p className="text-sm text-muted">Nothing due. Bills and subscriptions are kept in Budget.</p> : data.upcoming.map((u) => {
            const dueToday = u.when.getTime() === startOfToday().getTime();
            return (
              <button key={u.key} data-search-id={u.key.slice(1)} data-search-open type="button" onClick={() => onRenewal(u)} className="flex flex-col gap-1.5 rounded-2xl border border-line p-3 text-left">
                <span className="flex items-center gap-2.5">
                  <MerchantAvatar name={u.name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{u.name}</span>
                    <span className="block text-xs text-muted">{u.when.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · {u.cycle === "bill" ? "bill" : u.cycle}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-muted" />
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold tabular-nums">{formatMoney(u.amount, u.currency)}</span>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${dueToday ? "bg-tint-peach" : "bg-surface-muted"}`}>{dueToday ? "Due today" : "Scheduled"}</span>
                </span>
              </button>
            );
          })}
          <Link href="/budget" className="mt-auto grid h-10 place-items-center rounded-xl bg-surface-muted text-sm font-bold">View all</Link>
        </section>
      </div>
    </div>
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
