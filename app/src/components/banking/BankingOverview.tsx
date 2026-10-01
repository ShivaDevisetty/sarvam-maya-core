"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { listContainer, listItem } from "@/lib/motion";
import { DOC_TYPES, formatMoney, type DocumentDto, type Row, type SectionKey } from "@/lib/bankingSections";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { StyleChartCard, type ChartCell } from "@/components/charts/StyleChartCard";
import { useChartStyle } from "@/components/charts/useChartStyle";
import { Sparkline } from "@/components/ui/Sparkline";
import { TripleWalletShowcase } from "./TripleWalletShowcase";
import { CountUp } from "@/components/ui/CountUp";
import { rateNote, total, useFx } from "@/lib/useFx";

export type CurrencyView = "USD" | "INR" | "ALL";
type Tab = SectionKey | "overview" | "documents";
type Snapshot = { month: string; assets: number; liabilities: number; net: number };
type Data = { accounts: Row[]; cards: Row[]; loans: Row[]; investments: Row[]; cash: Row[]; cashflow: Row[]; documents: DocumentDto[]; snapshots: Record<string, Snapshot[]> };

// Colours for the five record types, shared by the cards, the chart slices and the ranking bars.
const LOOK: Record<"accounts" | "cards" | "loans" | "investments" | "cash", { from: string; to: string; color: string; icon: IconName; label: string }> = {
  accounts: { from: "#1fe0a6", to: "#00885e", color: "#00b37e", icon: "bank", label: "Bank accounts" },
  investments: { from: "#5fb0ff", to: "#0063d6", color: "#2b8fff", icon: "investment", label: "Investments" },
  cash: { from: "#ffc355", to: "#e07f00", color: "#ffa416", icon: "cash", label: "Cash & wallet" },
  cards: { from: "#e0457b", to: "#8e0f42", color: "#c2185b", icon: "credit-card", label: "Credit cards" },
  loans: { from: "#ff9152", to: "#e04a05", color: "#ff6b2c", icon: "loan", label: "Loans" },
};
const grad = (from: string, to: string) => `linear-gradient(140deg, ${from}, ${to})`;
const sum = (rows: Row[], key: string) => rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });

async function load(): Promise<Data> {
  const get = async (url: string) => { const r = await fetch(url); return r.ok ? r.json() : null; };
  const [accounts, cards, loans, investments, cash, cashflow, documents, snapshots] = await Promise.all([
    get("/api/banking/accounts"), get("/api/banking/cards"), get("/api/banking/loans"), get("/api/banking/investments"),
    get("/api/banking/cash"), get("/api/banking/cashflow"), get("/api/banking/documents"), get("/api/banking/snapshots?months=6&currency=ALL"),
  ]);
  return { accounts: accounts ?? [], cards: cards ?? [], loans: loans ?? [], investments: investments ?? [], cash: cash ?? [], cashflow: cashflow ?? [], documents: documents ?? [], snapshots: snapshots?.currencies ?? {} };
}

// Same rule as the snapshot roll-up: cards and loans are liabilities, everything else an asset.
function worth(data: Data, cu: string) {
  const of = (rows: Row[]) => rows.filter((r) => r.currency === cu);
  const accounts = sum(of(data.accounts), "currentBalance"), investments = sum(of(data.investments), "currentValue"), cash = sum(of(data.cash), "amount");
  const cards = sum(of(data.cards), "currentBalance"), loans = sum(of(data.loans), "currentBalance");
  const assets = accounts + investments + cash, liabilities = cards + loans;
  const liquid = sum(of(data.accounts).filter((r) => r.currentBalance > 0), "currentBalance") + cash;
  return { accounts, investments, cash, cards, loans, assets, liabilities, net: assets - liabilities, liquid };
}

function cashflowTotals(data: Data, direction: "RECEIVABLE" | "PAYABLE", cu: string) {
  const rows = data.cashflow.filter((r) => r.direction === direction && r.currency === cu);
  return { rows, outstanding: sum(rows, "outstanding"), open: rows.filter((r) => r.outstanding > 0).length, overdue: rows.filter((r) => r.status === "OVERDUE").length };
}

function chartCell(data: Data, cu: string): ChartCell {
  const w = worth(data, cu);
  const of = (rows: Row[]) => rows.filter((r) => r.currency === cu);
  const cardRows = of(data.cards), loanRows = of(data.loans), invRows = of(data.investments);
  const limit = sum(cardRows, "creditLimit"), util = limit ? w.cards / limit : 0;
  const original = sum(loanRows, "originalAmount"), paid = original ? 1 - w.loans / original : 0;
  const basis = sum(invRows, "costBasis"), growth = basis ? (w.investments - basis) / basis : 0;
  const netShare = w.assets > 0 ? Math.max(0, w.net) / w.assets : 0;
  const history = data.snapshots[cu] ?? [];
  const assetsSlices = [
    { name: LOOK.accounts.label, value: Math.max(0, w.accounts), color: LOOK.accounts.color },
    { name: LOOK.investments.label, value: w.investments, color: LOOK.investments.color },
    { name: LOOK.cash.label, value: w.cash, color: LOOK.cash.color },
  ];
  const owed = [
    { name: LOOK.cards.label, value: w.cards, color: LOOK.cards.color, tag: "owed" },
    { name: LOOK.loans.label, value: w.loans, color: LOOK.loans.color, tag: "owed" },
  ];
  return {
    currency: cu,
    slices: [...assetsSlices, ...owed],
    centerValue: w.net, centerLabel: "net worth",
    trend: {
      labels: history.map((h) => monthLabel(h.month)),
      series: [
        { name: "Net worth", color: "var(--accent)", values: history.map((h) => h.net), fill: true },
        { name: "Assets", color: "#00b37e", values: history.map((h) => h.assets), dashed: true },
        { name: "Liabilities", color: "#ff6b2c", values: history.map((h) => h.liabilities), dashed: true },
      ],
      note: "From monthly balance snapshots, captured automatically. History starts the month snapshots began.",
    },
    gauges: [
      { label: "Net / assets", pct: netShare, value: `${Math.round(netShare * 100)}%`, color: "var(--accent)" },
      { label: "Card use", pct: util, value: limit ? `${Math.round(util * 100)}%` : "No limit", color: util > 0.3 ? "#d3403a" : "#00b37e" },
      { label: "Loans paid", pct: paid, value: original ? `${Math.round(paid * 100)}%` : "—", color: "#ff6b2c" },
      { label: "Invest gain", pct: Math.max(0, growth), value: basis ? `${growth >= 0 ? "+" : ""}${Math.round(growth * 100)}%` : "—", color: "#2b8fff" },
      { label: "Liquid", pct: w.assets > 0 ? w.liquid / w.assets : 0, value: w.assets > 0 ? `${Math.round((w.liquid / w.assets) * 100)}%` : "—", color: "#00b37e" },
      { label: "Credit free", pct: limit ? 1 - util : 0, value: limit ? formatMoney(limit - w.cards, cu) : "—", color: "#c2185b" },
    ],
    sankey: {
      left: assetsSlices,
      right: [...owed, { name: "Net worth", value: Math.max(0, w.net), color: "var(--accent)" }],
      note: "What you hold on the left, flowing to what claims it on the right. What is left over is net worth.",
    },
  };
}

const monthsLeft = (end: string) => { const e = new Date(end), n = new Date(); return (e.getUTCFullYear() - n.getUTCFullYear()) * 12 + (e.getUTCMonth() - n.getUTCMonth()); };

// One card per record, each type with its own treatment.
function RecordCard({ kind, row, onOpen }: { kind: keyof typeof LOOK; row: Row; onOpen: () => void }) {
  const look = LOOK[kind];
  const cu = row.currency;
  let title = "", sub = "", label = "", amount = 0, bar: number | null = null, footLeft = "", footRight = "", red = false;
  if (kind === "accounts") { title = row.accountName; sub = [row.accountType?.replace(/_/g, " "), row.institution].filter(Boolean).join(" · "); label = "Balance"; amount = row.currentBalance; footLeft = row.last4 ? `•••• ${row.last4}` : ""; footRight = row.apy != null ? `${row.apy}% APY` : ""; }
  if (kind === "cards") {
    title = row.cardName; sub = [row.issuer, row.expiration && `exp ${row.expiration}`].filter(Boolean).join(" · "); label = "Owed"; amount = row.currentBalance;
    if (row.creditLimit) { const u = row.currentBalance / row.creditLimit; bar = u; red = u > 0.7; footLeft = `${Math.round(u * 100)}% used · ${formatMoney(row.creditLimit - row.currentBalance, cu)} left`; }
    footRight = row.last4 ? `•••• ${row.last4}` : "";
  }
  if (kind === "loans") {
    title = row.lender; sub = String(row.loanType ?? "").replace(/_/g, " "); label = "Remaining"; amount = row.currentBalance;
    if (row.originalAmount) { bar = Math.max(0, 1 - row.currentBalance / row.originalAmount); footLeft = `${Math.round(bar * 100)}% paid`; }
    if (row.endDate) { const m = monthsLeft(row.endDate); footLeft += `${footLeft ? " · " : ""}${m <= 0 ? "Ended" : `${Math.floor(m / 12)}y ${m % 12}m left`}`; }
    footRight = row.monthlyPayment ? `${formatMoney(row.monthlyPayment, cu)}/mo` : "";
  }
  if (kind === "investments") {
    title = row.accountName || row.institution; sub = [String(row.accountType ?? "").replace(/_/g, " "), row.institution].filter(Boolean).join(" · "); label = "Current value"; amount = row.currentValue;
    if (row.costBasis) { const g = row.currentValue - row.costBasis; footLeft = `${g >= 0 ? "+" : "−"}${formatMoney(Math.abs(g), cu)} (${g >= 0 ? "+" : ""}${Math.round((g / row.costBasis) * 100)}%)`; }
    footRight = row.last4 ? `•••• ${row.last4}` : "";
  }
  if (kind === "cash") { title = row.name; sub = String(row.holdingType ?? "").replace(/_/g, " "); label = "Amount"; amount = row.amount; footLeft = row.location ? `Kept in ${row.location}` : ""; }

  return (
    <motion.button type="button" variants={listItem} onClick={onOpen} aria-label={`Open ${title}`}
      className="anim-lift relative flex min-h-[168px] w-full flex-col justify-between overflow-hidden rounded-2xl p-4 text-left text-white shadow-[0_18px_40px_color-mix(in_oklab,var(--text)_18%,transparent)]"
      style={{ background: red ? grad("#ff7086", "#c3172f") : grad(look.from, look.to) }}>
      <span className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/20 blur-2xl" />
      <span className="relative flex items-start justify-between gap-3">
        <span className="min-w-0"><span className="block truncate text-[15px] font-semibold">{title}</span><span className="block truncate text-[10.5px] font-semibold uppercase tracking-wider opacity-80">{sub}</span></span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/25"><AppIcon name={look.icon} size={19} /></span>
      </span>
      <span className="relative block">
        <span className="block text-[10.5px] font-semibold uppercase tracking-wider opacity-75">{label}</span>
        <span className="block text-2xl font-semibold tabular-nums tracking-tight">{amount < 0 ? "−" : ""}{formatMoney(Math.abs(amount), cu)}</span>
        {bar !== null && <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/30"><span className="anim-grow block h-1.5 rounded-full bg-white" style={{ width: `${Math.min(100, bar * 100)}%` }} /></span>}
        <span className="mt-2 flex justify-between gap-3 text-[11.5px] opacity-90"><span className="truncate">{footLeft}</span><span className="shrink-0 font-mono tracking-wider">{footRight}</span></span>
      </span>
    </motion.button>
  );
}

function Panel({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)]">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}

// All currencies in one figure, converted at the latest Frankfurter (ECB) rate. The per-currency cards below stay exact.
function CombinedWorth({ data, currencies }: { data: Data; currencies: string[] }) {
  const fx = useFx();
  const [to, setTo] = useState<"INR" | "USD">("INR");
  if (!fx) return fx === null ? <p className="rounded-card border border-dashed border-surface-muted bg-surface px-5 py-3 text-xs text-gray-500">Combined net worth needs an exchange rate. It appears once the Pi has been online.</p> : null;
  const pick = (key: "net" | "assets" | "liabilities") => total(currencies.map((cu) => ({ amount: worth(data, cu)[key], currency: cu })), to, fx);
  const net = pick("net"), assets = pick("assets"), liabilities = pick("liabilities");
  if (net === null || assets === null || liabilities === null) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface p-5 shadow-[var(--shadow)] sm:p-6">
      <div>
        <p className="text-[11.5px] font-semibold uppercase tracking-wide text-gray-500">Total net worth · all currencies</p>
        <p className={`mt-1 text-4xl font-semibold tabular-nums tracking-tight ${net < 0 ? "text-red-600" : ""}`}>{net < 0 ? "−" : ""}<CountUp value={Math.abs(net)} format={(v) => formatMoney(v, to)} /></p>
        <p className="mt-1 text-xs text-gray-500">Assets {formatMoney(assets, to)} · Liabilities {formatMoney(liabilities, to)} · {rateNote(fx)}</p>
      </div>
      <div role="group" aria-label="Show total in" className="flex rounded-xl bg-surface-muted p-1 text-sm font-semibold">
        {(["INR", "USD"] as const).map((c) => <button key={c} type="button" aria-pressed={to === c} onClick={() => setTo(c)} className={`rounded-lg px-3 py-1.5 transition ${to === c ? "bg-accent text-on-accent shadow-sm" : "text-gray-500"}`}>{c === "INR" ? "₹ INR" : "$ USD"}</button>)}
      </div>
    </div>
  );
}

export function BankingOverview({ currency, onGoto }: { currency: CurrencyView; onGoto: (tab: Tab) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [style, setStyle] = useChartStyle("banking");
  useEffect(() => { load().then(setData); }, []);

  if (!data) return <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading overview...</p>;

  const present = new Set([...data.accounts, ...data.cards, ...data.loans, ...data.investments, ...data.cash, ...data.cashflow].map((r) => r.currency as string));
  const currencies = currency === "ALL" ? ["USD", "INR", ...[...present].filter((c) => c !== "USD" && c !== "INR").sort()].filter((c) => present.has(c)) : [currency];
  const inView = (r: Row) => currencies.includes(r.currency ?? "");
  const kinds = ["accounts", "cards", "loans", "investments", "cash"] as const;
  const all = kinds.flatMap((kind) => data[kind].filter(inView).map((row) => ({ kind, row })));
  const today = new Date().toISOString().slice(0, 10);

  // Coming up: card due days, loan instalment days, and outstanding payables to people.
  const coming = [
    ...data.cards.filter(inView).filter((r) => r.paymentDueDay && r.currentBalance > 0).map((r) => ({ key: `c${r.id}`, name: r.cardName, sub: `Card payment${r.autopay && r.autopay !== "off" ? " · autopay on" : ""}`, day: r.paymentDueDay as number, amount: r.currentBalance, cu: r.currency, icon: "credit-card" as IconName, overdue: false, label: "" })),
    ...data.loans.filter(inView).filter((r) => r.startDate && (!r.endDate || r.endDate.slice(0, 10) >= today)).map((r) => ({ key: `l${r.id}`, name: r.lender, sub: `${String(r.loanType).replace(/_/g, " ")} instalment`, day: Number(r.startDate.slice(8, 10)), amount: r.monthlyPayment ?? 0, cu: r.currency, icon: "loan" as IconName, overdue: false, label: "" })),
    ...data.cashflow.filter(inView).filter((r) => r.direction === "PAYABLE" && r.outstanding > 0).map((r) => ({ key: `p${r.id}`, name: r.person, sub: `You owe${r.description ? ` · ${r.description}` : ""}`, day: r.dueDate ? Number(String(r.dueDate).slice(8, 10)) : 99, amount: r.outstanding, cu: r.currency, icon: "send" as IconName, overdue: r.status === "OVERDUE", label: r.status === "OVERDUE" ? `${Math.abs(r.days)}d overdue` : "" })),
  ].sort((a, b) => a.day - b.day);

  const lockedCount = data.accounts.reduce((n, r) => n + (r.hasAccountNumber ? 1 : 0) + (r.hasRoutingNumber ? 1 : 0), 0) + data.cards.filter((r) => r.hasAccountNumber).length + data.loans.filter((r) => r.hasLoanNumber).length;
  const ownerLabel = (ref: string | null) => { if (!ref) return "General"; const [section, id] = ref.split(":"); const row = (data as unknown as Record<string, Row[]>)[section]?.find((r) => r.id === id); return row ? (row.accountName || row.cardName || row.lender || row.institution || row.name || row.merchant || "Record") : "Record"; };

  return (
    <div className="flex flex-col gap-5">
      {currencies.length === 0 && <p className="rounded-card border border-dashed border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Nothing recorded yet. Add an account to get started.</p>}

      {/* Triple Digital Wallets Showcase: Credit, Debit, and Other */}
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

      {currencies.length > 1 && <CombinedWorth data={data} currencies={currencies} />}

      {/* 1. Hero, one per currency */}
      {currencies.map((cu) => {
        const w = worth(data, cu);
        const pct = w.assets > 0 ? Math.max(0, w.net) / w.assets : 0;
        const r = 72, circumference = 2 * Math.PI * r;
        const records = kinds.reduce((n, k) => n + data[k].filter((row) => row.currency === cu).length, 0);
        return (
          <div key={cu} className="grid items-center gap-6 rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)] sm:p-6 md:grid-cols-[180px_1fr]">
            <div className="relative mx-auto flex h-[172px] w-[172px] items-center justify-center">
              <svg width={172} height={172} viewBox="0 0 172 172" aria-hidden="true">
                <circle cx={86} cy={86} r={r} fill="none" stroke="currentColor" strokeOpacity={0.1} strokeWidth={13} />
                <circle cx={86} cy={86} r={r} fill="none" stroke="var(--accent)" strokeWidth={13} strokeLinecap="round" transform="rotate(-90 86 86)" className="anim-ring" strokeDasharray={`${(circumference * pct).toFixed(1)} ${circumference.toFixed(1)}`} />
              </svg>
              <span className="absolute text-center"><span className="block text-2xl font-semibold tabular-nums tracking-tight">{Math.round(pct * 100)}%</span><span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">net / assets</span></span>
            </div>
            <div>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11.5px] font-semibold uppercase tracking-wide text-gray-500">Net worth · {cu}</p>
                  <p className={`mt-1 text-4xl font-semibold tabular-nums tracking-tight ${w.net < 0 ? "text-red-600" : ""}`}>{w.net < 0 ? "−" : ""}<CountUp value={Math.abs(w.net)} format={(v) => formatMoney(v, cu)} /></p>
                </div>
                {data.snapshots[cu] && data.snapshots[cu].length >= 2 && (
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">6mo trend</span>
                    <Sparkline data={data.snapshots[cu].map((s) => s.net)} color={w.net >= 0 ? "#10b981" : "#ef4444"} width={110} height={36} className="mt-1" />
                  </div>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-x-7 gap-y-3">
                {[["Assets", formatMoney(w.assets, cu), "text-emerald-700"], ["Liabilities", formatMoney(w.liabilities, cu), "text-red-600"], ["Cash on hand", formatMoney(w.liquid, cu), ""], ["Invested", formatMoney(w.investments, cu), ""], ["Records", String(records), ""]].map(([label, value, tone]) => (
                  <div key={label}><p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</p><p className={`text-lg font-semibold tabular-nums ${tone}`}>{value}</p></div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {([["accounts", "add", "Add account"], ["cashflow", "family", "Cashflow"], ["transactions", "transaction", "Transactions"], ["documents", "document", "Documents"]] as [Tab, IconName, string][]).map(([tab, icon, label]) => (
                  <button key={tab} onClick={() => onGoto(tab)} className="flex items-center gap-1.5 rounded-lg border border-surface-muted px-3 py-1.5 text-xs font-medium hover:bg-surface-muted"><AppIcon name={icon} size={14} />{label}</button>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      {/* 2. Owed to me / I owe tiles */}
      {currencies.length > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {currencies.flatMap((cu) => (["RECEIVABLE", "PAYABLE"] as const).map((direction) => {
            const t = cashflowTotals(data, direction, cu);
            return (
              <button key={cu + direction} onClick={() => onGoto("cashflow")} className="rounded-2xl border border-surface-muted bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{direction === "RECEIVABLE" ? "Owed to me" : "I owe"} · {cu}</p>
                <p className={`mt-1 text-2xl font-semibold tabular-nums ${direction === "RECEIVABLE" ? "text-emerald-700" : "text-red-600"}`}>{formatMoney(t.outstanding, cu)}</p>
                <p className="text-xs text-gray-500">{t.open} open{t.overdue ? `, ${t.overdue} overdue` : ""}</p>
              </button>
            );
          }))}
        </div>
      )}

      {/* 3. Portfolio breakdown: full width, the largest element on the page */}
      {currencies.length > 0 && <StyleChartCard title="Portfolio breakdown" cells={currencies.map((cu) => chartCell(data, cu))} style={style} onStyleChange={setStyle} />}

      {/* 4. Everything you track */}
      <Panel title="Everything you track" aside={<span className="text-xs text-gray-500">{all.length} records, all entered by hand</span>}>
        {all.length === 0 ? <p className="text-sm text-gray-500">Nothing in this currency yet.</p> : (
          <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-4 [perspective:900px] sm:grid-cols-2 xl:grid-cols-3">
            {all.map(({ kind, row }) => <RecordCard key={`${kind}${row.id}`} kind={kind} row={row} onOpen={() => onGoto(kind)} />)}
          </motion.div>
        )}
      </Panel>

      {/* 5. Two columns */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-5">
          {currencies.map((cu) => {
            const owe = [...data.cards.filter((r) => r.currency === cu && r.currentBalance > 0).map((r) => ({ name: r.cardName, value: r.currentBalance, type: "Card", color: LOOK.cards.color })), ...data.loans.filter((r) => r.currency === cu && r.currentBalance > 0).map((r) => ({ name: r.lender, value: r.currentBalance, type: String(r.loanType).replace(/_/g, " "), color: LOOK.loans.color }))].sort((a, b) => b.value - a.value);
            const total = owe.reduce((t, x) => t + x.value, 0);
            return (
              <Panel key={cu} title="What you owe" aside={<span className="text-xs text-gray-500">{cu}</span>}>
                {owe.length === 0 ? <p className="text-sm text-gray-500">No card balances or loans.</p> : owe.map((x, i) => (
                  <div key={x.name + i} className="mb-3.5">
                    <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate text-gray-500">{x.name} <span className="ml-1 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold capitalize">{x.type}</span></span><span className="whitespace-nowrap font-medium tabular-nums">{formatMoney(x.value, cu)} · {Math.round((x.value / total) * 100)}%</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-muted"><div className="anim-grow h-2 rounded-full" style={{ width: `${(x.value / total) * 100}%`, background: x.color, animationDelay: `${i * 60}ms` }} /></div>
                  </div>
                ))}
                {owe.length > 0 && <div className="flex justify-between border-t border-surface-muted pt-3 text-sm"><span className="text-gray-500">Total owed</span><span className="text-base font-semibold tabular-nums text-red-600">{formatMoney(total, cu)}</span></div>}
              </Panel>
            );
          })}

          <Panel title="Security" aside={<AppIcon name="security" size={16} />}>
            <p className="text-sm leading-relaxed text-gray-500">Account, routing and loan numbers are encrypted with AES-256-GCM before they reach the database. Lists never carry them. Revealing one needs your password, hides after 15 seconds, and is logged without the value.</p>
            <div className="mt-3 flex justify-between border-t border-surface-muted pt-3 text-sm"><span className="text-gray-500">Encrypted fields stored</span><span className="font-medium tabular-nums">{lockedCount}</span></div>
            <div className="mt-2 flex justify-between text-sm"><span className="text-gray-500">Bank connections</span><span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">None</span></div>
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel title="Coming up" aside={<span className="text-xs text-gray-500">{coming.length} obligations</span>}>
            {coming.length === 0 ? <p className="text-sm text-gray-500">Nothing due.</p> : coming.map((x) => (
              <div key={x.key} className={`flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0 ${x.overdue ? "rounded-xl border-transparent bg-red-50 px-2 text-red-800" : ""}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted"><AppIcon name={x.icon} size={15} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.name}</span><span className="block truncate text-xs capitalize opacity-75">{x.sub}</span></span>
                <span className="text-right"><span className="block text-sm font-medium tabular-nums">{x.amount ? formatMoney(x.amount, x.cu) : "—"}</span><span className="block text-xs opacity-75">{x.overdue ? <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">{x.label}</span> : x.day === 99 ? "no due date" : `day ${x.day}`}</span></span>
              </div>
            ))}
            <p className="mt-3 text-xs text-gray-500">A reminder built from what you entered. Nothing is ever paid automatically.</p>
          </Panel>

          <Panel title="Cashflow with people" aside={<button onClick={() => onGoto("cashflow")} className="hit text-xs font-medium text-accent">Open</button>}>
            {currencies.map((cu) => {
              const rec = cashflowTotals(data, "RECEIVABLE", cu), pay = cashflowTotals(data, "PAYABLE", cu), net = rec.outstanding - pay.outstanding;
              if (!rec.rows.length && !pay.rows.length) return <p key={cu} className="text-sm text-gray-500">No {cu} entries.</p>;
              return (
                <div key={cu} className="border-t border-surface-muted py-2.5 text-sm first:border-t-0">
                  <div className="flex justify-between"><span className="text-gray-500">{cu} net</span><span className={`text-base font-semibold tabular-nums ${net < 0 ? "text-red-600" : "text-emerald-700"}`}>{net < 0 ? "−" : "+"}{formatMoney(Math.abs(net), cu)}</span></div>
                  <div className="mt-1 flex justify-between"><span className="flex items-center gap-1.5 text-gray-500"><AppIcon name="receive" size={13} />Owed to me</span><span className="tabular-nums text-emerald-700">{formatMoney(rec.outstanding, cu)}</span></div>
                  <div className="flex justify-between"><span className="flex items-center gap-1.5 text-gray-500"><AppIcon name="send" size={13} />I owe</span><span className="tabular-nums text-red-600">{formatMoney(pay.outstanding, cu)}</span></div>
                  {rec.overdue + pay.overdue > 0 && <span className="mt-1.5 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{rec.overdue + pay.overdue} overdue</span>}
                </div>
              );
            })}
          </Panel>

          <Panel title="Recent documents" aside={<button onClick={() => onGoto("documents")} className="hit text-xs font-medium text-accent">All {data.documents.length}</button>}>
            {data.documents.length === 0 ? <p className="text-sm text-gray-500">No documents yet.</p> : data.documents.slice(0, 4).map((d) => (
              <a key={d.id} href={`/api/banking/documents/${d.id}`} className="flex items-center gap-3 border-t border-surface-muted py-2 first:border-t-0 hover:text-accent">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted"><AppIcon name="document" size={14} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{d.title}</span><span className="block truncate text-xs text-gray-500">{ownerLabel(d.ownerRef)}</span></span>
                <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-gray-500">{DOC_TYPES.find((t) => t.value === d.docType)?.label ?? d.docType}</span>
              </a>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}
