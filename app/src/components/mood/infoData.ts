// Data for the Dashboard's bottom info bar. Each loader returns null when the signed-in user has no
// permission for the source module (401/403), so the bar hides that section instead of showing a zero.

export type Reminder = { title: string; due: Date; source: "deadline" | "family" | "reminder" };
export type RemindersInfo = { dueToday: number; next: Reminder | null };
export type SavingsInfo = { usd: number | null; inr: number | null };

async function getJson(url: string): Promise<{ ok: true; data: any } | { ok: false; forbidden: boolean }> {
  try {
    const r = await fetch(url);
    if (r.ok) return { ok: true, data: await r.json() };
    return { ok: false, forbidden: r.status === 401 || r.status === 403 };
  } catch {
    return { ok: false, forbidden: false };
  }
}

// ---- Reminders: the one place to add sources ----
async function fromDeadlines(): Promise<Reminder[] | null> {
  const res = await getJson("/api/deadlines");
  if (!res.ok) return res.forbidden ? null : [];
  return (res.data as { title: string; dueDate: string; completed: boolean }[])
    .filter((d) => !d.completed)
    .map((d) => ({ title: d.title, due: new Date(d.dueDate), source: "deadline" as const }));
}
// TODO: Family (birthdays, anniversaries) and Reminders aren't built yet. Replace these stubs with their real
// queries when they are; nothing else in the bar needs to change. They return nothing rather than sample data,
// so the bar never shows made-up reminders.
async function fromFamily(): Promise<Reminder[]> { return []; }
async function fromReminders(): Promise<Reminder[]> { return []; }

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export async function loadReminders(now = new Date()): Promise<RemindersInfo | null> {
  const deadlines = await fromDeadlines();
  if (deadlines === null) return null; // no Deadlines permission: hide the section
  const all = [...deadlines, ...(await fromFamily()), ...(await fromReminders())];
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const upcoming = all.filter((r) => r.due >= startOfToday).sort((a, b) => a.due.getTime() - b.due.getTime());
  return { dueToday: all.filter((r) => sameDay(r.due, now)).length, next: upcoming[0] ?? null };
}

// ---- Savings: net worth per currency, the same rule as the Banking Overview (never converted or added) ----
export async function loadSavings(): Promise<SavingsInfo | null> {
  const res = await getJson("/api/banking/snapshots?months=1&currency=ALL");
  if (!res.ok) return res.forbidden ? null : { usd: null, inr: null };
  const latest = (code: string) => { const rows = res.data.currencies?.[code] as { net: number }[] | undefined; return rows?.length ? rows[rows.length - 1].net : null; };
  return { usd: latest("USD"), inr: latest("INR") };
}

export const formatUsd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
export const formatInr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
