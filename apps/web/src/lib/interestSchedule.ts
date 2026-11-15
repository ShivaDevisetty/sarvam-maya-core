// Interest on money owed between people and on long-term loans, worked out when read and never stored per month
// (ADR 0020). The same rules serve Budget › Loans' people, its bank loans and the routes that cap a payment.
// No @/ imports: check:budget runs it under plain ts-node.

export const INTEREST_STYLES = ["NONE", "IN_MONTHLY", "US_APR", "UK_AER", "UK_APR"] as const;
export type InterestStyle = (typeof INTEREST_STYLES)[number];
export const ROLLOVERS = ["SIMPLE", "COMPOUND"] as const;
export type Rollover = (typeof ROLLOVERS)[number];
export type Payment = { amount: number; paidOn: string };
export type Terms = { style: InterestStyle; rate: number; rollover: Rollover; start: string; monthly: number | null };

export const r2 = (n: number) => Math.round(n * 100) / 100;

// The monthly rate as a fraction. Indian vaddi is quoted a month; a US APR (and an Indian bank's % p.a.) is a yearly
// rate divided by 12; a UK AER, and a UK APR (by law also an effective yearly rate), become the monthly rate that
// compounds to them.
export function monthlyRate(style: InterestStyle, rate: number) {
  if (style === "IN_MONTHLY") return rate / 100;
  if (style === "US_APR") return rate / 1200;
  if (style === "UK_AER" || style === "UK_APR") return Math.pow(1 + rate / 100, 1 / 12) - 1;
  return 0;
}

// Calendar months on date keys (YYYY-MM-DD): 31 Jan + 1 month is the last day of February.
export function addMonths(key: string, n: number) {
  const [y, m, d] = key.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}
export const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export function monthsBetween(a: string, b: string) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

// The EMI that clears `amount` over `months` at the monthly rate (no interest: the amount over the months).
export function emi(amount: number, style: InterestStyle, rate: number, months: number) {
  if (!(months > 0) || !(amount > 0)) return null;
  const m = monthlyRate(style, rate);
  return r2(m === 0 ? amount / months : (amount * m) / (1 - Math.pow(1 + m, -months)));
}

// Whether an entry or loan is worked out month by month: it has interest or an instalment.
export const scheduled = (t: Terms | null): t is Terms => Boolean(t && (t.style !== "NONE" || t.monthly));

export type Month = {
  from: string; to: string; // to: the first day of the next month
  open: number; interestIn: number; interest: number; carriedIn: number; due: number; paid: number; carriedOut: number;
  state: "paid" | "partial" | "unpaid" | "due" | "next" | "none"; current: boolean; next: boolean; behindOut: number;
};
export type Schedule = {
  months: Month[]; owed: number; principal: number; interestOwed: number; interestPaid: number; charged: number;
  behind: number; nextDue: number; nextBy: string | null;
};

// Month k runs from start + k months to the day before start + k + 1 months. Each month's interest is charged on the
// principal at its start and is due by its end. Payments go to unpaid interest first, then the principal. What's
// left unpaid carries into the next month: SIMPLE keeps unpaid interest apart (it earns nothing), COMPOUND adds it to
// the principal. An instalment (monthly) also makes part of the principal due each month. "Behind" is the running
// shortfall of each finished month's own charge; a payment this month clears the oldest shortfall first.
export function schedule(amount: number, payments: Payment[], t: Terms, today: string): Schedule {
  const m = monthlyRate(t.style, t.rate);
  let P = amount, Ip = 0, Ap = 0, owed = amount, behind = 0, interestPaid = 0, charged = 0;
  const months: Month[] = [];
  const payIn = (from: string, to: string) => r2(payments.filter((p) => p.paidOn >= from && p.paidOn < to).reduce((s, p) => s + p.amount, 0));
  for (let k = 0; k < 1200; k++) {
    const from = addMonths(t.start, k), to = addMonths(t.start, k + 1);
    const next = from > today, current = !next && today < to;
    const open = P, interestIn = Ip, carriedIn = r2(Ip + Ap);
    const interest = r2(P * m);
    const inst = t.monthly ? Math.max(0, Math.min(r2(P - Ap), r2(t.monthly - interest))) : 0;
    const due = r2(Ip + interest + Ap + inst);
    const paid = next ? 0 : payIn(k === 0 ? "0000-00-00" : from, to); // a payment before the start counts in month 1
    const owedInt = r2(Ip + interest), payInt = Math.min(paid, owedInt);
    const prinPaid = Math.min(r2(paid - payInt), P), unpaidInt = r2(owedInt - payInt);
    const carriedOut = r2(Math.max(0, due - paid));
    const state: Month["state"] = next ? "next" : due <= 0.004 ? "none" : paid >= due - 0.004 ? "paid" : paid > 0 ? "partial" : current ? "due" : "unpaid";
    const row: Month = { from, to, open, interestIn, interest, carriedIn, due, paid, carriedOut, state, current, next, behindOut: behind };
    months.push(row);
    if (next) break;
    interestPaid += payInt;
    charged += interest;
    if (!current) behind = r2(Math.max(0, behind + (due - carriedIn) - paid));
    row.behindOut = behind;
    Ap = r2(Math.max(0, Ap + inst - prinPaid));
    P = r2(P - prinPaid);
    if (t.rollover === "COMPOUND") { P = r2(P + unpaidInt); Ip = 0; } else Ip = unpaidInt;
    owed = r2(P + Ip);
    if (owed <= 0.004) { owed = 0; break; }
  }
  if (months.length && months[0].next) owed = amount; // hasn't started yet
  const cur = months.find((x) => x.current), nextRow = months.find((x) => x.next);
  return {
    months, owed, principal: P, interestOwed: Ip, interestPaid: r2(interestPaid), charged: r2(charged),
    behind: cur ? r2(Math.max(0, behind - cur.paid)) : 0,
    nextDue: nextRow ? nextRow.due : 0, nextBy: nextRow ? addDays(nextRow.to, -1) : null,
  };
}

// A bank loan's balance: what's owed after this month's payments, less this month's interest while it's still unpaid
// (it's due with this month's EMI, not part of the balance yet). Months left at the instalment; Infinity when it
// doesn't cover the interest.
export function loanBalance(s: Schedule) {
  const cur = s.months.find((x) => x.current);
  if (s.owed === 0 || !cur) return s.owed;
  const paidToThisMonth = Math.max(0, Math.min(cur.interest, cur.paid - cur.interestIn)); // carried interest is paid first
  return r2(s.owed - (cur.interest - paidToThisMonth));
}
export function monthsLeft(balance: number, t: Terms) {
  const m = monthlyRate(t.style, t.rate), pay = t.monthly ?? 0;
  if (balance <= 0) return 0;
  if (!(pay > 0)) return Infinity;
  // (less a hair: the EMI is rounded to the cent, which would otherwise leave a last payment of a few cents)
  if (m === 0) return Math.ceil(balance / pay - 0.001);
  return pay > balance * m ? Math.ceil(-Math.log(1 - (balance * m) / pay) / Math.log(1 + m) - 0.001) : Infinity;
}

export type Status = { id: "settled" | "overdue" | "soon" | "partial" | "open"; text: string };
// A scheduled entry's status, in the money formatter the caller passes.
export function scheduledStatus(s: Schedule, t: Terms, today: string, fmt: (n: number) => string): Status {
  const cur = s.months.find((x) => x.current);
  if (s.owed === 0) return { id: "settled", text: "Settled" };
  if (s.behind > 0.004) return { id: "overdue", text: `${fmt(s.behind)} behind` };
  if (!cur) return { id: "open", text: `Starts ${t.start}` };
  if (cur.state === "paid") return { id: "partial", text: "Paid this month" };
  const days = Math.round((Date.parse(addDays(cur.to, -1)) - Date.parse(today)) / 86400000);
  return { id: days <= 7 ? "soon" : "open", text: `${fmt(r2(cur.due - cur.paid))} due ${days === 0 ? "today" : `in ${days}d`}` };
}

// The story's months: runs of months paid in full fold into one line, and so do months that paid their own charge
// while an older shortfall stays ("kept up"); any other month stands on its own with its payments.
export type StoryMonth =
  | { kind: "paid"; first: number; last: number; date: string; total: number; due: number }
  | { kind: "kept"; first: number; last: number; date: string; total: number; behind: number }
  | { kind: "short"; n: number; date: string; due: number; paid: number; carried: number; from: string; to: string }
  | { kind: "current"; n: number; date: string; left: number; from: string; to: string };
export function storyMonths(s: Schedule): StoryMonth[] {
  const out: StoryMonth[] = [];
  let run: { kind: "paid" | "kept"; months: { row: Month; n: number }[] } | null = null;
  const flush = () => {
    if (!run) return;
    const a = run.months[0], b = run.months[run.months.length - 1], total = r2(run.months.reduce((t, x) => t + x.row.paid, 0));
    out.push(run.kind === "paid"
      ? { kind: "paid", first: a.n + 1, last: b.n + 1, date: addDays(b.row.to, -1), total, due: a.row.due }
      : { kind: "kept", first: a.n + 1, last: b.n + 1, date: addDays(b.row.to, -1), total, behind: b.row.behindOut });
    run = null;
  };
  s.months.forEach((row, n) => {
    if (row.next) return;
    const keptUp = row.paid > 0 && row.paid >= r2(row.due - row.carriedIn) - 0.004 && row.carriedOut > 0.004;
    const kind = row.current ? null : row.state === "paid" ? "paid" : keptUp ? "kept" : null;
    if (kind) {
      if (run && run.kind !== kind) flush();
      if (!run) run = { kind, months: [] };
      run.months.push({ row, n });
      return;
    }
    flush();
    if (row.current) {
      if (row.due - row.paid > 0.004) out.push({ kind: "current", n: n + 1, date: addDays(row.to, -1), left: r2(row.due - row.paid), from: row.from, to: row.to });
    } else if (row.state !== "none") {
      out.push({ kind: "short", n: n + 1, date: addDays(row.to, -1), due: row.due, paid: row.paid, carried: row.carriedOut, from: row.from, to: row.to });
    }
  });
  flush();
  return out;
}
