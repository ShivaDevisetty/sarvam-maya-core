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

// Home (admin only, (dashboard)/dashboard/page.tsx): a 2x2 summary of the modules the day starts with, a strip of what's
// due, and the people to get back in touch with. Everything comes from the modules' own routes, which check the role and
// scope to the data owner; a section that fails or isn't allowed shows a dash instead of a zero.

type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; active: string; notes: string };
type Bill = { dueDate: string; paid: string };
type Task = { title: string; dueDate: string | null; completed: boolean };
type Contact = { id: string; name: string; birthday?: string | null; lastContacted?: string | null };
type Data = {
  savings: SavingsInfo | null; spent: number | null; tasksDue: number | null; tasksToday: number | null;
  next: Sub | null | undefined; billsThisWeek: number | null; people: { id: string; name: string; why: string; badge: string }[] | null;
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
  const [savings, summary, tasks, subs, bills, contacts] = await Promise.all([
    loadSavings(),
    json<{ currencies: Record<string, { totals: { expense: number } }> }>(`/api/expenses/summary?currency=${encodeURIComponent(currency)}`),
    json<Task[]>("/api/tasks?view=planned"),
    json<Sub[]>("/api/budget/subscriptions"),
    json<Bill[]>("/api/budget/scheduled"),
    json<Contact[]>("/api/contacts"),
  ]);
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
    spent: summary?.currencies?.[currency]?.totals.expense ?? null,
    tasksDue: open ? open.filter((t) => new Date(t.dueDate!).getTime() < endOfToday).length : null,
    tasksToday: open ? open.filter((t) => { const d = new Date(t.dueDate!).getTime(); return d >= today.getTime() && d < endOfToday; }).length : null,
    next: subs ? upcoming?.[0] ?? null : undefined,
    billsThisWeek: bills ? bills.filter((b) => b.paid !== "true" && b.dueDate && localDay(b.dueDate) >= today && localDay(b.dueDate).getTime() < today.getTime() + 7 * DAY).length : null,
    people,
  };
}

export function HomeBento({ name }: { name: string }) {
  const display = useDisplay();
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-10 pt-6 sm:px-6">
      <header className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-container text-base font-bold text-on-container">{initials(name)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{greeting}</p>
          <h1 className="truncate text-xl font-bold">{name}</h1>
        </div>
        <Link href="/dashboard?video=1" className="flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold shadow-card">
          <AppIcon name="image" size={18} /> Videos
        </Link>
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
          ["Birthdays soon", data?.people ? data.people.filter((p) => p.why.startsWith("Birthday")).length : null],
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

      {sheet && next && (
        <Sheet label={next.name} onClose={() => setSheet(false)}>
          <RenewalDetail sub={next} days={days ?? 0} />
        </Sheet>
      )}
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
