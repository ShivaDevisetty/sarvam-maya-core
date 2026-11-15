// Search everything (GET /api/search, the command palette): the parts with no database, so search.check.ts can run
// them under plain ts-node (no "@/" imports).

export type SearchItem = {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  domain?: string; // a listed brand's domain, for MerchantAvatar
  href: string; // the page, with ?open=<id> so the row is found, highlighted and opened there (SearchTarget)
  amount?: number; // shown with the account's money format
  currency?: string;
  date?: string; // ISO; shown with the account's date format
};
export type SearchGroup = { module: string; label: string; items: SearchItem[] };

// The groups in the order they're shown, each with `gate`: the page whose access decides who may search the group
// (roleCanOpen), which isn't always where its results open (the admin's bills open on Home, a member's in Budget).
export const SEARCH_GROUPS = [
  { module: "transactions", label: "Transactions", gate: "/budget" },
  { module: "accounts", label: "Accounts & Cards", gate: "/budget" },
  { module: "bills", label: "Bills & Subscriptions", gate: "/budget" },
  { module: "notes", label: "Notes & Goals", gate: "/notes" },
  { module: "people", label: "Contacts", gate: "/contacts" },
  { module: "trips", label: "Travel", gate: "/trips" },
  { module: "calendar", label: "Calendar", gate: "/calendar" },
  { module: "vault", label: "Vault", gate: "/vault" },
] as const;
export type SearchModule = (typeof SEARCH_GROUPS)[number]["module"];

export const PER_GROUP = 5;

// What was typed, as a search: control characters out, single-spaced, trimmed, at most 60 whole characters; null when
// shorter than 2.
export function searchText(raw: string | null): string | null {
  const q = Array.from((raw ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).slice(0, 60).join("").trim();
  return Array.from(q).length >= 2 ? q : null;
}

// A typed amount ("499", "1,299.50", "$12", "₹ 250", "Rs. 99") → the number, so transactions, balances and bills match
// by amount too; null for anything else ("PS5" and "B12" stay words).
export function amountOf(q: string): number | null {
  const s = q.replace(/^(?:[$₹€£¥]|rs\.?|inr|usd|eur|gbp)\s*/i, "").replace(/,/g, "");
  return /^\d{1,12}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

// Several kinds in one group, taking turns, so one kind with many matches doesn't crowd the others out.
export function interleave<T>(lists: T[][], max: number): T[] {
  const out: T[] = [];
  for (let i = 0; out.length < max && lists.some((l) => i < l.length); i++) {
    for (const l of lists) if (i < l.length && out.length < max) out.push(l[i]);
  }
  return out;
}

// Up to `max` characters of a note around the first match, on one line.
export function snippet(text: string, q: string, max = 90): string {
  const flat = (text ?? "").replace(/<[^>]*>/g, " ").replace(/[#*_`>\[\]]/g, "").replace(/\s+/g, " ").trim();
  const at = flat.toLowerCase().indexOf(q.toLowerCase());
  if (flat.length <= max) return flat;
  const start = Math.max(0, Math.min(at < 0 ? 0 : at - 20, flat.length - max));
  return `${start > 0 ? "…" : ""}${flat.slice(start, start + max).trim()}…`;
}

const enc = encodeURIComponent;
const day = (d: Date) => d.toISOString().slice(0, 10);

// Where each result opens. The page reads the extra parameters it needs to show the row (Budget's month and
// currency, Net Worth's tab, the calendar's day); ?open= is the row to find.
export const searchHref = {
  transaction: (id: string, date: Date, currency: string) => `/budget?tab=transactions&month=${day(date).slice(0, 7)}&currency=${enc(currency)}&open=${enc(id)}`,
  spendingAccount: (id: string) => `/budget?tab=accounts&open=${enc(id)}`,
  bankAccount: (id: string) => `/banking?tab=accounts&open=${enc(id)}`,
  card: (id: string) => `/banking?tab=cards&open=${enc(id)}`,
  upcoming: (id: string) => `/dashboard?open=${enc(id)}`, // the admin's Home sheet
  budgetTab: (tab: "subscriptions" | "scheduled") => `/budget?tab=${tab}`, // a member's bills and renewals (ADR 0019)
  note: (id: string) => `/notes?open=${enc(id)}`,
  task: (id: string, list: string, completed: boolean) => `/tasks?${completed ? "view=completed" : `list=${enc(list)}`}&open=${enc(id)}`,
  milestone: (id: string) => `/profile/journey?open=${enc(id)}`,
  ticket: (id: string) => `#support=${enc(id)}`, // the member's support drawer, opened over the current page (SUPPORT_HREF)
  contact: (id: string) => `/contacts?open=${enc(id)}`,
  trip: (id: string) => `/trips?open=${enc(id)}`,
  event: (id: string, startsAt: Date) => `/calendar?at=${enc(startsAt.toISOString())}&open=${enc(id)}`, // the browser finds its local day
  vault: (id: string) => `/vault?item=${enc(id)}`, // the Vault's own deep link, opened once it's unlocked
};

// A support ticket's href: the palette opens the drawer with an event instead of navigating.
export const SUPPORT_HREF = /^#support=(.+)$/;

// The groups that have results, in display order.
export function grouped(found: Partial<Record<SearchModule, SearchItem[]>>): SearchGroup[] {
  return SEARCH_GROUPS.flatMap(({ module, label }) => (found[module]?.length ? [{ module, label, items: found[module]! }] : []));
}
