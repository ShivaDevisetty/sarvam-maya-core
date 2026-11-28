import { formatAmount } from "./display";
import { currentDisplay } from "./displayState";
import type { Option, Row, SectionConfig } from "./bankingSections";

export type BudgetSectionKey = "subscriptions" | "scheduled";

const opts = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));
const currency = { key: "currency", label: "Currency (3 letters)", kind: "currency" as const, required: true, default: "USD", placeholder: "USD" };

export function formatMoney(amount: number, code = "USD", opts: { short?: boolean } = {}) {
  try {
    const curr = new Intl.NumberFormat("en-US", { style: "currency", currency: code });
    const symbol = curr.formatToParts(0).find((part) => part.type === "currency")?.value ?? code;
    return formatAmount(amount, symbol, currentDisplay(), { currency: code, decimals: curr.resolvedOptions().maximumFractionDigits, ...opts });
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

function sumByCurrency(rows: Row[], pick: (row: Row) => number | null) {
  const totals = new Map<string, { total: number; count: number }>();
  for (const row of rows) {
    const value = pick(row);
    if (value === null || !row.currency) continue;
    const entry = totals.get(row.currency) ?? { total: 0, count: 0 };
    entry.total += value;
    entry.count += 1;
    totals.set(row.currency, entry);
  }
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b));
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const num = (value: unknown) => (typeof value === "number" ? value : Number(value) || 0);

function daysFromToday(isoDate: string) {
  if (!isoDate) return null;
  const target = new Date(isoDate.slice(0, 10) + "T00:00:00Z");
  const now = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  const diffTime = target.getTime() - now.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

export const SUBSCRIPTION_SECTION: SectionConfig<"subscriptions"> = {
  key: "subscriptions",
  label: "Subscriptions",
  singular: "subscription",
  title: (r) => r.name || "Untitled subscription",
  subtitle: (r) => {
    const cycle = typeof r.billingCycle === "string" ? r.billingCycle[0].toUpperCase() + r.billingCycle.slice(1) : "Monthly";
    const status = r.active === true || r.active === "true" ? "Active" : "Cancelled / Paused";
    return [cycle, status].filter(Boolean).join(" · ");
  },
  amountKey: "amount",
  amountLabel: "Subscription cost",
  formatAmount: (r) => {
    const val = Number(r.amount) || 0;
    const cu = r.currency ?? "USD";
    const cycle = r.billingCycle === "yearly" ? "yr" : r.billingCycle === "weekly" ? "wk" : r.billingCycle === "quarterly" ? "qtr" : "mo";
    return `${formatMoney(val, cu)}/${cycle}`;
  },
  filterKey: "billingCycle",
  defaultDocType: "other",
  layout: "cards",
  orderBy: { nextRenewal: "asc" },
  fields: [
    { key: "name", label: "Service name", kind: "text", required: true, placeholder: "Netflix, Spotify, AWS, Gym" },
    { key: "amount", label: "Cost", kind: "money", required: true },
    currency,
    {
      key: "billingCycle",
      label: "Billing cycle",
      kind: "select",
      required: true,
      default: "monthly",
      options: opts([["monthly", "Monthly"], ["yearly", "Yearly"], ["quarterly", "Quarterly"], ["weekly", "Weekly"]]),
    },
    { key: "nextRenewal", label: "Next renewal date", kind: "date", required: true },
    {
      key: "active",
      label: "Status",
      kind: "select",
      required: true,
      default: "true",
      options: opts([["true", "Active"], ["false", "Paused / Cancelled"]]),
    },
    { key: "notes", label: "Notes", kind: "longtext", placeholder: "Payment method, plan tier, cancellation rules..." },
    // Finance #16: when to cancel by, and where. Opening the link doesn't cancel anything.
    { key: "cancelBy", label: "Cancel by (optional)", kind: "date" },
    { key: "cancelUrl", label: "Cancellation link (optional)", kind: "text", placeholder: "https://…" },
  ],
  derived: (r) => {
    const out: { label: string; value: string }[] = [];
    const active = r.active === true || r.active === "true";
    if (active && r.cancelBy) {
      const days = daysFromToday(String(r.cancelBy));
      if (days !== null) out.push({ label: "Cancel by", value: days < 0 ? `Passed ${Math.abs(days)}d ago` : days === 0 ? "Today" : `In ${days} day${days === 1 ? "" : "s"}` });
    }
    if (r.nextRenewal) {
      const days = daysFromToday(String(r.nextRenewal));
      if (days !== null) {
        out.push({
          label: "Renewal",
          value: !active ? "Paused" : days < 0 ? `Overdue by ${Math.abs(days)}d` : days === 0 ? "Renews today" : `In ${days} day${days === 1 ? "" : "s"}`,
        });
      }
    }
    const val = Number(r.amount) || 0;
    const cu = r.currency ?? "USD";
    if (r.billingCycle === "yearly") {
      out.push({ label: "Monthly equiv.", value: formatMoney(Math.round((val / 12) * 100) / 100, cu) + "/mo" });
    } else if (r.billingCycle === "weekly") {
      out.push({ label: "Monthly equiv.", value: formatMoney(Math.round((val * 4.33) * 100) / 100, cu) + "/mo" });
    } else if (r.billingCycle === "quarterly") {
      out.push({ label: "Monthly equiv.", value: formatMoney(Math.round((val / 3) * 100) / 100, cu) + "/mo" });
    }
    return out;
  },
  summary: (rows) => {
    const activeRows = rows.filter((r) => r.active === true || r.active === "true");
    const monthlySumByCu = sumByCurrency(activeRows, (r) => {
      const a = Number(r.amount) || 0;
      if (r.billingCycle === "yearly") return a / 12;
      if (r.billingCycle === "weekly") return a * 4.33;
      if (r.billingCycle === "quarterly") return a / 3;
      return a;
    });
    return [
      ...monthlySumByCu.map(([code, { total, count }]) => ({
        label: `Monthly ${code}`,
        value: `${formatMoney(total, code)}/mo`,
        sublabel: `${plural(count, "active subscription")} · ${formatMoney(total * 12, code, { short: true })}/year`,
      })),
      { label: "Active services", value: `${activeRows.length}`, sublabel: `${rows.length - activeRows.length} paused or cancelled` },
    ];
  },
};

export const SCHEDULED_SECTION: SectionConfig<"scheduled"> = {
  key: "scheduled",
  label: "Scheduled Bills",
  singular: "bill",
  title: (r) => r.name || "Untitled bill",
  subtitle: (r) => {
    const rec = r.recurring === true || r.recurring === "true" ? "Recurring" : "One-off";
    const status = r.paid === true || r.paid === "true" ? "Paid" : "Pending";
    return [rec, status].filter(Boolean).join(" · ");
  },
  amountKey: "amount",
  amountLabel: "Amount due",
  formatAmount: (r) => formatMoney(Number(r.amount) || 0, r.currency ?? "USD"),
  filterKey: "paid",
  defaultDocType: "other",
  layout: "cards",
  orderBy: { dueDate: "asc" },
  fields: [
    { key: "name", label: "Bill / payment name", kind: "text", required: true, placeholder: "Electricity, Internet, Rent" },
    { key: "amount", label: "Amount", kind: "money", required: true },
    currency,
    { key: "dueDate", label: "Due date", kind: "date", required: true },
    {
      key: "recurring",
      label: "Frequency",
      kind: "select",
      required: true,
      default: "false",
      options: opts([["false", "One-time"], ["true", "Recurring"]]),
    },
    {
      key: "paid",
      label: "Payment status",
      kind: "select",
      required: true,
      default: "false",
      options: opts([["false", "Pending / Unpaid"], ["true", "Paid"]]),
    },
    {
      key: "shared",
      label: "Bill type",
      kind: "select",
      required: true,
      default: "false",
      options: opts([["false", "Personal"], ["true", "Shared / Split"]]),
    },
  ],
  derived: (r) => {
    const out: { label: string; value: string }[] = [];
    const paid = r.paid === true || r.paid === "true";
    if (r.dueDate) {
      const days = daysFromToday(String(r.dueDate));
      if (days !== null) {
        out.push({
          label: "Due status",
          value: paid ? "Paid" : days < 0 ? `Overdue by ${Math.abs(days)}d` : days === 0 ? "Due today" : `Due in ${days}d`,
        });
      }
    }
    out.push({ label: "Type", value: r.shared === true || r.shared === "true" ? "Shared split" : "Personal" });
    return out;
  },
  summary: (rows) => {
    const pending = rows.filter((r) => r.paid !== true && r.paid !== "true");
    const overdue = pending.filter((r) => {
      const days = daysFromToday(String(r.dueDate));
      return days !== null && days < 0;
    });
    const pendingSum = sumByCurrency(pending, (r) => num(r.amount));
    return [
      ...pendingSum.map(([code, { total, count }]) => ({
        label: `Pending ${code}`,
        value: formatMoney(total, code),
        sublabel: `${plural(count, "unpaid bill")}`,
      })),
      {
        label: "Overdue bills",
        value: `${overdue.length}`,
        sublabel: overdue.length > 0 ? "Requires urgent payment" : "All up to date",
      },
      {
        label: "Total tracked",
        value: `${rows.length}`,
        sublabel: `${rows.length - pending.length} marked paid`,
      },
    ];
  },
};

export const BUDGET_SECTIONS: Record<string, SectionConfig<any>> = {
  subscriptions: SUBSCRIPTION_SECTION,
  scheduled: SCHEDULED_SECTION,
};
