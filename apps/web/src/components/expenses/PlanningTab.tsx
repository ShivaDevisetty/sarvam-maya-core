"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { expensesApi, formatMoney, signedMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import type { GoalDto } from "@/lib/expensesTypes";
import { affordByDate, goalReserve, obligationTotal, balanceWarnings, safeToSpend as calculateSafeToSpend, safeUntilPayday } from "@/lib/planningCore";
import { CADENCES, CADENCE_LABEL, isPaySchedule, nextPayday as paydayAfter, scheduleOf, setAside, type Cadence, type PaySchedule } from "@/lib/paySchedule";
import type { SalaryPlan } from "@/lib/planningPreferences";
import { goalPurchaseImpact, sinkingFundMonthlyNeed } from "@/lib/financeMath";
import { CashFlowForecastCard } from "./CashFlowForecastCard";
import { parseTripMetadata, type TripDto } from "@/lib/trips";
import { dateLocale } from "@/lib/displayState";

type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; paid: string; recurring: string };
type Subscription = { id: string; name: string; amount: number; currency: string; nextRenewal: string; nextBillingDate: string; active: string; billingCycle: string };

const dayKey = (date: Date) => date.toLocaleDateString("en-CA");
const addDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dayKey(date);
};

// A figure inside a Planning card: a flat tinted block, not a card of its own (no cards inside cards). On a tint the
// note keeps the text colour: no grey on colour.
function Stat({ title, value, note, tone = "", tint }: { title: string; value: string; note: string; tone?: string; tint?: string }) {
  return (
    <div className={`flex min-w-0 flex-col items-center rounded-2xl p-3.5 text-center ${tint ?? "bg-surface-muted"}`}>
      <span className="text-sm font-semibold">{title}</span>
      <span className={`my-1 text-xl font-semibold tabular-nums ${tone}`}>{value}</span>
      <span className={`text-xs ${tint ? "text-fg" : "text-muted"}`}>{note}</span>
    </div>
  );
}

// One line of the Safe until payday sum: a label (with its detail, cut short with the full text on hover) and the
// amount. The total line is a flat tinted block, like Stat.
function SumLine({ label, detail, value, tone = "", total = false }: { label: string; detail?: string; value: string; tone?: string; total?: boolean }) {
  return (
    <div className={`flex items-baseline gap-3 rounded-2xl px-3 py-2 ${total ? "bg-surface-muted font-semibold" : ""}`}>
      <dt className="min-w-0 flex-1">
        <span className="block">{label}</span>
        {detail && <span className="block truncate text-xs text-muted" title={detail}>{detail}</span>}
      </dt>
      <dd className={`shrink-0 tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

const planText = (schedule: PaySchedule, shares: Record<string, number | string>) => JSON.stringify([schedule.cadence, schedule.anchor, schedule.days, ["bills", "savings", "discretionary"].map((key) => Number(shares[key]))]);
const field = "mt-1 h-11 w-full rounded-card bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent";

export function PlanningTab({ currency, summary }: { currency: Currency; summary: CurrencySummary }) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [affordAmount, setAffordAmount] = useState("250");
  const [affordDate, setAffordDate] = useState(() => addDays(7));
  const [goalPurchase, setGoalPurchase] = useState("0");
  const [goalContribution, setGoalContribution] = useState("0");
  const [trips, setTrips] = useState<TripDto[]>([]);
  const [tripSpent, setTripSpent] = useState<Record<string, number>>({});
  // The schedule being typed: two days of the month, or a date (any payday, or the next one for no fixed day).
  const [cadence, setCadence] = useState<Cadence>("monthly");
  const [firstDay, setFirstDay] = useState("1");
  const [secondDay, setSecondDay] = useState("15");
  const [payDate, setPayDate] = useState("");
  const [allocation, setAllocation] = useState({ bills: "50", savings: "20", discretionary: "30" });
  const [salaryPlanId, setSalaryPlanId] = useState("main-salary");
  // Safe until payday reads the saved payday, not the field being typed, and waits for both loads (no flash of "set
  // your payday", and nothing date-dependent before mount).
  const [savedSchedule, setSavedSchedule] = useState<PaySchedule | null>(null);
  const [loaded, setLoaded] = useState({ records: false, plan: false });
  // What didn't load: a figure worked out without its bills or goals would say too much is safe to spend.
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/budget/scheduled", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/budget/subscriptions", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      expensesApi.goals().then(({ data }) => data ?? null),
      fetch("/api/trips", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/expenses/export?format=json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { transactions: [] })),
    ]).then(([scheduled, subs, savedGoals, savedTrips, exported]) => {
      setMissing(!scheduled || !subs || !savedGoals);
      setBills((scheduled ?? []) as Bill[]);
      setSubscriptions((subs ?? []) as Subscription[]);
      setGoals((savedGoals ?? []) as GoalDto[]);
      setTrips(savedTrips as TripDto[]);
      const spent: Record<string, number> = {};
      for (const transaction of (exported as { transactions?: Array<{ tags?: string[]; amount?: string | number; type?: string; currency?: string }> }).transactions ?? []) {
        if (transaction.type === "INCOME" || transaction.type === "TRANSFER") continue;
        for (const tag of transaction.tags ?? []) if (tag.toLowerCase().startsWith("trip:")) {
          const tripId = tag.slice(5);
          const key = `${tripId}:${transaction.currency ?? ""}`;
          spent[key] = (spent[key] ?? 0) + Number(transaction.amount ?? 0);
        }
      }
      setTripSpent(Object.fromEntries(Object.entries(spent).map(([id, amount]) => [id, Number(amount.toFixed(2))])));
    }).catch(() => {
      setMissing(true);
      setBills([]);
      setSubscriptions([]);
      setGoals([]);
    }).finally(() => setLoaded((state) => ({ ...state, records: true })));
  }, []);

  const obligations = useMemo(() => {
    const today = dayKey(new Date());
    return [
      ...bills.filter((bill) => bill.paid !== "true").map((bill) => ({ name: bill.name, amount: bill.amount, currency: bill.currency, date: bill.dueDate })),
      ...subscriptions.filter((sub) => sub.active === "true").map((sub) => ({ name: sub.name, amount: sub.amount, currency: sub.currency, date: sub.nextRenewal })),
    ].filter((row) => row.currency === currency && row.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  }, [bills, currency, subscriptions]);

  // The plan as saved, in every field.
  const version = useRef(0);
  const [planFailed, setPlanFailed] = useState(false); // not loaded: a save now could make a second plan beside it
  const [savedPlan, setSavedPlan] = useState(""); // what's saved, as the fields hold it
  const showPlan = (plan: SalaryPlan) => {
    const schedule = scheduleOf(plan);
    version.current = plan.version ?? 0;
    setSavedSchedule(schedule);
    setCadence(schedule.cadence);
    if (schedule.days[0]) setFirstDay(String(schedule.days[0]));
    if (schedule.days[1]) setSecondDay(String(schedule.days[1]));
    if (schedule.anchor) setPayDate(schedule.anchor);
    setSavedPlan(planText(schedule, plan.allocations));
    setSalaryPlanId(plan.id);
    setAllocation({ bills: String(plan.allocations.bills), savings: String(plan.allocations.savings), discretionary: String(plan.allocations.discretionary) });
  };
  useEffect(() => {
    void fetch("/api/finance/planning", { cache: "no-store" })
      .then((response) => { if (!response.ok) throw new Error("plan"); return response.json(); })
      .then((saved) => {
        const plan = saved?.salaryPlans?.find((item: { active?: boolean }) => item.active) ?? saved?.salaryPlans?.[0];
        if (plan) showPlan(plan);
      })
      .catch(() => setPlanFailed(true))
      .finally(() => setLoaded((state) => ({ ...state, plan: true })));
  }, []);

  const [planNote, setPlanNote] = useState("");
  const allocationTotal = Object.values(allocation).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const typed = (kind: Cadence): PaySchedule => ({
    cadence: kind,
    anchor: kind === "monthly" || kind === "twice-monthly" ? null : payDate,
    days: kind === "monthly" ? [Number(firstDay)] : kind === "twice-monthly" ? [Number(firstDay), Number(secondDay)].sort((a, b) => a - b) : [],
  });
  // Saved with its button, one save at a time, the fields off meanwhile. It's made from the version that was loaded: the
  // server refuses it when the plan has moved on (another tab or device, or a save whose answer was lost), and the plan as
  // saved is shown instead. Old apps read `payday`, a day from 1 to 28.
  const [savingPlan, setSavingPlan] = useState(false);
  const typedSchedule = typed(cadence);
  const planReady = loaded.plan && !planFailed && isPaySchedule(typedSchedule) && allocationTotal === 100;
  const unsaved = loaded.plan && !planFailed && planText(typedSchedule, allocation) !== savedPlan;
  // Beside the button: what's stopping it, else what happened, else whether the fields have changed since.
  const planStatus = planFailed ? "Your plan didn't load. Reload the page to see and change it."
    : savingPlan ? "Saving…"
    : !isPaySchedule(typedSchedule) ? (cadence === "twice-monthly" ? "Enter two different days from 1 to 31." : cadence === "monthly" ? "Enter a day from 1 to 31." : "Choose a date.")
    : allocationTotal !== 100 ? "The shares must add up to 100%."
    : planNote && planNote !== "Saved" ? planNote
    : unsaved ? (savedPlan || planNote ? "Not saved yet." : "") : planNote;
  const saveSalaryPlan = async () => {
    const schedule = typedSchedule;
    if (savingPlan || !planReady || !isPaySchedule(schedule)) return;
    setSavingPlan(true);
    setPlanNote("");
    const payday = Math.min(28, schedule.days[0] ?? Number(schedule.anchor!.slice(8)));
    const plan = { id: salaryPlanId, name: "Main salary", payday, schedule, allocations: Object.fromEntries(Object.entries(allocation).map(([key, value]) => [key, Number(value)])), active: true };
    const response = await fetch("/api/finance/planning", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...plan, base: version.current }), signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const answer = await response?.json().catch(() => null);
    setSavingPlan(false);
    if (response?.ok && answer) { showPlan(answer); return setPlanNote("Saved"); }
    if (response?.status === 409 && answer?.plan) showPlan(answer.plan);
    if (response?.status === 409 && answer && !answer.plan) {
      version.current = 0;
      setSavedSchedule(null);
      setSavedPlan("");
      return setPlanNote("Your plan was deleted meanwhile. Press Save plan to make it again.");
    }
    setPlanNote(response && answer?.error ? answer.error : response && !response.ok ? "Couldn't save the plan. Try again." : "The connection was lost, so this may or may not be saved. Press Save plan again: if it was, you'll see the plan as saved.");
  };
  const typedPayday = isPaySchedule(typedSchedule) ? paydayAfter(typedSchedule, dayKey(new Date())) : null;
  const untilPayday = loaded.records && loaded.plan && !missing ? safeUntilPayday({
    today: dayKey(new Date()),
    payday: savedSchedule ? paydayAfter(savedSchedule, dayKey(new Date())) : null,
    accounts: summary.accounts,
    bills: bills.filter((bill) => bill.currency === currency).map((bill) => ({ name: bill.name, amount: bill.amount, dueDate: bill.dueDate, paid: bill.paid === "true", recurring: bill.recurring === "true" })),
    subscriptions: subscriptions.filter((sub) => sub.currency === currency).map((sub) => ({ name: sub.name, amount: sub.amount, nextRenewal: sub.nextRenewal || sub.nextBillingDate, billingCycle: sub.billingCycle, active: sub.active === "true" })),
    goals: goals.filter((goal) => goal.currency === currency).map((goal) => ({ name: goal.name, accountId: goal.accountId, saved: goal.saved })),
  }) : null;
  const shortDate = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString(dateLocale(), { weekday: "short", month: "short", day: "numeric" });
  const warnings = loaded.records && loaded.plan ? balanceWarnings(dayKey(new Date()), summary.accounts) : [];
  const setAsides = savedSchedule ? goals.filter((goal) => goal.currency === currency && goal.targetDate).map((goal) => ({ goal, ...setAside(Math.round(Number(goal.targetAmount) * 100), Math.round(goal.saved * 100), goal.targetDate!.slice(0, 10), dayKey(new Date()), savedSchedule) })).filter((row) => row.leftMinor > 0) : [];
  const tripBudgets = trips.filter((trip) => trip.status === "planned").map((trip) => ({ trip, envelope: parseTripMetadata(trip.notes).envelope })).filter(({ envelope }) => envelope.targetBudget != null && (envelope.currency ?? "USD") === currency);

  const monthlyIncome = useMemo(() => {
    if (!summary.trend.length) return summary.totals.income;
    return summary.trend.reduce((total, row) => total + row.income, 0) / summary.trend.length;
  }, [summary.totals.income, summary.trend]);
  const monthlySpend = summary.average.average || summary.totals.expense;
  const currentBalance = summary.accounts.filter((account) => !account.archived).reduce((total, account) => total + account.balance, 0);
  const todayStart = Date.parse(`${dayKey(new Date())}T00:00:00`);
  const obligationRows = obligations.map((row) => ({ amount: row.amount, daysFromToday: Math.round((Date.parse(`${row.date.slice(0, 10)}T00:00:00`) - todayStart) / 86400000) }));
  const obligations7 = obligationTotal(obligationRows, 7);
  const obligations30 = obligationTotal(obligationRows, 30);
  const safeAmount = calculateSafeToSpend(currentBalance, monthlyIncome, monthlySpend, obligations7);
  // Can I afford it (#6): by the chosen date, counting what falls due before then. At most 31 days ahead: the
  // obligations list holds each bill's and renewal's next date only, so a later date would miss the repeats.
  const affordDays = Math.min(31, Math.round((Date.parse(`${affordDate}T00:00:00`) - todayStart) / 86400000));
  const afford = affordByDate(currentBalance, monthlyIncome, monthlySpend, obligationRows, Number(affordAmount) || 0, Number.isFinite(affordDays) ? affordDays : 7);
  const { affordable, remaining } = afford;
  const reserve = goalReserve(goals.filter((goal) => goal.currency === currency).map((goal) => ({ targetAmount: Number(goal.targetAmount), saved: goal.saved })));
  const primaryGoal = goals.find((goal) => goal.currency === currency);
  const goalImpact = primaryGoal ? goalPurchaseImpact({
    targetMinor: Number(primaryGoal.targetAmount) * 100,
    savedMinor: primaryGoal.saved * 100,
    purchaseMinor: (Number(goalPurchase) || 0) * 100,
    monthlyContributionMinor: (Number(goalContribution) || 0) * 100,
    targetDate: primaryGoal.targetDate,
    today: dayKey(new Date()),
  }) : null;
  const sinkingFund = primaryGoal?.targetDate ? sinkingFundMonthlyNeed(Number(primaryGoal.targetAmount) * 100, primaryGoal.saved * 100, primaryGoal.targetDate.slice(0, 10), dayKey(new Date())) : null;

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Planning and forecasts" className="rounded-card bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent">Planning &amp; Forecasts</p>
            <h2 className="mt-1 text-xl font-semibold">Make the next decision with the money you already track</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">These projections use your Cashflow accounts, recurring bills, subscriptions and existing goals. They do not create a second balance or transaction store.</p>
          </div>
          <span className="rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container">{obligations.length} known obligations</span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Stat title="Safe to spend · 7 days" value={formatMoney(safeAmount, currency)} note="After known obligations" tone="text-income" tint="bg-tint-mint" />
          <Stat title="Due · 30 days" value={formatMoney(obligations30, currency)} note={`${obligations.filter((row) => row.date <= addDays(30)).length} bills and renewals`} tone="text-expense" tint="bg-tint-peach" />
          <Stat title="Goal reserve" value={formatMoney(reserve, currency)} note="Remaining across goals" />
        </div>
      </section>

      <section aria-label="Safe until payday" className="rounded-card bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Safe until payday</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">Today&apos;s balance in your everyday {currency} accounts, less what&apos;s due up to and including payday and the goal money those accounts hold. Your pay isn&apos;t counted.</p>
          </div>
          {untilPayday && <span className="rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container">Payday {shortDate(untilPayday.payday)} · {untilPayday.days} day{untilPayday.days === 1 ? "" : "s"}</span>}
        </div>
        {!(loaded.records && loaded.plan) ? <p className="mt-4 text-sm text-muted">Working it out…</p>
          : missing ? <p role="alert" className="mt-4 rounded-2xl bg-tint-peach p-4 text-sm">Your bills, subscriptions or goals didn&apos;t load, so there&apos;s no figure: without them it would say too much. Reload to try again.</p>
          : !untilPayday ? <p className="mt-4 rounded-2xl bg-surface-muted p-4 text-sm">{savedSchedule?.cadence === "irregular" ? "Your last typed payday has passed. Enter the next one under Salary allocation below." : "Set your payday under Salary allocation below to see what's safe to spend until then."}</p>
          : (
            <>
              <div className={`mt-4 rounded-2xl p-4 ${untilPayday.shortfall ? "bg-tint-peach" : "bg-tint-mint"}`}>
                <p className="text-sm font-semibold">{untilPayday.shortfall ? "Short before payday" : "Safe to spend until payday"}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatMoney(Math.abs(untilPayday.safe), currency)}{untilPayday.shortfall ? " short" : ""}</p>
                <p className="mt-1 text-xs">{untilPayday.shortfall ? "What's due by payday is more than these accounts hold after goal money." : "A planning figure, not a hold on your money: it changes as you add transactions."}</p>
              </div>
              {warnings.length > 0 && (
                <ul aria-label="Check these balances" className="mt-3 flex flex-col gap-1 rounded-2xl bg-tint-yellow p-3 text-sm">
                  {warnings.map((warning) => (
                    <li key={warning.kind}>{warning.kind === "none" ? `You have no debit, savings or cash account in ${currency}, so the balance is zero.`
                      : warning.kind === "empty" ? `${warning.names.join(", ")}: no balance and no transactions yet. Add an opening balance if there's money there.`
                      : `${warning.names.join(", ")}: nothing recorded for ${warning.days} days, so the balance may be out of date. Import a statement or reconcile it.`}</li>
                  ))}
                </ul>
              )}
              <dl className="mt-3 flex flex-col gap-1 text-sm">
                <SumLine label={`Balance · ${untilPayday.accounts.length} account${untilPayday.accounts.length === 1 ? "" : "s"}`} detail={untilPayday.accounts.map((account) => account.name).join(", ") || "No debit, savings or cash account in this currency"} value={signedMoney(untilPayday.balance, currency)} />
                <SumLine label="Less due by payday" detail={untilPayday.due.length === 1 ? "1 bill or renewal" : `${untilPayday.due.length} bills and renewals`} value={`− ${formatMoney(untilPayday.dueTotal, currency)}`} tone="text-expense" />
                <SumLine label="Less goal money in these accounts" detail={untilPayday.reserves.map((goal) => goal.name).join(", ") || "None"} value={`− ${formatMoney(untilPayday.reserveTotal, currency)}`} />
                <SumLine label="Safe to spend" value={signedMoney(untilPayday.safe, currency)} tone={untilPayday.shortfall ? "text-expense" : "text-income"} total />
              </dl>
              {untilPayday.due.length > 0 && (
                <ul aria-label="Due by payday" className="mt-3 flex flex-col gap-2">
                  {untilPayday.due.slice(0, 6).map((row, i) => (
                    <li key={`${i}-${row.name}-${row.date}`} className="flex items-center gap-3 rounded-2xl bg-surface-muted px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate" title={row.name}>{row.name}</span>
                      <span className={`shrink-0 text-xs ${row.overdue ? "font-semibold text-expense" : "text-muted"}`}>{row.overdue ? "Overdue" : row.kind === "renewal" ? "Renewal" : "Bill"} · {shortDate(row.date)}</span>
                      <strong className="shrink-0 tabular-nums">{formatMoney(row.amount, currency)}</strong>
                    </li>
                  ))}
                  {untilPayday.due.length > 6 && <li className="px-3 text-xs text-muted">and {untilPayday.due.length - 6} more</li>}
                </ul>
              )}
              <p className="mt-3 text-xs text-muted">
                Subscriptions repeat by their cycle and repeating bills monthly; any other bill counts once. A paid bill is already in the balance. Loan EMIs count when they&apos;re entered as scheduled bills. Credit cards, loans and investments aren&apos;t in the balance.
                {untilPayday.goalsWithoutAccount > 0 && ` ${untilPayday.goalsWithoutAccount} goal${untilPayday.goalsWithoutAccount === 1 ? " isn't" : "s aren't"} tied to an account, so ${untilPayday.goalsWithoutAccount === 1 ? "it takes" : "they take"} nothing off.`}
              </p>
            </>
          )}
      </section>

      <section aria-label="Can I afford it" className="rounded-card bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Can I afford it?</h2>
            <p className="mt-1 text-sm text-muted">A planning check against what&apos;s safe to spend by that date, after the bills and renewals due before it, up to a month ahead. Not a promise or an account hold.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold">By
            <input type="date" aria-label="Purchase date" value={affordDate} min={addDays(0)} max={addDays(31)} onChange={(event) => setAffordDate(event.target.value || addDays(7))} className="h-11 rounded-card bg-surface-muted px-3 text-sm outline-none focus:ring-2 focus:ring-accent" />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">Amount
            <input aria-label="Purchase amount" inputMode="decimal" value={affordAmount} onChange={(event) => setAffordAmount(event.target.value)} className="h-11 w-28 rounded-card bg-surface-muted px-3 text-right tabular-nums outline-none focus:ring-2 focus:ring-accent" />
          </label>
          </div>
        </div>
        <div className={`mt-4 rounded-2xl p-4 ${affordable ? "bg-tint-mint" : "bg-tint-peach"}`}>
          <p className="text-sm font-semibold">{affordable ? "Yes, it fits the current plan" : "Not yet — it would use protected money"}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatMoney(Math.abs(remaining), currency)} {affordable ? "left" : "over plan"}</p>
          <p className="mt-1 text-xs">Safe by then {formatMoney(afford.safe, currency)} · due before then {formatMoney(afford.obligations, currency)} · {afford.horizon} day{afford.horizon === 1 ? "" : "s"}</p>
        </div>
      </section>

      <section aria-label="Salary allocation" className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-lg font-semibold">Salary allocation</h2>
          <p className="mt-1 text-sm text-muted">A planning rule only; it does not execute transfers or alter Cashflow.</p>
          <fieldset disabled={savingPlan || !loaded.plan || planFailed} className="min-w-0">
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">You&apos;re paid
              <select aria-label="How often you're paid" value={cadence} onChange={(event) => { const next = event.target.value as Cadence; setCadence(next); setPlanNote(""); }} className={field}>
                {CADENCES.map((kind) => <option key={kind} value={kind}>{CADENCE_LABEL[kind]}</option>)}
              </select>
            </label>
            {cadence === "monthly" || cadence === "twice-monthly" ? (
              <div className="flex gap-3">
                <label className="flex-1 text-sm font-semibold">{cadence === "monthly" ? "Day of the month (1–31)" : "First day (1–31)"}<input aria-label={cadence === "monthly" ? "Payday" : "First payday"} inputMode="numeric" value={firstDay} onChange={(event) => setFirstDay(event.target.value)} className={field} /></label>
                {cadence === "twice-monthly" && <label className="flex-1 text-sm font-semibold">Second day (1–31)<input aria-label="Second payday" inputMode="numeric" value={secondDay} onChange={(event) => setSecondDay(event.target.value)} className={field} /></label>}
              </div>
            ) : (
              <label className="text-sm font-semibold">{cadence === "irregular" ? "Your next payday" : "Any one of your paydays"}
                <input type="date" aria-label={cadence === "irregular" ? "Next payday" : "A payday"} value={payDate} onChange={(event) => setPayDate(event.target.value)} className={field} />
              </label>
            )}
            <div className="rounded-2xl bg-surface-muted p-3 sm:col-span-2"><p className="text-xs text-muted">Next payday</p><p className="text-lg font-semibold">{typedPayday ? shortDate(typedPayday) : "Not known yet"}</p>{cadence === "irregular" ? <p className="text-xs text-muted">Type it again after each one: it&apos;s never guessed.</p> : (cadence === "monthly" || cadence === "twice-monthly") && <p className="text-xs text-muted">A day a month doesn&apos;t have falls on its last day.</p>}</div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {(["bills", "savings", "discretionary"] as const).map((key) => <label key={key} className="text-sm font-semibold capitalize">{key}<input aria-label={`${key} allocation`} inputMode="numeric" value={allocation[key]} onChange={(event) => setAllocation((current) => ({ ...current, [key]: event.target.value }))} className="mt-1 h-10 w-full rounded-card bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent" /><span className="text-xs font-normal text-muted">%</span></label>)}
          </div>
          </fieldset>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void saveSalaryPlan()} aria-disabled={savingPlan || !planReady} className="min-h-11 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent aria-disabled:opacity-50">{savingPlan ? "Saving…" : "Save plan"}</button>
            <p role="status" className="min-w-0 flex-1 text-sm">{planStatus}</p>
          </div>
          {setAsides.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold">Set aside from each payday</h3>
              <ul aria-label="Set aside from each payday" className="mt-2 flex flex-col gap-2">
                {setAsides.map(({ goal, perPaydayMinor, paydays, leftMinor }) => (
                  <li key={goal.id} className="flex flex-wrap items-baseline gap-x-3 rounded-2xl bg-surface-muted px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate" title={goal.name}>{goal.name}</span>
                    <strong className="tabular-nums">{perPaydayMinor === null ? formatMoney(leftMinor / 100, currency) : formatMoney(perPaydayMinor / 100, currency)}</strong>
                    <span className="w-full text-xs text-muted">{perPaydayMinor === null ? `still to find: no payday is known before ${shortDate(goal.targetDate!.slice(0, 10))}` : `${paydays} payday${paydays === 1 ? "" : "s"} before ${shortDate(goal.targetDate!.slice(0, 10))}`}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">What&apos;s left of each dated goal, shared over the paydays before its date. Nothing is moved or held.</p>
            </div>
          )}
          <p className={`mt-2 text-xs ${allocationTotal === 100 ? "text-income" : "text-expense"}`}>{allocationTotal}% allocated{allocationTotal === 100 ? "" : " · adjust to total 100%"}</p>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <Stat title="Income" value={formatMoney(monthlyIncome, currency)} note="Observed average" />
            <Stat title="Spending" value={formatMoney(monthlySpend, currency)} note="Observed average" />
            <Stat title="Commitments" value={formatMoney(obligations30, currency)} note="Next 30 days" tone="text-expense" />
          </div>
        </div>
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-lg font-semibold">Future obligations</h2>
          <p className="mt-1 text-sm text-muted">Existing scheduled bills and active subscriptions, ordered by date.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {obligations.slice(0, 5).map((row, i) => <li key={`${i}-${row.name}-${row.date}`} className="flex items-center gap-3 rounded-2xl bg-surface-muted px-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate">{row.name}</span><span className="text-muted">{new Date(`${row.date.slice(0, 10)}T00:00:00`).toLocaleDateString(dateLocale(), { month: "short", day: "numeric" })}</span><strong className="tabular-nums">{formatMoney(row.amount, currency)}</strong></li>)}
            {!obligations.length && <li className="text-sm text-muted">No future bills or renewals are recorded.</li>}
          </ul>
        </div>
      </section>

      <section aria-label="Trip budgets and sinking funds" className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-lg font-semibold">Trip budgets</h2>
          <p className="mt-1 text-sm text-muted">Reads the existing Trips envelope metadata and never copies tagged transactions.</p>
          {tripBudgets.length ? <ul className="mt-3 flex flex-col gap-2">{tripBudgets.slice(0, 4).map(({ trip, envelope }) => { const planned = envelope.targetBudget ?? 0; const actual = tripSpent[`${trip.id}:${currency}`] ?? 0; const remaining = planned - actual; return <li key={trip.id} className="rounded-2xl bg-surface-muted px-3 py-2 text-sm"><div className="flex items-center gap-3"><span className="min-w-0 flex-1 truncate">{trip.title}</span><strong className="tabular-nums">{formatMoney(planned, currency)}</strong></div><div className="mt-1 flex justify-between text-xs text-muted"><span>Actual {formatMoney(actual, currency)}</span><span className={remaining < 0 ? "text-expense" : "text-income"}>{remaining < 0 ? `${formatMoney(Math.abs(remaining), currency)} over` : `${formatMoney(remaining, currency)} left`}</span></div></li>; })}</ul> : <p className="mt-3 text-sm text-muted">No planned trip has a {currency} envelope yet. Add one from the existing Trips view.</p>}
        </div>
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-lg font-semibold">Annual &amp; festival funds</h2>
          <p className="mt-1 text-sm text-muted">Existing dated goals are treated as sinking funds; no duplicate balance is created.</p>
          {goals.filter((goal) => goal.currency === currency && goal.targetDate).length ? <ul className="mt-3 flex flex-col gap-2">{goals.filter((goal) => goal.currency === currency && goal.targetDate).slice(0, 4).map((goal) => { const need = sinkingFundMonthlyNeed(Number(goal.targetAmount) * 100, goal.saved * 100, goal.targetDate!.slice(0, 10), dayKey(new Date())); return <li key={goal.id} className="flex items-center gap-3 rounded-2xl bg-surface-muted px-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate">{goal.name}</span><span className="text-muted">{goal.targetDate!.slice(0, 10)}</span><strong className="tabular-nums">{formatMoney(need.monthlyMinor / 100, currency)}/mo</strong></li>; })}</ul> : <p className="mt-3 text-sm text-muted">Add a dated goal in Cashflow › Goals to plan an annual or festival reserve.</p>}
        </div>
      </section>

      <section aria-label="Goal purchase impact" className="rounded-card bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Purchase impact on a goal</h2>
            <p className="mt-1 text-sm text-muted">Uses the first goal in this currency. The delay is estimated only from your manual monthly contribution.</p>
          </div>
          {primaryGoal && <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-muted">{primaryGoal.name}</span>}
        </div>
        {!primaryGoal ? <p className="mt-4 text-sm text-muted">Add a goal in Cashflow › Goals to model its impact.</p> : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Purchase from goal<input aria-label="Goal purchase amount" inputMode="decimal" value={goalPurchase} onChange={(event) => setGoalPurchase(event.target.value)} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3 tabular-nums outline-none focus:ring-2 focus:ring-accent" /></label>
              <label className="text-sm font-semibold">Monthly contribution<input aria-label="Goal monthly contribution" inputMode="decimal" value={goalContribution} onChange={(event) => setGoalContribution(event.target.value)} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3 tabular-nums outline-none focus:ring-2 focus:ring-accent" /></label>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Stat title="Goal remaining" value={formatMoney(goalImpact!.afterPurchaseMinor / 100, currency)} note="After this purchase" />
              <Stat title="Estimated delay" value={goalImpact!.delayMonths === null ? "Needs input" : `${goalImpact!.delayMonths} month${goalImpact!.delayMonths === 1 ? "" : "s"}`} note={goalImpact!.reason ?? "Based on contribution"} tone={goalImpact!.delayMonths ? "text-expense" : "text-income"} />
              <Stat title="Sinking-fund need" value={sinkingFund ? formatMoney(sinkingFund.monthlyMinor / 100, currency) : "No target date"} note={sinkingFund ? "Per month to target date" : "Add a goal target date"} />
            </div>
          </>
        )}
      </section>

      <CashFlowForecastCard currency={currency} summary={summary} />
      <p className="px-1 text-xs text-muted">Baseline forecast above uses historical income and spending averages. The Planning cards above separately subtract known scheduled obligations; neither projection reserves money or changes your records.</p>
    </div>
  );
}
