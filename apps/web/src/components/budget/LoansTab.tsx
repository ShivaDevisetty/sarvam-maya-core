"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatMoney } from "@/lib/expensesClient";
import { dateLocale } from "@/lib/displayState";
import { SECTIONS } from "@/lib/bankingSections";
import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { addDays, addMonths, emi, loanBalance, monthlyRate, monthsBetween, monthsLeft, r2, schedule, scheduled, scheduledStatus, storyMonths, type InterestStyle, type Month, type Rollover, type Schedule, type Terms } from "@/lib/interestSchedule";
import { compareDebtStrategies } from "@/lib/financeMath";
import { SectionView } from "@/components/banking/SectionView";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { Manage } from "./RecordsTabs";

// Budget › Loans (ADR 0020): people first. The top shows the net position per currency; People lists everyone you've
// lent to or borrowed from, and a person opens their whole story (every loan, payment and month, with proof); Bank
// loans lists long-term loans, each with its EMI, monthly breakdown and payoff date. Interest is worked out here and on
// the server from the same lib/interestSchedule.ts.
type FileDto = { id: string; fileId: string; name: string; type: string };
type PaymentDto = { id: string; amount: number; paidOn: string; note: string | null; files: FileDto[] };
type Entry = {
  id: string; direction: "RECEIVABLE" | "PAYABLE"; person: string; description: string | null; amount: number; currency: string; dueDate: string | null;
  notes: string | null; startDate: string | null; interestStyle: InterestStyle; interestRate: number | null; interestRollover: Rollover; monthlyDue: number | null;
  createdAt: string; payments: PaymentDto[]; files: FileDto[]; outstanding: number; status: string; days: number | null;
};
type Loan = {
  id: string; lender: string; loanType: string; currency: string; originalAmount: number | null; currentBalance: number; interestRate: number | null; monthlyPayment: number | null;
  startDate: string | null; endDate: string | null; interestStyle: InterestStyle; interestRollover: Rollover; payments: PaymentDto[]; files: FileDto[];
};
type Pill = { id: "settled" | "overdue" | "soon" | "partial" | "open"; text: string };
type View = { kind: "list" } | { kind: "person"; key: string } | { kind: "loan"; id: string };

const PILL: Record<Pill["id"], string> = { overdue: "bg-tint-pink text-expense", soon: "bg-tint-yellow text-fg", partial: "bg-container text-on-container", open: "bg-surface-muted text-muted", settled: "bg-surface-muted text-muted" };
const URGENCY: Record<Pill["id"], number> = { overdue: 0, soon: 1, partial: 2, open: 3, settled: 4 };
const STYLE_LABEL: Record<InterestStyle, string> = { NONE: "No interest", IN_MONTHLY: "% a month (Indian vaddi)", US_APR: "% a year (APR, p.a.)", UK_AER: "% AER (UK)", UK_APR: "% APR (UK)" };
const todayKey = () => new Date().toLocaleDateString("en-CA");
const day = (key: string, year = false) => new Date(`${key.slice(0, 10)}T00:00:00Z`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
const monthYear = (key: string) => new Date(`${key.slice(0, 10)}T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", year: "numeric", timeZone: "UTC" });
const keyOf = (value: string | null) => (value ? value.slice(0, 10) : null);
const personKey = (name: string) => name.trim().toLowerCase();
const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "?";
const rateShort = (style: InterestStyle, rate: number) => ({ NONE: "", IN_MONTHLY: `${rate}%/month`, US_APR: `${rate}% APR`, UK_AER: `${rate}% AER`, UK_APR: `${rate}% APR` })[style];
function rateText(t: Terms) {
  const m = (monthlyRate(t.style, t.rate) * 100).toFixed(3);
  return { NONE: "No interest.", IN_MONTHLY: `${t.rate}% a month (${r2(t.rate * 12)}% a year).`, US_APR: `${t.rate}% APR = ${m}% a month.`, UK_AER: `${t.rate}% AER = ${m}% a month, compounding to ${t.rate}% a year.`, UK_APR: `${t.rate}% APR (a UK APR is an effective yearly rate) = ${m}% a month.` }[t.style];
}
// Money in a list, per currency, never mixed.
function perCurrency(items: { currency: string; amount: number }[]) {
  const totals = new Map<string, number>();
  for (const i of items) totals.set(i.currency, (totals.get(i.currency) ?? 0) + i.amount);
  return [...totals.entries()].filter(([, v]) => Math.abs(v) > 0.004).map(([c, v]) => formatMoney(v, c));
}
async function send(url: string, method: string, body?: unknown): Promise<{ data?: any; error?: string }> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return res?.ok ? { data } : { error: data?.error ?? data?.message ?? "That didn't work. Check your connection and try again." };
}

// ---------- What each entry and loan works out to ----------
function entryTerms(e: Entry): Terms {
  return { style: e.interestStyle ?? "NONE", rate: e.interestRate ?? 0, rollover: e.interestRollover ?? "SIMPLE", start: keyOf(e.startDate) ?? keyOf(e.createdAt)!, monthly: e.monthlyDue };
}
const entryDate = (e: Entry) => keyOf(e.startDate) ?? keyOf(e.createdAt)!;
function entryState(e: Entry, today: string) {
  const terms = entryTerms(e);
  if (scheduled(terms)) {
    const s = schedule(e.amount, e.payments, terms, today);
    const pill = scheduledStatus(s, terms, today, (n) => formatMoney(n, e.currency)) as Pill;
    return { left: s.owed, pill: pill.text.startsWith("Starts") ? { ...pill, text: `Starts ${day(terms.start)}` } : pill, s, terms };
  }
  const left = Math.max(0, r2(e.amount - e.payments.reduce((t, p) => t + p.amount, 0)));
  const days = e.dueDate ? Math.round((Date.parse(e.dueDate.slice(0, 10)) - Date.parse(today)) / 86400000) : null;
  const paid = e.payments.length > 0;
  const pill: Pill = left === 0 ? { id: "settled", text: "Settled" }
    : days !== null && days < 0 ? { id: "overdue", text: `${-days}d overdue` }
    : paid ? { id: "partial", text: "Part paid" }
    : days !== null && days <= 7 ? { id: "soon", text: days === 0 ? "Due today" : `Due in ${days}d` }
    : { id: "open", text: e.dueDate ? `Due ${day(e.dueDate)}` : "No due date" };
  return { left, pill, s: null as Schedule | null, terms };
}
function loanTerms(l: Loan): Terms | null {
  const start = keyOf(l.startDate), end = keyOf(l.endDate), amount = l.originalAmount ?? 0, style = l.interestStyle ?? "NONE", rate = l.interestRate ?? 0;
  const monthly = l.monthlyPayment ?? (start && end ? emi(amount, style, rate, monthsBetween(start, end)) : null);
  return amount > 0 && start && monthly ? { style, rate, rollover: l.interestRollover ?? "SIMPLE", start, monthly } : null;
}
function loanState(l: Loan, today: string) {
  const terms = loanTerms(l);
  if (!terms) return { terms: null, s: null as Schedule | null, balance: l.currentBalance, pill: (l.currentBalance === 0 ? { id: "settled", text: "Paid off" } : { id: "open", text: "Balance typed in" }) as Pill, left: Infinity };
  const s = schedule(l.originalAmount!, l.payments, terms, today), balance = loanBalance(s);
  const pill = (balance === 0 ? { id: "settled", text: "Paid off" } : scheduledStatus(s, terms, today, (n) => formatMoney(n, l.currency))) as Pill;
  return { terms, s, balance, pill, left: monthsLeft(balance, terms) };
}

// ---------- Pieces ----------
const PillTag = ({ pill }: { pill: Pill }) => <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${PILL[pill.id]}`}>{pill.text}</span>;
function Thumbs({ files, size = 40, onRemove }: { files: FileDto[]; size?: number; onRemove?: (f: FileDto) => void }) {
  if (!files.length) return null;
  return (
    <span className="flex flex-wrap gap-2">
      {files.map((f) => (
        <span key={f.id} className="relative">
          <a href={`/api/files/${f.fileId}?inline=1`} target="_blank" rel="noreferrer" aria-label={`Open ${f.name}`} title={f.name}
            className="grid place-items-center overflow-hidden rounded-xl border border-line bg-surface-muted" style={{ width: size, height: size }}>
            {/^image\/(?!hei[cf])/.test(f.type) ? <img src={`/api/files/${f.fileId}?inline=1`} alt="" className="h-full w-full object-cover" /> : <span className="text-[10px] font-extrabold">{f.type.includes("pdf") ? "PDF" : "PHOTO"}</span>}
          </a>
          {onRemove && <button type="button" onClick={() => onRemove(f)} aria-label={`Remove ${f.name}`} className="hit absolute -end-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-fg text-xs font-bold text-surface">✕</button>}
        </span>
      ))}
    </span>
  );
}
function Stats({ cells }: { cells: [string, string[] | string, string, string?][] }) {
  return (
    <section aria-label="Summary" className="grid grid-cols-2 rounded-card bg-surface shadow-card lg:grid-cols-4 lg:divide-x lg:divide-line">
      {cells.map(([label, value, note, tone]) => {
        const values = Array.isArray(value) ? value : [value], empty = values.length === 0 || values[0] === "—" || values[0] === "Nothing";
        return (
          <div key={label} className="min-w-0 px-4 py-3">
            <p className="text-xs font-semibold text-muted">{label}</p>
            {(values.length ? values : ["—"]).map((v) => <p key={v} className={`truncate text-lg font-extrabold tabular-nums ${empty ? "text-muted" : tone ?? ""}`} title={v}>{v}</p>)}
            {note && <p className="text-[11px] text-muted">{note}</p>}
          </div>
        );
      })}
    </section>
  );
}

// The months, one row each: principal, interest, carried in, due, paid, status and what carries over.
const MONTH_STATE: Record<Month["state"], [string, string]> = { paid: ["Paid", PILL.partial], partial: ["Partial", PILL.soon], unpaid: ["Not paid", PILL.overdue], due: ["Due", PILL.open], next: ["Next month", PILL.open], none: ["Nothing due", PILL.settled] };
function Breakdown({ s, terms, currency, loan, onRollover }: { s: Schedule; terms: Terms; currency: string; loan?: boolean; onRollover?: (r: Rollover) => void }) {
  const [all, setAll] = useState(false);
  const money = (n: number) => formatMoney(n, currency);
  const shown = all || s.months.length <= 6 ? s.months : s.months.slice(-6);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="me-auto text-[11px] font-bold uppercase tracking-wide text-muted">Monthly breakdown</p>
        {onRollover && terms.style !== "NONE" && (
          <div className="flex gap-1 rounded-full bg-surface-muted p-1" role="group" aria-label="Unpaid interest">
            {(["SIMPLE", "COMPOUND"] as const).map((r) => (
              <button key={r} type="button" aria-pressed={terms.rollover === r} onClick={() => onRollover(r)}
                className={`hit h-8 rounded-full px-3 text-xs font-bold ${terms.rollover === r ? "bg-container text-on-container" : "text-fg"}`}>{r === "SIMPLE" ? "Simple" : "Compound"}</button>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs text-muted">
        {rateText(terms)} {terms.style === "NONE" ? "" : terms.rollover === "SIMPLE" ? "Unpaid interest carries over but earns no interest." : "Unpaid interest joins the principal and earns interest from the next month."}{" "}
        {terms.monthly ? `${loan ? "EMI" : "Agreed instalment"} ${money(terms.monthly)} a month${loan ? "; a missed or short EMI carries into the next month" : ""}.` : "Interest only: the principal is paid back at the end."}
      </p>
      <ol className="flex flex-col divide-y divide-line" aria-label="Months">
        {shown.map((m) => (
          <li key={m.from} className={`py-2 ${m.next ? "text-muted" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">{day(m.from)} – {day(addDays(m.to, -1))}{m.current ? " · now" : ""}</span>
              <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${MONTH_STATE[m.state][1]}`}>{MONTH_STATE[m.state][0]}</span>
            </div>
            <dl className="mt-1 grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] tabular-nums sm:grid-cols-6">
              {([["Principal", money(m.open)], ["Interest", money(m.interest)], ["Carried in", m.carriedIn ? money(m.carriedIn) : "—"], ["Due", money(m.due), true], ["Paid", m.next ? "—" : money(m.paid)], ["Carries over", !m.next && !m.current && m.carriedOut ? money(m.carriedOut) : "—"]] as [string, string, boolean?][])
                .map(([k, v, bold]) => <div key={k}><dt className="text-muted">{k}</dt><dd className={bold ? "font-bold" : ""}>{v}</dd></div>)}
            </dl>
          </li>
        ))}
      </ol>
      {s.months.length > 6 && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="hit self-start rounded-full bg-surface-muted px-3.5 py-2 text-xs font-bold hover:bg-container">
          {all ? "Show the last 6 months" : `Show all ${s.months.length} months`}
        </button>
      )}
      {s.owed > 0 && s.nextBy && <p className="text-sm"><b>Next month due: {money(s.nextDue)}</b> <span className="text-muted">by {day(s.nextBy)}, if nothing more is paid this month</span></p>}
    </div>
  );
}

// ---------- The story: every loan, payment and month, in date order ----------
type Event = { date: string; order: number; icon: string; tone: string; text: string; files?: FileDto[]; future?: boolean; today?: boolean };
type StoryItem = { kind: "person" | "loan"; name: string; direction: "RECEIVABLE" | "PAYABLE"; currency: string; amount: number; date: string; description: string | null; payments: PaymentDto[]; files: FileDto[]; terms: Terms; dueDate: string | null };
function storyFor(items: StoryItem[], todayText: string, today: string): Event[] {
  const ev: Event[] = [];
  for (const it of items) {
    const money = (n: number) => formatMoney(n, it.currency), R = it.direction === "RECEIVABLE", t = it.terms;
    const terms = scheduled(t) ? ` at ${t.style === "NONE" ? "no interest" : `${rateShort(t.style, t.rate)} (${t.rollover === "COMPOUND" ? "compound" : "simple"})`}${t.monthly ? `, ${money(t.monthly)} a month` : ", interest only"}` : "";
    ev.push({ date: it.date, order: 0, icon: R ? "▲" : "▼", tone: R ? "text-income" : "text-expense", files: it.files,
      text: it.kind === "loan" ? `Took out ${money(it.amount)}${it.description ? ` (${it.description})` : ""}${terms}` : `${R ? "You lent" : "You borrowed"} ${money(it.amount)}${it.description ? ` · ${it.description}` : ""}${terms}` });
    const payEvent = (p: PaymentDto): Event => ({ date: p.paidOn, order: 1, icon: "●", tone: "text-accent", files: p.files,
      text: `${R ? `${it.name} paid you` : it.kind === "loan" ? "You paid" : `You paid ${it.name}`} ${money(p.amount)}${p.note ? ` · ${p.note}` : ""}` });
    const lastPay = it.payments.map((p) => p.paidOn).sort().pop() ?? today;
    if (!scheduled(t)) {
      it.payments.forEach((p) => ev.push(payEvent(p)));
      const left = r2(it.amount - it.payments.reduce((s, p) => s + p.amount, 0));
      if (left <= 0) ev.push({ date: lastPay, order: 3, icon: "✓", tone: "text-income", text: "Settled in full" });
      else if (it.dueDate) ev.push({ date: it.dueDate.slice(0, 10), order: 2, icon: it.dueDate < today ? "!" : "→", tone: it.dueDate < today ? "text-expense" : "text-muted", future: it.dueDate > today, text: it.dueDate < today ? `Was due back: ${money(left)} still open` : `Due back: ${money(left)}` });
      continue;
    }
    const s = schedule(it.amount, it.payments, t, today);
    const inMonth = (p: PaymentDto, from: string, to: string, n: number) => p.paidOn >= (n === 1 ? "0000-00-00" : from) && p.paidOn < to;
    for (const m of storyMonths(s)) {
      if (m.kind === "paid") ev.push({ date: m.date, order: 2, icon: "✓", tone: "text-income", text: m.first === m.last ? `Month ${m.first}: ${money(m.due)} due, paid in full` : `Months ${m.first}–${m.last}: paid in full each month (${money(m.total)} in all)` });
      else if (m.kind === "kept") ev.push({ date: m.date, order: 2, icon: "!", tone: "text-expense", text: `${m.first === m.last ? `Month ${m.first}` : `Months ${m.first}–${m.last}`}: each month's ${it.kind === "loan" ? "EMI" : "instalment"} paid (${money(m.total)} in all), still ${money(m.behind)} behind from missed months` });
      else {
        it.payments.filter((p) => inMonth(p, m.from, m.to, m.n)).forEach((p) => ev.push(payEvent(p)));
        if (m.kind === "current") ev.push({ date: m.date, order: 3.8, icon: "→", tone: "text-muted", future: true, text: `This month: ${money(m.left)} due by ${day(m.date)}` });
        else ev.push({ date: m.date, order: 2, icon: "!", tone: "text-expense", text: `Month ${m.n}: ${money(m.due)} due, ${m.paid > 0 ? `${money(m.paid)} paid, ${money(m.carried)} carried to the next month` : "not paid, carried to the next month"}${t.rollover === "COMPOUND" && t.style !== "NONE" ? " (its interest joins the principal)" : ""}` });
      }
    }
    const lastEnd = s.months.length ? s.months[s.months.length - 1].to : "0000-00-00";
    it.payments.filter((p) => p.paidOn >= lastEnd).forEach((p) => ev.push(payEvent(p)));
    if (s.owed === 0) ev.push({ date: lastPay, order: 3, icon: "✓", tone: "text-income", text: it.kind === "loan" ? "Paid off" : "Settled in full" });
    else if (s.nextBy) ev.push({ date: s.nextBy, order: 4, icon: "→", tone: "text-muted", future: true, text: `Next: ${money(s.nextDue)} due by ${day(s.nextBy)}${it.kind === "loan" ? "" : ` (${R ? "from" : "to"} ${it.name})`}` });
  }
  ev.push({ date: today, order: 3.5, icon: "◆", tone: "", today: true, text: todayText });
  return ev.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
}
function Story({ events }: { events: Event[] }) {
  return (
    <ol className="flex flex-col">
      {events.map((x, i) => (
        <li key={i} className={`relative flex gap-3 pb-4 last:pb-0 before:absolute before:bottom-0 before:start-[13px] before:top-7 before:w-px before:bg-line last:before:hidden ${x.future ? "opacity-75" : ""}`}>
          <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${x.today ? "bg-accent text-on-accent" : `bg-surface-muted ${x.tone}`}`}>{x.icon}</span>
          <div className="min-w-0 pt-0.5">
            <p className="text-[11px] font-semibold text-muted">{x.today ? `Today · ${day(x.date)}` : day(x.date, true)}</p>
            <p className={`text-sm ${x.today ? "font-bold" : ""}`}>{x.text}</p>
            {x.files && x.files.length > 0 && <div className="mt-1.5"><Thumbs files={x.files} size={44} /></div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---------- Picking files (uploaded on save, to Files › Documents › Loans) ----------
const ACCEPT = /^(image\/|application\/pdf$)/;
function FilePicker({ label, hint, picked, setPicked, existing, onRemoveExisting, setError }: {
  label: string; hint: string; picked: File[]; setPicked: (f: File[]) => void; existing?: FileDto[]; onRemoveExisting?: (f: FileDto) => void; setError: (e: string) => void;
}) {
  const urls = useMemo(() => picked.map((f) => (f.type.startsWith("image/") ? URL.createObjectURL(f) : "")), [picked]);
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls]);
  const room = 5 - (existing?.length ?? 0);
  function add(list: FileList | null) {
    const next = [...picked], problems: string[] = [];
    for (const f of Array.from(list ?? [])) {
      if (next.length >= room) { problems.push("Up to 5 files each."); break; }
      if (!ACCEPT.test(f.type)) { problems.push(`${f.name}: only pictures and PDFs.`); continue; }
      if (f.size > 10 * 1024 * 1024) { problems.push(`${f.name} is larger than 10 MB.`); continue; }
      next.push(f);
    }
    setPicked(next);
    setError(problems.join(" "));
  }
  return (
    <div className="flex flex-col gap-1.5 text-[13px] text-muted">
      {label}
      {existing && existing.length > 0 && <Thumbs files={existing} size={48} onRemove={onRemoveExisting} />}
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {picked.map((f, i) => (
            <span key={`${f.name}-${i}`} className="flex max-w-full items-center gap-2 rounded-2xl bg-surface-muted py-1 ps-1 pe-1.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface">{urls[i] ? <img src={urls[i]} alt="" className="h-full w-full object-cover" /> : <span className="text-[10px] font-extrabold text-fg">PDF</span>}</span>
              <span className="min-w-0 truncate text-xs font-semibold text-fg" title={f.name}>{f.name}</span>
              <button type="button" onClick={() => setPicked(picked.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="hit grid h-8 w-8 shrink-0 place-items-center rounded-full text-fg hover:bg-surface">✕</button>
            </span>
          ))}
        </div>
      )}
      {picked.length < room && (
        <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line px-3 py-2 text-center text-sm font-bold text-fg focus-within:ring-2 focus-within:ring-accent hover:bg-surface-muted">
          📎 Add a screenshot, photo or PDF
          <input type="file" accept="image/*,application/pdf" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </label>
      )}
      <span className="text-xs">{hint} Up to 5 files, 10 MB each, saved to your Google Drive (Files › Documents › Loans).</span>
    </div>
  );
}
// Uploads the picked files once: if the save after it fails, a retry reuses the same uploads (cache: per form).
async function uploadPicked(picked: File[], cache?: { files: File[]; ids: string[] }): Promise<{ ids?: string[]; error?: string }> {
  if (!picked.length) return { ids: [] };
  if (cache && cache.files.length === picked.length && cache.files.every((f, i) => f === picked[i])) return { ids: cache.ids };
  const up = await uploadFiles(picked, { folder: MODULE_FOLDERS.loans, shelf: "DOCUMENT" });
  if (!up.ok) return { error: up.error };
  const ids = up.files.map((f) => f.id);
  if (cache) { cache.files = picked; cache.ids = ids; }
  return { ids };
}

// ---------- Forms ----------
const field = "h-12 w-full rounded-2xl bg-surface-muted px-3.5 text-base text-fg outline-none focus:ring-2 focus:ring-accent";
const label = "flex flex-col gap-1.5 text-[13px] text-muted";
function EntryForm({ entry, person, onClose, onSaved }: { entry: Entry | null; person?: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(() => ({
    direction: entry?.direction ?? "RECEIVABLE", person: entry?.person ?? person ?? "", description: entry?.description ?? "", amount: entry ? String(entry.amount) : "",
    currency: entry?.currency ?? "INR", startDate: keyOf(entry?.startDate ?? null) ?? todayKey(), dueDate: keyOf(entry?.dueDate ?? null) ?? "",
    interestStyle: entry?.interestStyle ?? "NONE", interestRate: entry?.interestRate != null ? String(entry.interestRate) : "", interestRollover: entry?.interestRollover ?? "SIMPLE",
    monthlyDue: entry?.monthlyDue != null ? String(entry.monthlyDue) : "",
  }));
  const [picked, setPicked] = useState<File[]>([]);
  const [cache] = useState({ files: [] as File[], ids: [] as string[] });
  const [existing, setExisting] = useState<FileDto[]>(entry?.files ?? []);
  const [start] = useState(() => JSON.stringify(f)); // U23: what "unchanged" means for this form
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function removeExisting(file: FileDto) {
    if (!window.confirm(`Remove ${file.name}? It moves to Files › Trash.`)) return;
    const res = await send(`/api/banking/attachments?id=${encodeURIComponent(file.id)}`, "DELETE");
    if (res.error) return setError(res.error);
    setExisting(existing.filter((x) => x.id !== file.id));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.person.trim()) return setError("Who is it with?");
    if (!(Number(f.amount) > 0)) return setError("Enter an amount above 0.");
    if (f.interestStyle !== "NONE" && f.interestRate.trim() === "") return setError("Enter the interest rate.");
    setBusy(true);
    setError("");
    const up = await uploadPicked(picked, cache);
    if (up.error) { setBusy(false); return setError(up.error); }
    const body = {
      direction: f.direction, person: f.person.trim(), description: f.description.trim() || null, amount: Number(f.amount), currency: f.currency,
      startDate: f.startDate || null, dueDate: f.dueDate || null, interestStyle: f.interestStyle, interestRate: f.interestStyle === "NONE" ? null : Number(f.interestRate),
      interestRollover: f.interestRollover, monthlyDue: f.monthlyDue.trim() ? Number(f.monthlyDue) : null,
    };
    const res = entry ? await send("/api/banking/cashflow", "PATCH", { id: entry.id, ...body }) : await send("/api/banking/cashflow", "POST", { ...body, fileIds: up.ids });
    if (!res.error && entry && up.ids!.length) {
      const attached = await send("/api/banking/attachments", "POST", { parent: "cashflow", parentId: entry.id, fileIds: up.ids });
      if (attached.error) res.error = `Saved, but the files weren't attached: ${attached.error}`;
    }
    setBusy(false);
    if (res.error) return setError(res.error);
    onSaved();
  }
  async function remove() {
    if (!entry || !window.confirm(`Delete this entry with ${entry.person}? Its payments go too, and its files move to Files › Trash.`)) return;
    setBusy(true);
    const res = await send(`/api/banking/cashflow?id=${encodeURIComponent(entry.id)}`, "DELETE");
    setBusy(false);
    if (res.error) return setError(res.error);
    onSaved();
  }
  const rateLabel = { NONE: "Rate", IN_MONTHLY: "Rate, % a month (vaddi)", US_APR: "Rate, % a year", UK_AER: "Rate, % AER", UK_APR: "Rate, % APR" }[f.interestStyle];
  return (
    <Sheet label={entry ? "Edit entry" : "Add money owed"} onClose={onClose} dirty={!busy && (JSON.stringify(f) !== start || picked.length > 0)}>
      <form onSubmit={save} className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">{entry ? "Edit entry" : "Add money owed"}</h2><SheetCloseButton className="hit grid h-10 w-10 place-items-center rounded-full hover:bg-surface-muted" /></div>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-muted p-1" role="group" aria-label="Direction">
          {(["RECEIVABLE", "PAYABLE"] as const).map((d) => <button key={d} type="button" aria-pressed={f.direction === d} onClick={() => setF({ ...f, direction: d })} className={`hit h-10 rounded-full text-sm font-bold ${f.direction === d ? "bg-container text-on-container" : "text-fg"}`}>{d === "RECEIVABLE" ? "I lent" : "I borrowed"}</button>)}
        </div>
        <label className={label}>Who<input value={f.person} onChange={set("person")} maxLength={120} autoComplete="off" className={field} /></label>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className={label}>Amount<input value={f.amount} onChange={set("amount")} type="number" inputMode="decimal" step="0.01" min="0.01" className={field} /></label>
          <label className={label}>Currency<select value={f.currency} onChange={set("currency")} className={field}><option value="INR">INR</option><option value="USD">USD</option></select></label>
        </div>
        <label className={label}>What for (optional)<input value={f.description} onChange={set("description")} maxLength={120} className={field} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>{f.direction === "RECEIVABLE" ? "Lent on" : "Borrowed on"}<input type="date" value={f.startDate} max={todayKey()} onChange={set("startDate")} className={field} /></label>
          <label className={label}>Due back (optional)<input type="date" value={f.dueDate} onChange={set("dueDate")} className={field} /></label>
        </div>
        <fieldset className="flex flex-col gap-3 rounded-2xl border border-line p-3">
          <legend className="px-1 text-[13px] font-semibold text-muted">Interest (optional)</legend>
          <label className={label}>Interest<select value={f.interestStyle} onChange={set("interestStyle")} className={field}>{(Object.keys(STYLE_LABEL) as InterestStyle[]).map((s) => <option key={s} value={s}>{STYLE_LABEL[s]}</option>)}</select></label>
          {f.interestStyle !== "NONE" && (
            <>
              <label className={label}>{rateLabel}<input value={f.interestRate} onChange={set("interestRate")} type="number" inputMode="decimal" step="0.001" min="0" max="999.999" className={field} /></label>
              <div className={label}>Unpaid interest
                <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-muted p-1" role="group" aria-label="Unpaid interest">
                  {(["SIMPLE", "COMPOUND"] as const).map((r) => <button key={r} type="button" aria-pressed={f.interestRollover === r} onClick={() => setF({ ...f, interestRollover: r })} className={`hit h-10 rounded-full text-sm font-bold ${f.interestRollover === r ? "bg-container text-on-container" : "text-fg"}`}>{r === "SIMPLE" ? "Simple" : "Compound"}</button>)}
                </div>
                <span className="text-xs">Simple: carries over, earns nothing. Compound: joins the principal. Interest runs from the {f.direction === "RECEIVABLE" ? "lent" : "borrowed"} date.</span>
              </div>
            </>
          )}
          <label className={label}>Instalment a month (optional)<input value={f.monthlyDue} onChange={set("monthlyDue")} type="number" inputMode="decimal" step="0.01" min="0.01" placeholder={f.interestStyle === "NONE" ? "None" : "Interest only"} className={field} /></label>
        </fieldset>
        <FilePicker label="Documents (optional)" hint="A promissory note, an agreement, the screenshot of the transfer." picked={picked} setPicked={setPicked} existing={existing} onRemoveExisting={removeExisting} setError={setError} />
        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        <div className="flex gap-2">
          {entry && <button type="button" onClick={remove} disabled={busy} className="hit h-12 rounded-full bg-surface-muted px-4 text-sm font-bold text-expense">Delete</button>}
          <button type="submit" disabled={busy} className="ms-auto h-12 min-w-[120px] rounded-full bg-accent px-6 text-sm font-extrabold text-on-accent disabled:opacity-60">{busy ? "Saving…" : entry ? "Save" : "Add"}</button>
        </div>
      </form>
    </Sheet>
  );
}

type PayTarget = { section: "cashflow" | "loans"; id: string; name: string; currency: string; left: number; suggest: number; label: string };
function PaymentForm({ targets, onClose, onSaved }: { targets: PayTarget[]; onClose: () => void; onSaved: () => void }) {
  const [which, setWhich] = useState(targets[0].id);
  const t = targets.find((x) => x.id === which) ?? targets[0];
  const [amount, setAmount] = useState(String(targets[0].suggest));
  const [paidOn, setPaidOn] = useState(todayKey());
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<File[]>([]);
  const [cache] = useState({ files: [] as File[], ids: [] as string[] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const a = r2(Number(amount));
    if (!(a > 0)) return setError("Enter an amount above 0.");
    if (a > t.left + 0.004) return setError(`That's more than the ${formatMoney(t.left, t.currency)} left.`);
    setBusy(true);
    setError("");
    const up = await uploadPicked(picked, cache);
    if (up.error) { setBusy(false); return setError(up.error); }
    const res = await send(`/api/banking/${t.section}/${encodeURIComponent(t.id)}/payments`, "POST", { amount: a, paidOn, note: note.trim() || null, fileIds: up.ids });
    setBusy(false);
    if (res.error) return setError(res.error);
    onSaved();
  }
  return (
    <Sheet label="Record payment" onClose={onClose} dirty={!busy && (note.trim() !== "" || picked.length > 0 || amount !== String(targets[0].suggest))}>
      <form onSubmit={save} className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">Record payment</h2><SheetCloseButton className="hit grid h-10 w-10 place-items-center rounded-full hover:bg-surface-muted" /></div>
        <p className="text-sm text-muted">{t.name} · {formatMoney(t.left, t.currency)} left</p>
        {targets.length > 1 && (
          <label className={label}>For<select value={which} onChange={(e) => { setWhich(e.target.value); setAmount(String(targets.find((x) => x.id === e.target.value)?.suggest ?? "")); }} className={field}>
            {targets.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select></label>
        )}
        <label className={label}>Amount<input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" inputMode="decimal" step="0.01" min="0.01" className={field} /></label>
        <label className={label}>Paid on<input type="date" value={paidOn} max={todayKey()} onChange={(e) => setPaidOn(e.target.value || todayKey())} className={field} /></label>
        <label className={label}>Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="UPI ref, cash in front of a witness" autoComplete="off" className={field} /></label>
        <FilePicker label="Proof (optional)" hint="A payment screenshot, a bank statement, a photo of a receipt." picked={picked} setPicked={setPicked} setError={setError} />
        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        <button type="submit" disabled={busy} className="h-12 rounded-full bg-accent text-sm font-extrabold text-on-accent disabled:opacity-60">{busy ? "Saving…" : "Save payment"}</button>
      </form>
    </Sheet>
  );
}

// Adding proof to a payment already recorded.
function ProofForm({ parent, parentId, room, onClose, onSaved }: { parent: "cashflowPayment" | "loanPayment" | "loans"; parentId: string; room: number; onClose: () => void; onSaved: () => void }) {
  const [picked, setPicked] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!picked.length) return setError("Choose a file.");
    setBusy(true);
    const up = await uploadPicked(picked);
    const res = up.error ? { error: up.error } : await send("/api/banking/attachments", "POST", { parent, parentId, fileIds: up.ids });
    setBusy(false);
    if (res.error) return setError(res.error);
    onSaved();
  }
  return (
    <Sheet label={parent === "loans" ? "Add documents" : "Add proof"} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">{parent === "loans" ? "Add documents" : "Add proof"}</h2><SheetCloseButton className="hit grid h-10 w-10 place-items-center rounded-full hover:bg-surface-muted" /></div>
        <FilePicker label={parent === "loans" ? "Documents" : "Proof"} hint={parent === "loans" ? "The loan agreement, a sanction letter, a statement." : "A payment screenshot, a bank statement, a photo of a receipt."} picked={picked} setPicked={(p) => setPicked(p.slice(0, room))} setError={setError} />
        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        <button type="submit" disabled={busy} className="h-12 rounded-full bg-accent text-sm font-extrabold text-on-accent disabled:opacity-60">{busy ? "Saving…" : "Attach"}</button>
      </form>
    </Sheet>
  );
}

function IouDraft({ entry, remaining }: { entry: Entry; remaining: number }) {
  const [draft, setDraft] = useState(`Hi ${entry.person}, just a reminder about ${formatMoney(remaining, entry.currency)}${entry.description ? ` for ${entry.description}` : ""}. Could you let me know when you expect to settle it? Thanks!`);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(draft); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  }
  // Closed by default: a long list of open IOUs stays a list, and a draft opens only for the one being chased.
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="hit self-start rounded-full bg-surface-muted px-3 py-2 text-xs font-semibold">Draft a reminder to {entry.person}</button>;
  return <div className="rounded-2xl bg-surface-muted p-3">
    <p className="text-xs font-bold uppercase tracking-wide text-muted">Reminder draft</p>
    <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} className="mt-2 w-full resize-y rounded-xl bg-surface px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent" aria-label={`Reminder draft for ${entry.person}`} />
    <div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" onClick={copy} className="hit rounded-full bg-container px-3 py-2 text-xs font-bold text-on-container">{copied ? "Copied" : "Copy draft"}</button><span className="text-xs text-muted">You choose whether to send it.</span></div>
  </div>;
}

function PayoffComparison({ loans }: { loans: Loan[] }) {
  const [extra, setExtra] = useState("0");
  const [show, setShow] = useState(false);
  const currency = loans[0]?.currency ?? "USD";
  const debts = loans.map((loan) => ({ name: loan.lender, balanceCents: Math.round(loan.currentBalance * 100), aprBps: Math.round((loan.interestRate ?? 0) * 100), minimumCents: Math.round((loan.monthlyPayment ?? 0) * 100) }));
  const result = compareDebtStrategies(debts, Math.max(0, Math.round(Number(extra || 0) * 100)));
  return <section className="rounded-card bg-surface p-4 shadow-card" aria-label="Loan payoff simulator">
    <div className="flex flex-wrap items-start gap-3"><div className="me-auto"><h3 className="text-lg font-extrabold">Payoff simulator</h3><p className="text-xs text-muted">{loans.length} {loans.length === 1 ? "loan" : "loans"} · pure planning math; it does not schedule or execute a payment.</p></div><button type="button" onClick={() => setShow(!show)} aria-expanded={show} className="hit rounded-full bg-surface-muted px-3 py-2 text-xs font-bold">{show ? "Hide" : "Try scenarios"}</button></div>
    {show && <><label className="mt-3 block max-w-xs text-sm font-semibold">Extra monthly payment<input inputMode="decimal" value={extra} onChange={(event) => setExtra(event.target.value)} className="mt-1 h-10 w-full rounded-xl bg-surface-muted px-3 tabular-nums outline-none focus:ring-2 focus:ring-accent" /></label>
       <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-surface-muted p-3"><p className="text-xs text-muted">Snowball</p><p className="text-lg font-bold">{result.snowball.months >= 600 ? "Over 50 years" : `${result.snowball.months} months`}</p><p className="text-xs text-muted">Interest {formatMoney(result.snowball.interestCents / 100, currency)}</p></div><div className="rounded-2xl bg-surface-muted p-3"><p className="text-xs text-muted">Avalanche</p><p className="text-lg font-bold">{result.avalanche.months >= 600 ? "Over 50 years" : `${result.avalanche.months} months`}</p><p className="text-xs text-muted">Interest {formatMoney(result.avalanche.interestCents / 100, currency)}</p></div></div>
       <p className="mt-3 text-xs text-muted">Assumptions: current balances, recorded APRs, minimum payments and extra payment only. Loans are compared within {currency}; missing APRs are treated as 0%.</p></>}
  </section>;
}

// ---------- The tab ----------
export function LoansTab({ currency }: { currency: "USD" | "INR" | "ALL" }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [view, setView] = useState<View>({ kind: "list" });
  const [seg, setSeg] = useState<"people" | "loans">("people");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ entry: Entry | null; person?: string } | null>(null);
  const [paying, setPaying] = useState<PayTarget[] | null>(null);
  const [proof, setProof] = useState<{ parent: "cashflowPayment" | "loanPayment" | "loans"; parentId: string; room: number } | null>(null);
  const [error, setError] = useState("");
  const today = todayKey();

  const load = useCallback(() => {
    fetch("/api/banking/cashflow", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setEntries).catch(() => setEntries([]));
    fetch("/api/banking/loans", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setLoans).catch(() => setLoans([]));
  }, []);
  useEffect(load, [load]);
  const go = (v: View) => { setView(v); setOpen(null); window.scrollTo({ top: 0 }); };
  const done = () => { setEditing(null); setPaying(null); setProof(null); load(); };

  const inCurrency = (c: string) => currency === "ALL" || c === currency;
  const list = (entries ?? []).filter((e) => inCurrency(e.currency));
  const bankLoans = (loans ?? []).filter((l) => inCurrency(l.currency));
  const states = useMemo(() => new Map(list.map((e) => [e.id, entryState(e, today)])), [list, today]);
  const st = (e: Entry) => states.get(e.id) ?? entryState(e, today);

  // Everyone, with the net balance between you per currency.
  const people = useMemo(() => {
    const map = new Map<string, { key: string; name: string; entries: Entry[] }>();
    for (const e of list) { const k = personKey(e.person); if (!map.has(k)) map.set(k, { key: k, name: e.person.trim(), entries: [] }); map.get(k)!.entries.push(e); }
    return [...map.values()].map((p) => {
      const net = new Map<string, number>();
      for (const e of p.entries) net.set(e.currency, (net.get(e.currency) ?? 0) + (e.direction === "RECEIVABLE" ? 1 : -1) * st(e).left);
      const open = p.entries.filter((e) => st(e).left > 0);
      const worst = open.map((e) => st(e).pill).sort((a, b) => URGENCY[a.id] - URGENCY[b.id])[0];
      return { ...p, net: [...net.entries()].filter(([, v]) => Math.abs(v) > 0.004), open, worst };
    }).sort((a, b) => (a.worst ? URGENCY[a.worst.id] : 9) - (b.worst ? URGENCY[b.worst.id] : 9) || a.name.localeCompare(b.name));
  }, [list, states]); // eslint-disable-line react-hooks/exhaustive-deps

  const netText = (net: [string, number][]) => (net.length ? net.map(([c, v]) => <span key={c} className={`font-bold ${v > 0 ? "text-income" : "text-expense"}`}>{v > 0 ? "owes you" : "you owe"} {formatMoney(Math.abs(v), c)}</span>).reduce<React.ReactNode[]>((a, n, i) => (i ? [...a, " · ", n] : [n]), []) : "All settled");
  const payTarget = (e: Entry): PayTarget => {
    const s = st(e), cur = s.s?.months.find((m) => m.current), suggest = cur && cur.due - cur.paid > 0 ? Math.min(s.left, r2(cur.due - cur.paid)) : s.left;
    return { section: "cashflow", id: e.id, name: e.person, currency: e.currency, left: s.left, suggest, label: `${e.direction === "RECEIVABLE" ? "You lent" : "You borrowed"} ${formatMoney(e.amount, e.currency)}${e.description ? ` · ${e.description}` : ""} (${formatMoney(s.left, e.currency)} left)` };
  };
  async function removePayment(section: "cashflow" | "loans", id: string, p: PaymentDto, currency: string) {
    if (!window.confirm(`Remove the ${formatMoney(p.amount, currency)} payment made on ${day(p.paidOn, true)}? Its proof moves to Files › Trash.`)) return;
    const res = await send(`/api/banking/${section}/${encodeURIComponent(id)}/payments/${encodeURIComponent(p.id)}`, "DELETE");
    if (res.error) setError(res.error); else load();
  }
  async function setRollover(section: "cashflow" | "loans", id: string, rollover: Rollover) {
    const res = await send(`/api/banking/${section}`, "PATCH", { id, interestRollover: rollover });
    if (res.error) setError(res.error); else load();
  }
  const payments = (section: "cashflow" | "loans", id: string, list: PaymentDto[], currency: string) => (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">Payments</p>
      {list.length ? (
        <ul className="flex flex-col divide-y divide-line">
          {[...list].reverse().map((p) => (
            <li key={p.id} className="flex flex-col gap-1.5 py-2 text-xs">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-muted">{day(p.paidOn, true)}{p.note ? ` · ${p.note}` : ""}</span>
                <span className="flex shrink-0 items-center gap-1"><b className="tabular-nums">{formatMoney(p.amount, currency)}</b>
                  {p.files.length < 5 && <button type="button" onClick={() => setProof({ parent: section === "cashflow" ? "cashflowPayment" : "loanPayment", parentId: p.id, room: 5 - p.files.length })} className="hit rounded-full px-2 py-1 font-bold text-accent hover:bg-surface-muted">+ Proof</button>}
                  <button type="button" onClick={() => removePayment(section, id, p, currency)} aria-label={`Remove the payment of ${day(p.paidOn, true)}`} className="hit grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-expense">✕</button></span>
              </span>
              <Thumbs files={p.files} size={40} onRemove={async (f) => { if (window.confirm(`Remove ${f.name}? It moves to Files › Trash.`)) { const r = await send(`/api/banking/attachments?id=${encodeURIComponent(f.id)}`, "DELETE"); if (r.error) setError(r.error); else load(); } }} />
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-muted">No payments yet.</p>}
    </div>
  );

  if (entries === null || loans === null) return <p className="rounded-card bg-surface p-6 text-center text-sm text-muted shadow-card">Loading…</p>;

  // ----- One person: the whole story -----
  const person = view.kind === "person" ? people.find((p) => p.key === view.key) : undefined;
  if (view.kind === "person" && person) {
    const es = [...person.entries].sort((a, b) => Number(st(b).left > 0) - Number(st(a).left > 0) || entryDate(b).localeCompare(entryDate(a)));
    const R = es.filter((e) => e.direction === "RECEIVABLE"), P = es.filter((e) => e.direction === "PAYABLE");
    const withInterest = es.filter((e) => e.interestStyle !== "NONE");
    const behind = es.filter((e) => st(e).left > 0 && st(e).pill.id === "overdue");
    const paidBack = (list: Entry[]) => perCurrency(list.flatMap((e) => e.payments.map((p) => ({ currency: e.currency, amount: p.amount }))));
    const todayText = person.net.length ? `${person.name}: ${person.net.map(([c, v]) => `${v > 0 ? "owes you" : "you owe"} ${formatMoney(Math.abs(v), c)}`).join(", ")}${behind.length ? `; ${behind.map((e) => st(e).pill.text).join(", ")}` : ""}` : "All settled";
    return (
      <div className="flex flex-col gap-5">
        <button type="button" onClick={() => go({ kind: "list" })} className="hit inline-flex h-10 items-center gap-1 self-start rounded-full bg-surface-muted ps-3 pe-4 text-sm font-bold hover:bg-container"><span aria-hidden>‹</span> All people</button>
        <header className="flex flex-wrap items-center gap-4">
          <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-container text-xl font-bold text-on-container">{initial(person.name)}</span>
          <div className="min-w-0 flex-1"><h2 className="truncate text-2xl font-extrabold" title={person.name}>{person.name}</h2><p className="text-sm">{netText(person.net)}</p></div>
          <div className="flex w-full gap-2 sm:w-auto">
            {person.open.length > 0 && <button type="button" onClick={() => setPaying([...person.open].sort((a, b) => URGENCY[st(a).pill.id] - URGENCY[st(b).pill.id]).map(payTarget))} className="h-10 flex-1 rounded-full bg-accent px-4 text-sm font-bold text-on-accent sm:flex-none">Record payment</button>}
            <button type="button" onClick={() => setEditing({ entry: null, person: person.name })} className="h-10 flex-1 rounded-full bg-surface-muted px-4 text-sm font-bold hover:bg-container sm:flex-none">+ Add</button>
          </div>
        </header>
        {es.filter((e) => st(e).left > 0).map((e) => <IouDraft key={e.id} entry={e} remaining={st(e).left} />)}
        <Stats cells={[
          ["You lent", R.length ? perCurrency(R.map((e) => ({ currency: e.currency, amount: e.amount }))) : "—", R.length ? `${paidBack(R).join(" · ") || "nothing"} paid back` : "", "text-income"],
          ["You borrowed", P.length ? perCurrency(P.map((e) => ({ currency: e.currency, amount: e.amount }))) : "—", P.length ? `${paidBack(P).join(" · ") || "nothing"} repaid` : "", "text-expense"],
          ["Interest so far", withInterest.length ? perCurrency(withInterest.map((e) => ({ currency: e.currency, amount: st(e).s?.charged ?? 0 }))) : "—", withInterest.length ? withInterest.map((e) => rateShort(e.interestStyle, e.interestRate ?? 0)).join(" · ") : "No interest"],
          ["Behind", behind.length ? behind.map((e) => st(e).pill.text.replace(" behind", "")) : "Nothing", behind.length ? "unpaid from past months" : "up to date", behind.length ? "text-expense" : ""],
        ]} />
        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-label={`Loans with ${person.name}`} className="rounded-card bg-surface p-3 shadow-card">
            <h3 className="px-2 pb-1 pt-1 text-lg font-extrabold">Loans with {person.name} <span className="text-sm font-semibold text-muted">{es.length}</span></h3>
            <ul className="flex flex-col divide-y divide-line">
              {es.map((e) => {
                const s = st(e), isOpen = open === e.id, t = s.terms;
                return (
                  <li key={e.id} className="py-1">
                    <button type="button" onClick={() => setOpen(isOpen ? null : e.id)} aria-expanded={isOpen} className="hit flex w-full items-start gap-3 rounded-2xl px-2 py-2.5 text-start hover:bg-surface-muted">
                      <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${e.direction === "RECEIVABLE" ? "bg-tint-mint text-income" : "bg-tint-peach text-expense"}`}>{e.direction === "RECEIVABLE" ? "▲" : "▼"}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold" title={e.description ?? ""}>{e.direction === "RECEIVABLE" ? "You lent" : "You borrowed"}{e.description ? ` · ${e.description}` : ""}</span>
                        <span className="block truncate text-xs text-muted">{formatMoney(e.amount, e.currency)} on {day(entryDate(e), true)}{scheduled(t) ? ` · ${t.style === "NONE" ? "no interest" : rateShort(t.style, t.rate)}${t.monthly ? `, ${formatMoney(t.monthly, e.currency)}/month` : ", interest only"}` : e.dueDate ? ` · due back ${day(e.dueDate)}` : ""}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1"><span className={`text-sm font-bold tabular-nums ${s.left === 0 ? "text-muted line-through" : e.direction === "RECEIVABLE" ? "text-income" : "text-expense"}`}>{formatMoney(s.left || e.amount, e.currency)}</span><PillTag pill={s.pill} /></span>
                    </button>
                    {isOpen && (
                      <div className="flex flex-col gap-4 px-2 pb-3 pt-2">
                        {e.files.length > 0 && <div><p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">Documents</p><Thumbs files={e.files} size={56} /></div>}
                        {s.s && <Breakdown s={s.s} terms={t} currency={e.currency} onRollover={(r) => setRollover("cashflow", e.id, r)} />}
                        {payments("cashflow", e.id, e.payments, e.currency)}
                        <div className="flex flex-wrap gap-2">
                          {s.left > 0 && <button type="button" onClick={() => setPaying([payTarget(e)])} className="hit h-9 rounded-full bg-accent px-3.5 text-xs font-bold text-on-accent">Record payment</button>}
                          <button type="button" onClick={() => setEditing({ entry: e })} className="hit h-9 rounded-full bg-surface-muted px-3.5 text-xs font-bold hover:bg-container">Edit or delete</button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <section aria-label="The story" className="rounded-card bg-surface p-4 shadow-card">
            <h3 className="pb-3 text-lg font-extrabold">The story</h3>
            <Story events={storyFor(es.map((e) => ({ kind: "person", name: person.name, direction: e.direction, currency: e.currency, amount: e.amount, date: entryDate(e), description: e.description, payments: e.payments, files: e.files, terms: st(e).terms, dueDate: e.dueDate })), todayText, today)} />
          </section>
        </div>
        {editing && <EntryForm entry={editing.entry} person={editing.person} onClose={() => setEditing(null)} onSaved={done} />}
        {paying && <PaymentForm targets={paying} onClose={() => setPaying(null)} onSaved={done} />}
        {proof && <ProofForm {...proof} onClose={() => setProof(null)} onSaved={done} />}
      </div>
    );
  }

  // ----- One bank loan -----
  const loan = view.kind === "loan" ? bankLoans.find((l) => l.id === view.id) : undefined;
  if (view.kind === "loan" && loan) {
    const ls = loanState(loan, today), money = (n: number) => formatMoney(n, loan.currency);
    const payoff = ls.left === 0 ? "Paid off" : Number.isFinite(ls.left) ? monthYear(addMonths(today, ls.left)) : "Never at this rate";
    return (
      <div className="flex flex-col gap-5">
        <button type="button" onClick={() => go({ kind: "list" })} className="hit inline-flex h-10 items-center gap-1 self-start rounded-full bg-surface-muted ps-3 pe-4 text-sm font-bold hover:bg-container"><span aria-hidden>‹</span> Bank loans</button>
        <header className="flex flex-wrap items-center gap-4">
          <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-tint-peach text-2xl">🏦</span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-extrabold" title={loan.lender}>{loan.lender}</h2>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">{String(loan.loanType ?? "").replace(/_/g, " ")}{ls.terms && ls.terms.style !== "NONE" && <span className="rounded-full bg-tint-yellow px-2 py-0.5 text-[11px] font-bold text-fg">{rateShort(ls.terms.style, ls.terms.rate)}</span>}<PillTag pill={ls.pill} /></p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            {ls.balance > 0 && ls.terms && <button type="button" onClick={() => { const cur = ls.s?.months.find((m) => m.current); setPaying([{ section: "loans", id: loan.id, name: loan.lender, currency: loan.currency, left: ls.balance, suggest: cur && cur.due - cur.paid > 0 ? Math.min(ls.balance, r2(cur.due - cur.paid)) : ls.balance, label: loan.lender }]); }} className="h-10 flex-1 rounded-full bg-accent px-4 text-sm font-bold text-on-accent sm:flex-none">Record payment</button>}
            {loan.files.length < 5 && <button type="button" onClick={() => setProof({ parent: "loans", parentId: loan.id, room: 5 - loan.files.length })} className="h-10 flex-1 rounded-full bg-surface-muted px-4 text-sm font-bold hover:bg-container sm:flex-none">+ Documents</button>}
          </div>
        </header>
        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        {!ls.terms || !ls.s ? (
          <>
            <Stats cells={[["Balance", money(loan.currentBalance), "typed in"], ["Borrowed", loan.originalAmount ? money(loan.originalAmount) : "—", ""], ["Monthly", loan.monthlyPayment ? money(loan.monthlyPayment) : "—", ""], ["Rate", loan.interestRate ? `${loan.interestRate}%` : "—", ""]]} />
            <p className="rounded-card bg-surface p-5 text-sm shadow-card">This loan's balance is typed in. Add the amount borrowed, a start date and an end date (or a monthly payment) under “Add or edit long-term loans” to work it out month by month from its payments.</p>
            {loan.payments.length > 0 && <section className="rounded-card bg-surface p-4 shadow-card">{payments("loans", loan.id, loan.payments, loan.currency)}</section>}
          </>
        ) : (
          <>
            <Stats cells={[
              ["Balance now", money(ls.balance), `of ${money(loan.originalAmount ?? 0)} borrowed`],
              [loan.monthlyPayment ? "Monthly payment" : "EMI", money(ls.terms.monthly ?? 0), loan.startDate && loan.endDate ? `${monthsBetween(keyOf(loan.startDate)!, keyOf(loan.endDate)!)} months from ${monthYear(loan.startDate)}` : "agreed"],
              ["Interest paid", money(ls.s.interestPaid), `${money(ls.s.charged)} charged so far`],
              ["Paid off by", payoff, Number.isFinite(ls.left) && ls.left > 0 ? `${ls.left} more payments` : ls.left === 0 ? "" : "the payment doesn't cover the interest", Number.isFinite(ls.left) ? "" : "text-expense"],
            ]} />
            {!loan.payments.length && <p className="text-sm text-muted">The balance stays as typed in until the first payment is recorded here; from then on it's worked out from the payments.</p>}
            <PayoffComparison loans={[loan]} />
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
              <section aria-label="Monthly breakdown" className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
                {loan.files.length > 0 && <div><p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">Documents</p><Thumbs files={loan.files} size={56} onRemove={async (f) => { if (window.confirm(`Remove ${f.name}? It moves to Files › Trash.`)) { const r = await send(`/api/banking/attachments?id=${encodeURIComponent(f.id)}`, "DELETE"); if (r.error) setError(r.error); else load(); } }} /></div>}
                <Breakdown s={ls.s} terms={ls.terms} currency={loan.currency} loan onRollover={(r) => setRollover("loans", loan.id, r)} />
                {payments("loans", loan.id, loan.payments, loan.currency)}
              </section>
              <section aria-label="The story" className="rounded-card bg-surface p-4 shadow-card">
                <h3 className="pb-3 text-lg font-extrabold">The story</h3>
                <Story events={storyFor([{ kind: "loan", name: loan.lender, direction: "PAYABLE", currency: loan.currency, amount: loan.originalAmount ?? 0, date: ls.terms.start, description: String(loan.loanType ?? "").replace(/_/g, " ") || null, payments: loan.payments, files: loan.files, terms: ls.terms, dueDate: null }], ls.balance === 0 ? "Paid off" : `${money(ls.balance)} left${ls.s.behind > 0.004 ? `, ${money(ls.s.behind)} behind` : ""}`, today)} />
              </section>
            </div>
          </>
        )}
        {paying && <PaymentForm targets={paying} onClose={() => setPaying(null)} onSaved={done} />}
        {proof && <ProofForm {...proof} onClose={() => setProof(null)} onSaved={done} />}
      </div>
    );
  }

  // ----- The list: the net position, then people or bank loans -----
  const currencies = [...new Set(list.filter((e) => st(e).left > 0).map((e) => e.currency))];
  const loansLeft = perCurrency(bankLoans.map((l) => ({ currency: l.currency, amount: loanState(l, today).balance })));
  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Net position" className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
        {currencies.length ? currencies.map((c, i) => {
          const r = list.filter((e) => e.direction === "RECEIVABLE" && e.currency === c).reduce((s, e) => s + st(e).left, 0);
          const p = list.filter((e) => e.direction === "PAYABLE" && e.currency === c).reduce((s, e) => s + st(e).left, 0);
          const net = r - p, total = r + p;
          return (
            <div key={c} className={`flex flex-col gap-2 ${i ? "border-t border-line pt-4" : ""}`}>
              <p className="text-sm"><span className={`text-[26px] font-extrabold tabular-nums ${net >= 0 ? "text-income" : "text-expense"}`}>{formatMoney(Math.abs(net), c)}</span> <span className="font-semibold">{net >= 0 ? "net owed to you" : "net you owe"}</span></p>
              <div className="flex h-3 overflow-hidden rounded-full bg-surface-muted" role="img" aria-label={`${formatMoney(r, c)} owed to you, ${formatMoney(p, c)} you owe`}>
                <div className="bg-income" style={{ width: `${total ? (r / total) * 100 : 0}%` }} /><div className="bg-expense" style={{ width: `${total ? (p / total) * 100 : 0}%` }} />
              </div>
              <div className="flex justify-between gap-3 text-xs"><span><b className="text-income">▲ {formatMoney(r, c)}</b> owed to you</span><span><b className="text-expense">▼ {formatMoney(p, c)}</b> you owe</span></div>
            </div>
          );
        }) : <div><p className="text-[26px] font-extrabold">All square</p><p className="text-sm text-muted">Nobody owes anybody.</p></div>}
      </section>
      <div className="flex gap-1 rounded-full bg-surface-muted p-1" role="group" aria-label="Show">
        {([["people", `People (${people.length})`], ["loans", `Bank loans (${bankLoans.length})`]] as const).map(([id, text]) => (
          <button key={id} type="button" aria-pressed={seg === id} onClick={() => setSeg(id)} className={`hit h-10 flex-1 rounded-full text-sm font-bold ${seg === id ? "bg-container text-on-container" : "text-fg"}`}>{text}</button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-expense">{error}</p>}
      {seg === "people" ? (
        <section aria-label="People" className="flex flex-col gap-3">
          <div className="flex items-center gap-3 px-1"><p className="me-auto text-sm text-muted">Everyone you've lent to or borrowed from. Open a person for the whole story.</p>
            <button type="button" onClick={() => setEditing({ entry: null })} className="h-9 shrink-0 rounded-full bg-accent px-3.5 text-xs font-bold text-on-accent">+ Add</button></div>
          {people.length ? (
            <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              {people.map((p) => {
                const next = p.entries.filter((e) => st(e).left > 0 && st(e).s?.nextBy).map((e) => ({ s: st(e).s!, c: e.currency })).sort((a, b) => a.s.nextBy!.localeCompare(b.s.nextBy!))[0];
                return (
                  <button key={p.key} type="button" onClick={() => go({ kind: "person", key: p.key })} className={`hit flex flex-col gap-3 rounded-card bg-surface p-4 text-start shadow-card hover:bg-surface-muted ${p.open.length ? "" : "opacity-70"}`}>
                    <span className="flex w-full items-center gap-3">
                      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-container text-base font-bold text-on-container">{initial(p.name)}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-base font-extrabold" title={p.name}>{p.name}</span><span className="block truncate text-xs">{netText(p.net)}</span></span>
                      <span aria-hidden className="shrink-0 text-xl text-muted">›</span>
                    </span>
                    <span className="flex w-full flex-wrap items-center gap-2 text-xs text-muted">{p.entries.length} {p.entries.length === 1 ? "loan" : "loans"}{p.worst && <PillTag pill={p.worst} />}{next && <span>Next: {formatMoney(next.s.nextDue, next.c)} by {day(next.s.nextBy!)}</span>}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-card bg-surface p-8 text-center shadow-card"><span aria-hidden className="text-3xl">🤝</span><p className="text-sm font-semibold">No money owed either way</p><p className="text-xs text-muted">Lent someone money, or borrowed some? Add it to keep track until it's paid back, with interest if you agreed any.</p></div>
          )}
        </section>
      ) : (
        <section aria-label="Long-term loans" className="flex flex-col gap-4">
          {bankLoans.length > 1 && <PayoffComparison loans={bankLoans.filter((item) => item.currency === bankLoans[0].currency)} />}
          <div className="rounded-card bg-surface p-3 shadow-card">
            <p className="px-2 pb-1 pt-1 text-sm text-muted">{loansLeft.length ? `${loansLeft.join(" · ")} left` : "No long-term loans yet."}</p>
            {bankLoans.length > 0 && (
              <ul className="flex flex-col divide-y divide-line">
                {bankLoans.map((l) => {
                  const ls = loanState(l, today), total = l.originalAmount ?? l.currentBalance, done = Math.max(0, total - ls.balance);
                  return (
                    <li key={l.id}>
                      <button type="button" onClick={() => go({ kind: "loan", id: l.id })} className="hit flex w-full flex-col gap-2 rounded-2xl px-2 py-3 text-start hover:bg-surface-muted">
                        <span className="flex w-full items-start gap-3">
                          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint-peach text-lg">🏦</span>
                          <span className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-1.5"><span className="truncate text-sm font-semibold" title={l.lender}>{l.lender}</span>{ls.terms && ls.terms.style !== "NONE" && <span className="shrink-0 rounded-full bg-tint-yellow px-1.5 py-0.5 text-[10px] font-bold">{rateShort(ls.terms.style, ls.terms.rate)}</span>}</span>
                            <span className="block truncate text-xs text-muted">{[String(l.loanType ?? "").replace(/_/g, " "), ls.terms?.monthly ? `${formatMoney(ls.terms.monthly, l.currency)}/month` : l.monthlyPayment ? `${formatMoney(l.monthlyPayment, l.currency)}/month` : ""].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1"><span className="text-sm font-bold tabular-nums">{ls.balance === 0 ? "Paid off" : formatMoney(ls.balance, l.currency)}</span><PillTag pill={ls.pill} /></span>
                        </span>
                        {l.originalAmount ? <span className="block w-full ps-[52px]"><span className="block h-1.5 overflow-hidden rounded-full bg-surface-muted"><span className={`block h-full rounded-full ${ls.balance > l.originalAmount ? "bg-expense" : "bg-accent"}`} style={{ width: `${Math.min(100, (done / total) * 100)}%` }} /></span></span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Manage label="Add or edit long-term loans" onClosed={load}><SectionView cfg={SECTIONS.loans} apiBase="/api/banking" docs={null} /></Manage>
        </section>
      )}
      {editing && <EntryForm entry={editing.entry} person={editing.person} onClose={() => setEditing(null)} onSaved={done} />}
      {paying && <PaymentForm targets={paying} onClose={() => setPaying(null)} onSaved={done} />}
    </div>
  );
}
