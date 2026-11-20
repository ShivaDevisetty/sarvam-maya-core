"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, Bell, Calendar, CalendarCheck, CalendarClock, CheckCircle2, ChevronRight, Download, Eye, Filter, HandCoins, Landmark,
  Plus, Receipt, RefreshCw, Repeat, Sparkles, Upload, X,
} from "@/components/icons/lucide";
import { MacToggle } from "@/components/settings/MacControls";
import { BatchCsvImportModal } from "@/components/expenses/BatchCsvImportModal";
import { useDisplay } from "@/components/DisplayProvider";
import { formatMoney } from "@/lib/expensesClient";
import { dateLocale } from "@/lib/displayState";
import type { AccountDto, CategoryDto } from "@/lib/expensesTypes";
import { billDue, dayKey, expenseDay, nextDate, subscriptionDue, type AutoPayPrefs, type PaidDate } from "@/lib/autoPay";
import { SPLIT_MODES, splitMinor, toMinor, type SplitMode } from "@/lib/splitBill";

// Settings › Modules › Cashflow: everything Cashflow lets you set, in Settings' panel style. Bill Splitter
// (/api/expenses/split), statement import with its template, Auto Pay (account settings run by the daily job;
// lib/autoPay.ts), links into Cashflow's accounts and categories, and the sample data. It was Settings › More from
// 2026-11-19 until 2026-11-20; More's CSV export is now in Data & Storage (ExportCsvRows below).
export type AutoPaySettings = { autoPay: boolean; autoPayRepeating: boolean; autoPaySubscriptions: boolean; autoPayOneOff: boolean; autoPayDate: string; autoPayAccountId: string | null; autoPaySince?: string | null };
type Screen = "main" | "split" | "tomorrow";
type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; recurring: string; paid: string };
type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; nextBillingDate: string; autoRenew: string; active: string };

// Today in this browser's own time zone (YYYY-MM-DD), and a day key shown in the account's date format.
const localDay = (d: Date) => d.toLocaleDateString("en-CA");
const showDay = (key: string) => new Date(`${key}T00:00:00.000Z`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const EXPORTS: [string, string, string][] = [
  ["Cashflow", "Transactions, with category and account", "/api/expenses/export?format=csv"],
  ["To-Do", "Tasks, lists and due dates", "/api/export/csv?module=todo"],
  ["Fitness", "Weigh-ins and measurements", "/api/export/csv?module=fitness"],
  ["Travel", "Places and trips", "/api/export/csv?module=travel"],
  ["My IDs", "Documents and expiry dates, without their numbers", "/api/export/csv?module=ids"],
];
const MODE_LABEL: Record<SplitMode, string> = { equal: "Equally", amount: "By amount", share: "By share" };
const SELECT = "max-w-[12rem] rounded-full bg-container/60 px-3.5 py-2 text-sm text-fg";

function Row({ icon: Icon, title, sub, right, onClick, indent }: { icon: typeof Receipt; title: React.ReactNode; sub?: string; right?: React.ReactNode; onClick?: () => void; indent?: boolean }) {
  const body = (
    <>
      <Icon size={26} className="shrink-0 text-fg/75" />
      <span className="min-w-0 flex-1">
        <span className={`block font-bold text-fg ${indent ? "text-[15px]" : "text-base"}`}>{title}</span>
        {sub && <span className="mt-0.5 block text-[13px] text-muted">{sub}</span>}
      </span>
      {right ?? (onClick && <ChevronRight size={22} className="shrink-0 text-fg/60" />)}
    </>
  );
  const cls = `flex w-full items-center gap-5 py-3.5 pr-6 text-left sm:pr-10 ${indent ? "pl-14 sm:pl-20" : "pl-5 sm:pl-10"}`;
  return onClick
    ? <button type="button" onClick={onClick} className={`${cls} transition-colors hover:bg-container/30`}>{body}</button>
    : <div className={cls}>{body}</div>;
}
const Heading = ({ children }: { children: React.ReactNode }) => <p className="pb-1 pl-5 pt-4 text-sm font-bold text-accent sm:pl-[5.25rem]">{children}</p>;
function Bar({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="relative bg-container/60 px-14 py-4 text-center">
      {onBack && <button type="button" onClick={onBack} aria-label="Back" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full hover:bg-container"><ArrowLeft size={20} /></button>}
      <h3 className="text-2xl font-bold text-fg">{title}</h3>
    </div>
  );
}

export function CashflowSettings({ initial, onSaved, onBack }: { initial: AutoPaySettings; onSaved: () => void; onBack: () => void }) {
  useDisplay(); // money follows the account's display settings
  const [screen, setScreen] = useState<Screen>("main");
  const [prefs, setPrefs] = useState(initial);
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [error, setError] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [sample, setSample] = useState<boolean | null>(null); // Cashflow's demo data is in, or not, or unknown
  const [sampleBusy, setSampleBusy] = useState(false);

  useEffect(() => {
    fetch("/api/expenses/accounts").then((r) => (r.ok ? r.json() : [])).then((rows: AccountDto[]) => setAccounts(rows.filter((a) => !a.archived))).catch(() => setAccounts([]));
    fetch("/api/expenses/sample").then((r) => (r.ok ? r.json() : null)).then((d) => setSample(d ? Boolean(d.on) : null)).catch(() => setSample(null));
  }, []);

  // Load or clear the demo transactions, as Cashflow's header does.
  async function toggleSample() {
    if (sample && !window.confirm("Clear the sample data? Your own records stay, except: transactions you added to the sample accounts go with them, ones you filed under a sample category lose that category, and a budget of yours made only of sample categories is removed.")) return;
    setSampleBusy(true);
    const res = await fetch("/api/expenses/sample", sample
      ? { method: "DELETE" }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ today: localDay(new Date()) }) }).catch(() => null);
    setSampleBusy(false);
    if (res?.ok) setSample(Boolean((await res.json()).on));
    else setNotice((await res?.json().catch(() => null))?.error ?? "Couldn't change the sample data. Try again.");
  }

  // Each Auto Pay change saves at once, as Cashew's switches did; a refused one is put back.
  async function save(patch: Partial<AutoPaySettings>) {
    const before = prefs;
    const send = { ...patch };
    if (patch.autoPay && !accounts.some((a) => a.id === prefs.autoPayAccountId) && accounts[0]) send.autoPayAccountId = accounts[0].id;
    setPrefs({ ...prefs, ...send });
    setError("");
    const res = await fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(send) }).catch(() => null);
    if (!res?.ok) {
      setPrefs(before);
      setError((await res?.json().catch(() => null))?.error ?? "Couldn't save that. Try again.");
    } else onSaved();
  }

  if (screen === "split") return <Panel><Splitter accounts={accounts} onBack={() => setScreen("main")} /></Panel>;
  if (screen === "tomorrow") return <Panel><Tomorrow prefs={prefs} account={accounts.find((a) => a.id === prefs.autoPayAccountId) ?? null} onBack={() => setScreen("main")} /></Panel>;

  const noAccount = !accounts.length;
  return (
    <Panel>
      <Bar title="Cashflow" onBack={onBack} />
      <Heading>Tools</Heading>
      <Row icon={Receipt} title="Bill Splitter" sub="Split a bill; the others' shares go to Loans" onClick={() => setScreen("split")} />
      <div className="flex w-full items-center gap-5 py-3.5 pl-5 pr-6 sm:pl-10 sm:pr-10">
        <Upload size={26} className="shrink-0 text-fg/75" />
        <label className="min-w-0 flex-1 cursor-pointer rounded-2xl focus-within:ring-2 focus-within:ring-accent">
          <span className="block text-base font-bold text-fg">Import a statement</span>
          <span className="mt-0.5 block text-[13px] text-muted">Your bank&apos;s CSV, or the template filled in</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setImportFile(f); e.target.value = ""; }} />
        </label>
        <a href="/templates/cashflow-statement-template.csv" download className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-container/60 px-4 py-2 text-sm text-muted hover:text-fg">Template <Download size={16} /></a>
      </div>

      <Heading>Auto Pay</Heading>
      <Row icon={CalendarCheck} title="Auto Pay Transactions"
        sub={noAccount ? "Add a Cashflow account first" : "Each morning, record what's due and mark it paid"}
        right={<MacToggle checked={prefs.autoPay} disabled={noAccount} onChange={(on) => void save({ autoPay: on })} aria-label="Auto Pay Transactions" />} />
      {prefs.autoPay && (
        <>
          <Row indent icon={Repeat} title="Pay Repetitive" sub="Repeating bills in Scheduled" right={<MacToggle checked={prefs.autoPayRepeating} onChange={(on) => void save({ autoPayRepeating: on })} aria-label="Pay Repetitive" />} />
          <Row indent icon={RefreshCw} title="Pay Subscriptions" sub="Subscriptions move to their next billing date" right={<MacToggle checked={prefs.autoPaySubscriptions} onChange={(on) => void save({ autoPaySubscriptions: on })} aria-label="Pay Subscriptions" />} />
          <Row indent icon={CalendarClock} title="Pay Upcoming" sub="One-off bills in Scheduled" right={<MacToggle checked={prefs.autoPayOneOff} onChange={(on) => void save({ autoPayOneOff: on })} aria-label="Pay Upcoming" />} />
          <Row indent icon={Calendar} title="Paid Date" sub="The date the expense gets"
            right={<select value={prefs.autoPayDate} onChange={(e) => void save({ autoPayDate: e.target.value })} aria-label="Paid Date" className={SELECT}><option value="due">Due date</option><option value="paid">Day it was paid</option></select>} />
          <Row indent icon={Landmark} title="Pay from" sub="The account the expenses come out of; items in another currency are left for you"
            right={<select value={accounts.some((a) => a.id === prefs.autoPayAccountId) ? prefs.autoPayAccountId! : ""} onChange={(e) => e.target.value && void save({ autoPayAccountId: e.target.value })} aria-label="Pay from" className={SELECT}>{!accounts.some((a) => a.id === prefs.autoPayAccountId) && <option value="">Choose an account</option>}{accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select>} />
          <Row indent icon={Eye} title="What happens tomorrow" sub="See what Auto Pay would do with your bills" onClick={() => setScreen("tomorrow")} />
        </>
      )}
      {error && <p role="alert" className="px-5 pt-1 text-sm text-danger sm:pl-[5.25rem]">{error}</p>}

      <Heading>Your setup</Heading>
      <LinkRow href="/budget?tab=accounts" icon={Landmark} title="Accounts" sub="Add, archive, and choose which count in Wealth" />
      <LinkRow href="/budget?tab=transactions&view=categories" icon={Filter} title="Categories" sub="Spending and income categories" />
      <Row icon={Sparkles} title="Sample data" sub={sample ? "Demo transactions are in Cashflow" : "Load demo transactions to try things out"}
        right={sample === null ? undefined : <button type="button" disabled={sampleBusy} onClick={() => void toggleSample()} className="shrink-0 rounded-full bg-container/60 px-4 py-2 text-sm font-semibold text-fg disabled:opacity-50">{sampleBusy ? "…" : sample ? "Clear" : "Load"}</button>} />

      <Heading>Alerts</Heading>
      <LinkRow href="/settings?section=notifications" icon={Bell} title="Reminders and bill alerts" sub="Set in Notifications" />
      {notice && <p role="status" className="px-5 pb-1 text-sm text-fg sm:pl-[5.25rem]">{notice}</p>}
      <div className="h-3" />
      {importFile && <BatchCsvImportModal initialFile={importFile} onClose={() => setImportFile(null)} onImported={() => setNotice("Imported into Cashflow › Transactions.")} />}
    </Panel>
  );
}

const Panel = ({ children }: { children: React.ReactNode }) => <div className="overflow-hidden rounded-card bg-container/20 shadow-card">{children}</div>;

function Splitter({ accounts, onBack }: { accounts: AccountDto[]; onBack: () => void }) {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [description, setDescription] = useState("");
  const [total, setTotal] = useState("");
  const [date, setDate] = useState(() => localDay(new Date()));
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [mode, setMode] = useState<SplitMode>("equal");
  const [people, setPeople] = useState([{ name: "You", value: "" }, { name: "", value: "" }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ expense: { amount: number; currency: string } | null; owed: { person: string; amount: number; currency: string }[] } | null>(null);

  useEffect(() => {
    fetch("/api/expenses/categories").then((r) => (r.ok ? r.json() : [])).then((rows: CategoryDto[]) => {
      const spending = rows.filter((c) => !c.isIncome);
      setCategories(spending);
      setCategoryId((id) => id || spending.find((c) => /restaurant|food|dining/i.test(c.name))?.id || spending[0]?.id || "");
    }).catch(() => setCategories([]));
  }, []);
  useEffect(() => { if (!accountId && accounts[0]) setAccountId(accounts[0].id); }, [accounts, accountId]);

  const account = accounts.find((a) => a.id === accountId);
  const totalMinor = toMinor(Number(total) || 0);
  const values = people.map((p) => (mode === "amount" ? toMinor(Number(p.value) || 0) : mode === "share" ? Math.round(Number(p.value) || 0) : 0));
  const parts = useMemo(() => (totalMinor > 0 ? splitMinor(totalMinor, mode, values) : null), [totalMinor, mode, values.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const money = (minor: number) => formatMoney(minor / 100, account?.currency ?? "INR");

  async function submit() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/expenses/split", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description, total: Number(total), date, accountId, categoryId, mode, people: people.map((p, i) => ({ name: i === 0 ? "You" : p.name.trim(), value: mode === "equal" ? 0 : Number(p.value) || 0 })) }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) setDone(await res.json());
    else setError((await res?.json().catch(() => null))?.error ?? "Couldn't save the split. Try again.");
  }

  if (done) {
    return (
      <>
        <Bar title="Bill Splitter" onBack={onBack} />
        <div className="grid gap-3 px-5 py-4 sm:px-10">
          <p className="flex items-center gap-2.5 text-base font-bold text-fg"><CheckCircle2 size={26} className="text-accent" /> Saved: {description}</p>
          {done.expense && <>
            <p className="pt-1 text-sm font-bold text-accent">In Cashflow › Transactions</p>
            <div className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3"><Receipt size={22} className="text-accent" /><span className="min-w-0 flex-1 font-bold text-fg">{description} (your share)</span><span className="font-extrabold text-expense">−{formatMoney(done.expense.amount, done.expense.currency)}</span></div>
          </>}
          <p className="pt-1 text-sm font-bold text-accent">In Cashflow › Loans, owed to you</p>
          {done.owed.map((o) => (
            <div key={o.person} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3"><HandCoins size={22} className="text-accent" /><span className="min-w-0 flex-1 font-bold text-fg">{o.person} owes you</span><span className="font-extrabold text-income">{formatMoney(o.amount, o.currency)}</span></div>
          ))}
          <p className="text-sm text-muted">When they pay you back, record it on their loan as usual.</p>
          <button type="button" onClick={onBack} className="justify-self-start rounded-full bg-accent px-5 py-3 text-sm font-bold text-on-accent">Done</button>
        </div>
      </>
    );
  }

  const field = "w-full rounded-2xl bg-surface px-4 py-3 text-[15px] text-fg";
  const canSave = !busy && description.trim() && totalMinor > 0 && accountId && categoryId && Array.isArray(parts) && people.slice(1).every((p) => p.name.trim());
  return (
    <>
      <Bar title="Bill Splitter" onBack={onBack} />
      <div className="grid gap-3 px-5 py-4 sm:px-10">
        {!accounts.length && <p className="text-sm text-muted">Add a Cashflow account first: your share is paid from it.</p>}
        <label className="grid gap-1 text-[13px] font-semibold text-muted">What was it<input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} className={field} placeholder="Dinner at Paradise" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-[13px] font-semibold text-muted">Total ({account?.currency ?? ""})<input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" className={field} placeholder="3600" /></label>
          <label className="grid gap-1 text-[13px] font-semibold text-muted">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
          <label className="grid gap-1 text-[13px] font-semibold text-muted">Paid from<select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></label>
          <label className="grid gap-1 text-[13px] font-semibold text-muted">Your share&apos;s category<select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={field}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="How to split">
          {SPLIT_MODES.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${mode === m ? "bg-container text-on-container" : "bg-container/40 text-fg"}`}>{MODE_LABEL[m]}</button>)}
        </div>
        {people.map((p, i) => (
          <div key={i} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-2.5">
            {i === 0 ? <span className="min-w-0 flex-1 font-bold text-fg">You</span>
              : <input value={p.name} onChange={(e) => setPeople(people.map((q, j) => (j === i ? { ...q, name: e.target.value } : q)))} maxLength={60} aria-label={`Person ${i + 1}`} placeholder="Name" className="min-w-0 flex-1 bg-transparent font-bold text-fg outline-none" />}
            {mode !== "equal" && <input value={p.value} onChange={(e) => setPeople(people.map((q, j) => (j === i ? { ...q, value: e.target.value } : q)))} inputMode="decimal" aria-label={mode === "amount" ? `${p.name || "Their"} amount` : `${p.name || "Their"} share`} placeholder={mode === "amount" ? "0.00" : "1"} className="w-20 rounded-xl bg-surface-muted px-2 py-1 text-right text-sm text-fg" />}
            <span className="w-24 shrink-0 text-right font-extrabold text-fg">{Array.isArray(parts) ? money(parts[i]) : "–"}</span>
            {i > 1 && <button type="button" aria-label="Remove" onClick={() => setPeople(people.filter((_, j) => j !== i))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-surface-muted"><X size={16} /></button>}
          </div>
        ))}
        {people.length < 20 && <button type="button" onClick={() => setPeople([...people, { name: "", value: "" }])} className="flex items-center gap-2 justify-self-start rounded-full px-2 py-1 text-sm font-bold text-accent"><Plus size={18} /> Add person</button>}
        {typeof parts === "string" && <p className="text-sm text-danger">{parts}</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <p className="text-sm text-muted">Your share is saved as an expense; the others&apos; shares go to Cashflow › Loans as money they owe you.</p>
        <button type="button" disabled={!canSave} onClick={() => void submit()} className="justify-self-start rounded-full bg-accent px-5 py-3 text-sm font-bold text-on-accent disabled:opacity-50">{busy ? "Saving…" : "Split and save"}</button>
      </div>
    </>
  );
}

// What tomorrow's run would do with today's bills and subscriptions, from the same rules the daily job uses.
function Tomorrow({ prefs, account, onBack }: { prefs: AutoPaySettings; account: AccountDto | null; onBack: () => void }) {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [subs, setSubs] = useState<Sub[] | null>(null);
  useEffect(() => {
    const get = <T,>(url: string, set: (v: T[]) => void) => fetch(url).then((r) => (r.ok ? r.json() : [])).then(set).catch(() => set([]));
    get<Bill>("/api/budget/scheduled", setBills);
    get<Sub>("/api/budget/subscriptions", setSubs);
  }, []);
  const tomorrow = localDay(new Date(Date.now() + 86_400_000));
  const since = prefs.autoPaySince ? prefs.autoPaySince.slice(0, 10) : localDay(new Date());
  const rules: AutoPayPrefs = { on: true, repeating: prefs.autoPayRepeating, subscriptions: prefs.autoPaySubscriptions, oneOff: prefs.autoPayOneOff, paidDate: prefs.autoPayDate as PaidDate, accountId: prefs.autoPayAccountId, since };
  const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
  const sameCurrency = (c: string) => !account || c === account.currency;
  const items = [
    ...(bills ?? []).filter((b) => b.dueDate && b.paid !== "true" && b.dueDate <= tomorrow).map((b) => {
      const pays = sameCurrency(b.currency) && billDue({ dueDate: d(b.dueDate), paid: false, recurring: b.recurring === "true" }, tomorrow, rules);
      const why = !sameCurrency(b.currency) ? "another currency" : b.dueDate < since ? "due before Auto Pay was on" : "this kind is switched off";
      return { key: b.id, name: b.name, amount: b.amount, currency: b.currency, due: b.dueDate, kind: b.recurring === "true" ? "Repeating bill" : "One-off bill",
        then: pays ? `Paid from ${account?.name ?? "your account"}, dated ${showDay(expenseDay(d(b.dueDate), tomorrow, rules.paidDate))}${b.recurring === "true" ? `; next bill due ${showDay(dayKey(nextDate(d(b.dueDate))))}` : ""}` : `Left for you: ${why}`, pays };
    }),
    ...(subs ?? []).map((s) => ({ ...s, on: s.nextRenewal || s.nextBillingDate })).filter((s) => s.active === "true" && s.on && s.on <= tomorrow).map((s) => {
      const pays = sameCurrency(s.currency) && subscriptionDue({ active: true, autoRenew: s.autoRenew !== "false", nextBillingDate: s.nextBillingDate ? d(s.nextBillingDate) : null, nextRenewal: s.nextRenewal ? d(s.nextRenewal) : null }, tomorrow, rules);
      const why = !sameCurrency(s.currency) ? "another currency" : s.autoRenew === "false" ? "it doesn't renew" : s.on < since ? "billed before Auto Pay was on" : "Pay Subscriptions is off";
      return { key: s.id, name: s.name, amount: s.amount, currency: s.currency, due: s.on, kind: "Subscription",
        then: pays ? `Paid from ${account?.name ?? "your account"}; next billing ${showDay(dayKey(nextDate(d(s.on), s.billingCycle)))}` : `Left for you: ${why}`, pays };
    }),
  ];
  return (
    <>
      <Bar title="What happens tomorrow" onBack={onBack} />
      <div className="grid gap-3 px-5 py-4 sm:px-10">
        <p className="text-sm text-muted">Once a day, early afternoon India time, the daily job settles what&apos;s due. Each item is handled once, even if the job runs again.</p>
        {bills === null || subs === null ? <p className="text-sm text-muted">Loading…</p>
          : !items.length ? <p className="text-sm text-muted">Nothing is due by tomorrow.</p>
          : items.map((it) => (
            <div key={it.key} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3">
              {it.pays ? <CheckCircle2 size={22} className="shrink-0 text-accent" /> : <CalendarClock size={22} className="shrink-0 text-muted" />}
              <span className="min-w-0 flex-1"><span className="block font-bold text-fg">{it.name}</span><span className="block text-[13px] text-muted">{it.kind} · due {showDay(it.due)} · {it.then}</span></span>
              <span className="shrink-0 font-extrabold text-fg">{formatMoney(it.amount, it.currency)}</span>
            </div>
          ))}
      </div>
    </>
  );
}

// Data & Storage › Export a module as CSV: one download per module (Cashflow's own export, and /api/export/csv).
export function ExportCsvRows() {
  return (
    <>
      {EXPORTS.map(([title, sub, href]) => (
        <a key={title} href={href} download className="flex w-full items-center gap-5 py-3 pl-5 pr-6 transition-colors hover:bg-container/30 sm:pl-10 sm:pr-10">
          <Download size={24} className="shrink-0 text-fg/75" />
          <span className="min-w-0 flex-1"><span className="block text-base font-bold text-fg">{title}</span><span className="mt-0.5 block text-[13px] text-muted">{sub}</span></span>
        </a>
      ))}
    </>
  );
}

// A row that opens another page.
function LinkRow({ href, icon: Icon, title, sub }: { href: string; icon: typeof Receipt; title: string; sub: string }) {
  return (
    <a href={href} className="flex w-full items-center gap-5 py-3.5 pl-5 pr-6 transition-colors hover:bg-container/30 sm:pl-10 sm:pr-10">
      <Icon size={26} className="shrink-0 text-fg/75" />
      <span className="min-w-0 flex-1"><span className="block text-base font-bold text-fg">{title}</span><span className="mt-0.5 block text-[13px] text-muted">{sub}</span></span>
      <ChevronRight size={22} className="shrink-0 text-fg/60" />
    </a>
  );
}
