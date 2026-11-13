"use client";

import { useEffect, useState } from "react";
import { DOC_TYPES, formatMoney, type DocumentDto, type Row, type SectionKey } from "@/lib/bankingSections";
import { rateNote, total, useFx } from "@/lib/useFx";
import { TripleWalletShowcase } from "./TripleWalletShowcase";
import { Segmented } from "@/components/ui/Segmented";
import { Amount } from "@/components/ui/Amount";
import { percent } from "@/lib/displayState";
import { dateLocale } from "@/lib/displayState";
import { CategoryPieChart, SpendingLineChart, type CategorySlice, type SpendingLinePoint } from "@/components/ui/charts";
import { AlertTriangle, ArrowUpRight, Calendar, ChevronRight, FileText, Landmark, ShieldCheck, TrendingUp, Wallet } from "@/components/icons/lucide";

export type CurrencyView = "USD" | "INR" | "ALL";
type Tab = SectionKey | "overview" | "documents";
type Snapshot = { month: string; assets: number; liabilities: number; net: number };
type Data = {
  accounts: Row[];
  cards: Row[];
  loans: Row[];
  investments: Row[];
  cash: Row[];
  cashflow: Row[];
  documents: DocumentDto[];
  snapshots: Record<string, Snapshot[]>;
};

const KIND_LABEL = {
  accounts: "Bank account",
  cards: "Credit card",
  loans: "Loan",
  investments: "Investment",
  cash: "Cash",
} as const;

const sum = (rows: Row[], key: string) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", timeZone: "UTC" });

async function load(): Promise<Data> {
  const get = async (url: string) => {
    const r = await fetch(url);
    return r.ok ? r.json() : null;
  };
  const [accounts, cards, loans, investments, cash, cashflow, documents, snapshots] = await Promise.all([
    get("/api/banking/accounts"),
    get("/api/banking/cards"),
    get("/api/banking/loans"),
    get("/api/banking/investments"),
    get("/api/banking/cash"),
    get("/api/banking/cashflow"),
    get("/api/banking/documents"),
    get("/api/banking/snapshots?months=6&currency=ALL"),
  ]);
  return {
    accounts: accounts ?? [],
    cards: cards ?? [],
    loans: loans ?? [],
    investments: investments ?? [],
    cash: cash ?? [],
    cashflow: cashflow ?? [],
    documents: documents ?? [],
    snapshots: snapshots?.currencies ?? {},
  };
}

function worth(data: Data, cu: string) {
  const of = (rows: Row[]) => rows.filter((r) => r.currency === cu);
  const accounts = sum(of(data.accounts), "currentBalance");
  const investments = sum(of(data.investments), "currentValue");
  const cash = sum(of(data.cash), "amount");
  const cards = sum(of(data.cards), "currentBalance");
  const loans = sum(of(data.loans), "currentBalance");
  const assets = accounts + investments + cash;
  const liabilities = cards + loans;
  const liquid = sum(of(data.accounts).filter((r) => r.currentBalance > 0), "currentBalance") + cash;
  return { accounts, investments, cash, cards, loans, assets, liabilities, net: assets - liabilities, liquid };
}

function cashflowTotals(data: Data, direction: "RECEIVABLE" | "PAYABLE", cu: string) {
  const rows = data.cashflow.filter((r) => r.direction === direction && r.currency === cu);
  return {
    rows,
    outstanding: sum(rows, "outstanding"),
    open: rows.filter((r) => r.outstanding > 0).length,
    overdue: rows.filter((r) => r.status === "OVERDUE").length,
  };
}

export function BankingOverview({ currency, onGoto }: { currency: CurrencyView; onGoto: (tab: Tab) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [showIn, setShowIn] = useState<"INR" | "USD">("INR");
  const fx = useFx();
  useEffect(() => {
    load().then(setData);
  }, []);

  const present = new Set(
    data
      ? [...data.accounts, ...data.cards, ...data.loans, ...data.investments, ...data.cash, ...data.cashflow].map(
          (r) => r.currency as string
        )
      : []
  );
  const currencies =
    currency === "ALL"
      ? ["USD", "INR", ...[...present].filter((c) => c !== "USD" && c !== "INR").sort()].filter((c) => present.has(c))
      : [currency];
  const today = new Date().toISOString().slice(0, 10);

  if (!data) return <p className="rounded-card border border-surface-muted bg-surface p-12 text-center text-sm text-muted">Loading your balance sheet...</p>;

  const inView = (r: Row) => currencies.includes(r.currency ?? "");
  const lockedCount =
    data.accounts.reduce((n, r) => n + (r.hasAccountNumber ? 1 : 0) + (r.hasRoutingNumber ? 1 : 0), 0) +
    data.cards.filter((r) => r.hasAccountNumber).length +
    data.loans.filter((r) => r.hasLoanNumber).length;

  const ownerLabel = (ref: string | null) => {
    if (!ref) return "General";
    const [section, id] = ref.split(":");
    const row = (data as unknown as Record<string, Row[]>)[section]?.find((r) => r.id === id);
    return row ? row.accountName || row.cardName || row.lender || row.institution || row.name || "Record" : "Record";
  };

  const coming = [
    ...data.cards
      .filter(inView)
      .filter((r) => r.paymentDueDay && r.currentBalance > 0)
      .map((r) => ({
        key: `c${r.id}`,
        name: r.cardName,
        what: `Card payment${r.autopay && r.autopay !== "off" ? " (autopay)" : ""}`,
        day: r.paymentDueDay as number,
        amount: r.currentBalance as number,
        cu: r.currency as string,
        overdue: false,
      })),
    ...data.loans
      .filter(inView)
      .filter((r) => r.startDate && (!r.endDate || r.endDate.slice(0, 10) >= today))
      .map((r) => ({
        key: `l${r.id}`,
        name: r.lender,
        what: `${String(r.loanType).replace(/_/g, " ")} instalment`,
        day: Number(r.startDate.slice(8, 10)),
        amount: (r.monthlyPayment ?? 0) as number,
        cu: r.currency as string,
        overdue: false,
      })),
    ...data.cashflow
      .filter(inView)
      .filter((r) => r.direction === "PAYABLE" && r.outstanding > 0)
      .map((r) => ({
        key: `p${r.id}`,
        name: r.person,
        what: `You owe${r.description ? ` · ${r.description}` : ""}`,
        day: r.dueDate ? Number(String(r.dueDate).slice(8, 10)) : 99,
        amount: r.outstanding as number,
        cu: r.currency as string,
        overdue: r.status === "OVERDUE",
      })),
  ].sort((a, b) => a.day - b.day);

  const combined =
    currency === "ALL" && fx && currencies.length > 1
      ? (["net", "assets", "liabilities"] as const).map((k) =>
          total(
            currencies.map((cu) => ({ amount: worth(data, cu)[k], currency: cu })),
            showIn,
            fx
          )
        )
      : null;

  return (
    <div className="flex w-full flex-col gap-8">
      {currencies.length === 0 && (
        <div className="rounded-card border border-surface-muted bg-surface p-12 text-center text-sm text-muted">
          Nothing recorded yet.{" "}
          <button type="button" className="font-semibold text-accent hover:underline" onClick={() => onGoto("accounts")}>
            Add a bank account
          </button>
        </div>
      )}

      {/* Combined Converted View */}
      {combined && combined.every((v) => v !== null) && (
        <div className="rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-surface-muted pb-3">
            <div>
              <h3 className="text-base font-bold text-fg">Combined Balance Sheet</h3>
              <p className="text-xs text-muted">All active currencies converted at current daily rate · {rateNote(fx!)}</p>
            </div>
            <Segmented<"INR" | "USD">
              label="Show in"
              value={showIn}
              onChange={setShowIn}
              options={[
                { value: "INR", label: "INR (₹)" },
                { value: "USD", label: "USD ($)" },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-surface-muted/40 p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">Combined Net Worth</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-fg">
                {combined[0]! < 0 ? "−" : ""}
                {formatMoney(Math.abs(combined[0]!), showIn, { short: true })}
              </div>
              <p className="mt-1 text-xs text-muted">Converted net worth</p>
            </div>
            <div className="rounded-2xl bg-surface-muted/40 p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">Combined Assets</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                {formatMoney(combined[1]!, showIn, { short: true })}
              </div>
              <p className="mt-1 text-xs text-muted">Accounts · Investments · Cash</p>
            </div>
            <div className="rounded-2xl bg-surface-muted/40 p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">Combined Liabilities</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
                {formatMoney(combined[2]!, showIn, { short: true })}
              </div>
              <p className="mt-1 text-xs text-muted">Credit Cards · Loans</p>
            </div>
          </div>
        </div>
      )}

      {/* Per Currency Modules */}
      {currencies.map((cu) => {
        const w = worth(data, cu);
        const m = (v: number) => formatMoney(v, cu);
        const ms = (v: number) => formatMoney(v, cu, { short: true });
        const of = (rows: Row[]) => rows.filter((r) => r.currency === cu);
        const history = data.snapshots[cu] ?? [];
        const first = history[0]?.net;
        const change = first !== undefined && history.length > 1 ? w.net - first : null;
        const rec = cashflowTotals(data, "RECEIVABLE", cu);
        const pay = cashflowTotals(data, "PAYABLE", cu);
        const records = (["accounts", "cards", "loans", "investments", "cash"] as const).flatMap((kind) =>
          of(data[kind]).map((row) => ({ kind, row }))
        );
        const value = (kind: keyof typeof KIND_LABEL, r: Row) =>
          kind === "investments" ? r.currentValue : kind === "cash" ? r.amount : r.currentBalance;
        const detail = (kind: keyof typeof KIND_LABEL, r: Row) =>
          kind === "cards" && r.creditLimit
            ? `${percent(r.currentBalance / r.creditLimit)} of ${m(r.creditLimit)} used`
            : kind === "loans" && r.originalAmount
            ? `${percent(1 - r.currentBalance / r.originalAmount)} paid${r.interestRate ? ` · ${r.interestRate}%` : ""}`
            : kind === "investments" && r.costBasis
            ? `${r.currentValue >= r.costBasis ? "+" : "−"}${m(Math.abs(r.currentValue - r.costBasis))} gain`
            : kind === "accounts" && r.apy != null
            ? `${r.apy}% APY`
            : "";

        const assetPieSlices: CategorySlice[] = [
          { id: "accounts", name: "Bank accounts", amount: Math.max(0, w.accounts), color: "#22c55e", icon: "landmark" },
          { id: "investments", name: "Investments", amount: w.investments, color: "#3b82f6", icon: "trending-up" },
          { id: "cash", name: "Cash on hand", amount: w.cash, color: "#eab308", icon: "banknote" },
        ].filter((x) => x.amount > 0);

        const trendPoints: SpendingLinePoint[] = history.map((h) => ({
          label: short(h.month),
          date: h.month,
          amount: h.net,
        }));

        return (
          <div key={cu} className="flex flex-col gap-6">
            {currencies.length > 1 && (
              <div className="flex items-center gap-2 border-b border-surface-muted pb-2 text-base font-bold text-fg">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-container text-xs font-bold text-on-container">
                  {cu}
                </span>
                <span>{cu} Balance Sheet</span>
              </div>
            )}

            {/* 4 Hero Stat Cards in Cashew Style */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {/* Net Worth: the whole row on a phone, the other three share the rows under it */}
              <div className="col-span-2 flex flex-col justify-between rounded-card bg-surface p-4 shadow-card sm:col-span-1 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">Net Worth</span>
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full ${w.net >= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
                    <Landmark size={16} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl text-fg">
                    {w.net < 0 ? "−" : ""}
                    {ms(Math.abs(w.net))}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                    {change === null ? (
                      "Assets minus debts"
                    ) : (
                      <>
                        <span className={`inline-flex items-center font-semibold ${change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                          {change >= 0 ? "▲" : "▼"} {m(Math.abs(change))}
                        </span>
                        <span>in {history.length - 1} months</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Assets */}
              <div className="flex min-w-0 flex-col justify-between rounded-card bg-surface p-4 shadow-card sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">Total Assets</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <TrendingUp size={16} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl text-fg">{ms(w.assets)}</div>
                  <div className="mt-1 text-xs text-muted">
                    {percent(w.assets > 0 ? Math.max(0, w.net) / w.assets : 0)} unencumbered equity
                  </div>
                </div>
              </div>

              {/* Liabilities */}
              <div className="flex min-w-0 flex-col justify-between rounded-card bg-surface p-4 shadow-card sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">Total Liabilities</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    <Wallet size={16} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl text-fg">{ms(w.liabilities)}</div>
                  <div className="mt-1 text-xs text-muted">
                    {of(data.cards).length} cards · {of(data.loans).length} loans
                  </div>
                </div>
              </div>

              {/* Cash & Liquid */}
              <div className="col-span-2 flex min-w-0 flex-col justify-between rounded-card bg-surface p-4 shadow-card sm:col-span-1 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">Liquid Cash</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Wallet size={16} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl text-fg">{ms(w.liquid)}</div>
                  <div className="mt-1 text-xs text-muted">Bank balances + cash on hand</div>
                </div>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Net Worth Trend (8 cols) */}
              <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-8">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-fg">Net Worth History</h3>
                    <p className="text-xs text-muted">Historical net worth over last 6 months</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    <span className="text-muted">Net Worth</span>
                  </div>
                </div>
                <div className="h-64 w-full">
                  {trendPoints.length >= 2 ? (
                    <SpendingLineChart
                      points={trendPoints}
                      currencyCode={cu}
                      height={240}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-center text-sm text-muted">
                      History snapshots build up automatically each month.
                    </div>
                  )}
                </div>
              </div>

              {/* Asset Allocation Pie (4 cols) */}
              <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-fg">Asset Mix</h3>
                    <p className="text-xs text-muted">Where your capital sits</p>
                  </div>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center">
                  {assetPieSlices.length > 0 ? (
                    <CategoryPieChart
                      slices={assetPieSlices}
                      currencyCode={cu}
                      size={260}
                    />
                  ) : (
                    <p className="py-12 text-center text-sm text-muted">No asset accounts in {cu}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Utilization, Loans & Owed/Lent Cards */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Card Utilization */}
              <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)]">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-fg">Credit Utilization</h4>
                  <span className="text-xs text-muted">Goal: &lt; 30%</span>
                </div>
                <div className="flex flex-col gap-3">
                  {of(data.cards).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted">No credit cards recorded</p>
                  ) : (
                    of(data.cards).map((r) => {
                      const u = r.creditLimit ? r.currentBalance / r.creditLimit : 0;
                      const isHigh = u > 0.5;
                      return (
                        <div key={r.id} className="flex flex-col gap-1 rounded-xl bg-surface-muted/40 p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-fg">{r.cardName}</span>
                            <span className="font-bold text-fg">{r.creditLimit ? percent(u) : "—"}</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${isHigh ? "bg-rose-500" : u > 0.3 ? "bg-amber-500" : "bg-accent"}`}
                              style={{ width: `${Math.min(100, u * 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-muted">
                            <span>{m(r.currentBalance)} balance</span>
                            <span>{r.creditLimit ? `${m(r.creditLimit)} limit` : "No limit"}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Loans Payoff */}
              <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)]">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-fg">Loans Payoff</h4>
                  <button type="button" onClick={() => onGoto("loans")} className="text-xs font-semibold text-accent hover:underline">
                    View
                  </button>
                </div>
                <div className="flex flex-col gap-3">
                  {of(data.loans).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted">No active loans</p>
                  ) : (
                    of(data.loans).map((l) => {
                      const paid = l.originalAmount ? Math.max(0, 1 - l.currentBalance / l.originalAmount) : 0;
                      return (
                        <div key={l.id} className="flex flex-col gap-1 rounded-xl bg-surface-muted/40 p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-fg">{l.lender}</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{percent(paid)} paid</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div className="h-full rounded-full bg-emerald-500 transition-all duration-300" style={{ width: `${Math.min(100, paid * 100)}%` }} />
                          </div>
                          <div className="flex justify-between text-[11px] text-muted">
                            <span>{m(l.currentBalance)} remaining</span>
                            <span>{l.originalAmount ? m(l.originalAmount) : "—"}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Owed & Lent (Cashflow) */}
              <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)]">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-fg">Owed & Lent</h4>
                  <button type="button" onClick={() => onGoto("cashflow")} className="flex items-center gap-0.5 text-xs font-semibold text-accent hover:underline">
                    <span>Manage</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <ArrowUpRight size={16} className="text-emerald-600 dark:text-emerald-400" />
                      <span className="font-medium text-fg">Owed to me</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-emerald-600 dark:text-emerald-400">{m(rec.outstanding)}</div>
                      <div className="text-[10px] text-muted">{rec.open} open entries</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-rose-500/10 p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Wallet size={16} className="text-rose-600 dark:text-rose-400" />
                      <span className="font-medium text-fg">I owe others</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-rose-600 dark:text-rose-400">{m(pay.outstanding)}</div>
                      <div className="text-[10px] text-muted">{pay.open} open entries</div>
                    </div>
                  </div>

                  {rec.overdue + pay.overdue > 0 && (
                    <div className="flex items-center gap-2 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <AlertTriangle size={14} />
                      <span>{rec.overdue + pay.overdue} overdue items need attention</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Everything You Track Full-Width List */}
            <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-fg">Everything You Track</h3>
                  <p className="text-xs text-muted">{records.length} records entered by hand</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-surface-muted text-xs font-semibold uppercase tracking-wider text-muted">
                      <th className="pb-3 pr-4">Type</th>
                      <th className="pb-3 pr-4">Name</th>
                      <th className="pb-3 pr-4">Institution / Lender</th>
                      <th className="pb-3 pr-4 text-right">Balance</th>
                      <th className="pb-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-muted/40">
                    {records.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-sm text-muted">
                          No accounts or holdings in {cu}
                        </td>
                      </tr>
                    ) : (
                      records
                        .sort((a, b) => Math.abs(value(b.kind, b.row) ?? 0) - Math.abs(value(a.kind, a.row) ?? 0))
                        .map(({ kind, row }) => {
                          const liability = kind === "cards" || kind === "loans";
                          const v = value(kind, row) ?? 0;
                          return (
                            <tr key={kind + row.id} className="transition-colors hover:bg-surface-muted/40">
                              <td className="py-3 pr-4 text-xs font-medium text-muted">{KIND_LABEL[kind]}</td>
                              <td className="py-3 pr-4 font-semibold text-fg">
                                <button
                                  type="button"
                                  onClick={() => onGoto(kind)}
                                  className="text-accent hover:underline"
                                >
                                  {row.accountName ||
                                    row.cardName ||
                                    (kind === "loans" ? `${String(row.loanType ?? "").replace(/_/g, " ")} loan` : "") ||
                                    row.name ||
                                    row.institution}
                                </button>
                              </td>
                              <td className="py-3 pr-4 text-xs text-muted">
                                {row.institution || row.issuer || row.lender || String(row.holdingType ?? "").replace(/_/g, " ")}
                              </td>
                              <td className="py-3 pr-4 text-right font-bold text-fg">
                                <Amount direction={liability ? "out" : null}>
                                  {m(Math.abs(v))}
                                </Amount>
                              </td>
                              <td className="py-3 text-xs text-muted">{detail(kind, row)}</td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })}

      {/* The wallets, under the totals and charts (the page opens on the numbers) */}
      <TripleWalletShowcase
        creditCards={data.cards}
        debitCards={data.accounts}
        otherCards={[
          ...data.investments.map((i) => ({
            id: i.id,
            cardName: i.institution || "Investment",
            issuer: i.accountType || "Brokerage",
            currentBalance: i.currentValue ?? 0,
            currency: i.currency ?? "USD",
            last4: "INV",
            cardholder: "PORTFOLIO",
          })),
          ...data.cash.map((c) => ({
            id: c.id,
            cardName: `Cash (${c.location || "Holding"})`,
            issuer: "Liquid Reserve",
            currentBalance: c.amount ?? 0,
            currency: c.currency ?? "USD",
            last4: "CASH",
            cardholder: "CASH ON HAND",
          })),
          ...data.loans.map((l) => ({
            id: l.id,
            cardName: l.lender || "Loan",
            issuer: String(l.loanType || "Loan").replace(/_/g, " "),
            currentBalance: l.currentBalance ?? 0,
            currency: l.currency ?? "USD",
            last4: "LOAN",
            cardholder: "LIABILITY",
          })),
        ]}
        activeTab="overview"
        currency={currencies[0] ?? "USD"}
        onSelectTab={onGoto}
      />

      {/* Coming Up, Statements & Security Panels */}
      {currencies.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Coming Up (5 cols) */}
          <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-fg">Coming Up</h4>
                <p className="text-xs text-muted">{coming.length} upcoming obligations</p>
              </div>
              <Calendar size={18} className="text-muted" />
            </div>

            <div className="flex flex-col gap-2">
              {coming.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">Nothing scheduled or due soon</p>
              ) : (
                coming.map((x) => (
                  <div key={x.key} className="flex items-center justify-between rounded-xl bg-surface-muted/30 p-2.5 text-xs">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-6 w-8 items-center justify-center rounded-md font-bold ${x.overdue ? "bg-rose-500/20 text-rose-600 dark:text-rose-400" : "bg-surface-muted text-fg"}`}>
                        {x.overdue ? "!" : x.day === 99 ? "—" : x.day}
                      </span>
                      <div>
                        <div className="font-semibold text-fg">{x.name}</div>
                        <div className="text-[10px] capitalize text-muted">{x.what}</div>
                      </div>
                    </div>
                    <span className="font-bold text-fg">{x.amount ? formatMoney(x.amount, x.cu) : "—"}</span>
                  </div>
                ))
              )}
            </div>
            <p className="mt-3 text-[11px] text-muted">Based on your manual records. No payments are made automatically.</p>
          </div>

          {/* Recent Documents (4 cols) */}
          <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-fg">Recent Statements</h4>
                <p className="text-xs text-muted">{data.documents.length} files attached</p>
              </div>
              <button type="button" onClick={() => onGoto("documents")} className="text-xs font-semibold text-accent hover:underline">
                View all
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {data.documents.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">No statements uploaded yet</p>
              ) : (
                data.documents.slice(0, 4).map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl bg-surface-muted/30 p-2.5 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText size={16} className="shrink-0 text-muted" />
                      <div className="min-w-0 truncate">
                        <a href={`/api/banking/documents/${d.id}`} className="font-semibold text-accent hover:underline truncate block">
                          {d.title}
                        </a>
                        <span className="text-[10px] text-muted truncate block">{ownerLabel(d.ownerRef)}</span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] text-muted">
                      {DOC_TYPES.find((t) => t.value === d.docType)?.label ?? d.docType}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Security (3 cols) */}
          <div className="flex flex-col justify-between rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-3">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-base font-bold text-fg">Security</h4>
                <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-xs text-muted">
                Sensitive account numbers and loan identifiers are sealed with AES-256-GCM encryption.
              </p>

              <div className="mt-4 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-surface-muted/30 p-2.5">
                  <span className="text-muted">Encrypted fields</span>
                  <span className="font-bold text-fg">{lockedCount}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-surface-muted/30 p-2.5">
                  <span className="text-muted">Bank API connections</span>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                    None (Zero-trust)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
