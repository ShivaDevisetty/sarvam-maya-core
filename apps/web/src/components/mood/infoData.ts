// Data for the Dashboard's bottom info bar. Each loader returns null when the signed-in user has no
// permission for the source module (401/403), so the bar hides that section instead of showing a zero.

export type Reminder = { title: string; due: Date; source: "task" | "reminder" };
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
// Unfinished To-Do tasks with a date (deadlines live in To-Do now).
async function fromTasks(): Promise<Reminder[] | null> {
  const res = await getJson("/api/tasks?view=planned");
  if (!res.ok) return res.forbidden ? null : [];
  return (res.data as { title: string; dueDate: string | null; completed: boolean }[])
    .filter((t) => !t.completed && t.dueDate)
    .map((t) => ({ title: t.title, due: new Date(t.dueDate!), source: "task" as const }));
}

async function fromReminders(): Promise<Reminder[]> { return []; }

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export async function loadReminders(now = new Date()): Promise<RemindersInfo | null> {
  const deadlines = await fromTasks();
  if (deadlines === null) return null; // no Deadlines permission: hide the section
  const all = [...deadlines, ...(await fromReminders())];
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
