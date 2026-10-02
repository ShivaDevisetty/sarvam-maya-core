// Contacts: fields and validation for /api/contacts (the shared section engine in
// lib/bankingServer), and the date helpers the page uses. The page itself is an Identity-style table + blade.
import type { Option, Row, SectionConfig } from "@/lib/bankingSections";
import { NO_YEAR } from "@/lib/vcard";

const opts = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

export const RELATIONSHIPS = opts([["family", "Family"], ["friend", "Friend"], ["colleague", "Colleague"], ["professional", "Professional"], ["neighbour", "Neighbour"], ["other", "Other"]]);

// Days until the next yearly occurrence of a YYYY-MM-DD date (0 = today), and how many years it will mark
// (null for a date saved without a year, e.g. an iPhone birthday with no year: lib/vcard NO_YEAR).
export function nextOccurrence(iso: string | null | undefined, today = new Date()) {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let next = new Date(start.getFullYear(), m - 1, d);
  if (next < start) next = new Date(start.getFullYear() + 1, m - 1, d);
  return { days: Math.round((next.getTime() - start.getTime()) / 86400000), years: y === NO_YEAR ? null : next.getFullYear() - y, date: next };
}

export const when = (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);
const shortDate = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// A stored date for display: "12 Jun 1985", or "29 Feb" when it was saved without a year.
export const contactDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(y === NO_YEAR ? {} : { year: "numeric" }) });
};
// Whole days since a YYYY-MM-DD date (local calendar).
export const daysSince = (iso: string, today = new Date()) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(y, m - 1, d).getTime()) / 86400000); };

export const CONTACTS: SectionConfig<"contacts"> = {
  key: "contacts", label: "Contacts", singular: "contact",
  title: (r) => r.name,
  subtitle: (r) => [RELATIONSHIPS.find((o) => o.value === r.relationship)?.label, r.company, r.city].filter(Boolean).join(" · "),
  amountKey: "birthday", amountLabel: "Next birthday",
  filterKey: "relationship", defaultDocType: "other", layout: "cards", orderBy: { name: "asc" },
  fields: [
    { key: "name", label: "Name", kind: "text", required: true, placeholder: "Full name" },
    { key: "relationship", label: "Relationship", kind: "select", required: true, default: "friend", options: RELATIONSHIPS },
    { key: "phone", label: "Phone", kind: "text", placeholder: "+91 98xxx xxxxx" },
    { key: "email", label: "Email", kind: "text", placeholder: "name@example.com" },
    { key: "birthday", label: "Birthday", kind: "date" },
    { key: "anniversary", label: "Anniversary", kind: "date" },
    { key: "company", label: "Company or role", kind: "text", placeholder: "Family doctor, Infosys" },
    { key: "city", label: "City", kind: "text" },
    { key: "lastContacted", label: "Last in touch", kind: "date" },
    { key: "notes", label: "Notes", kind: "longtext" },
  ],
  summary: (rows) => {
    const soon = rows.map((r) => ({ r, n: nextOccurrence(r.birthday) })).filter((x) => x.n && x.n.days <= 30).sort((a, b) => a.n!.days - b.n!.days);
    const stale = rows.filter((r) => r.lastContacted && (Date.now() - Date.parse(r.lastContacted)) / 86400000 > 90).length;
    return [
      { label: "Contacts", value: String(rows.length), sublabel: `${rows.filter((r) => r.relationship === "family").length} family` },
      { label: "Birthdays in 30 days", value: String(soon.length), sublabel: soon[0] ? `Next: ${soon[0].r.name}, ${when(soon[0].n!.days)}` : "None coming up" },
      { label: "Not in touch for 90+ days", value: String(stale) },
    ];
  },
};
