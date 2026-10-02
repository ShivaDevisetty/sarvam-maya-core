"use client";

import { useEffect, useState } from "react";
import { DOC_TYPES, formatMoney, type DocumentDto, type Row, type SectionKey } from "@/lib/bankingSections";
import { rateNote, total, useFx } from "@/lib/useFx";
import { BarGauge, Donut, G, gs, Panel, Stat, TimeSeries, TINT } from "@/components/grafana/Grafana";
import { TripleWalletShowcase } from "./TripleWalletShowcase";

// Banking & Accounts › Overview: the three animated wallets (credit, debit, everything else) on top, then Grafana-style
// panels drawn as the app's own cards. Currency comes from the page header; with "Both" the panels repeat per currency
// (never converted), plus one converted "all currencies" row at the latest Frankfurter rate.
export type CurrencyView = "USD" | "INR" | "ALL";
type Tab = SectionKey | "overview" | "documents";
type Snapshot = { month: string; assets: number; liabilities: number; net: number };
type Data = { accounts: Row[]; cards: Row[]; loans: Row[]; investments: Row[]; cash: Row[]; cashflow: Row[]; documents: DocumentDto[]; snapshots: Record<string, Snapshot[]> };

const KIND_LABEL = { accounts: "Bank account", cards: "Credit card", loans: "Loan", investments: "Investment", cash: "Cash" } as const;
const sum = (rows: Row[], key: string) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });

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

export function BankingOverview({ currency, onGoto }: { currency: CurrencyView; onGoto: (tab: Tab) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [showIn, setShowIn] = useState<"INR" | "USD">("INR");
  const fx = useFx();
  useEffect(() => { load().then(setData); }, []);

  const present = new Set(data ? [...data.accounts, ...data.cards, ...data.loans, ...data.investments, ...data.cash, ...data.cashflow].map((r) => r.currency as string) : []);
  const currencies = currency === "ALL" ? ["USD", "INR", ...[...present].filter((c) => c !== "USD" && c !== "INR").sort()].filter((c) => present.has(c)) : [currency];
  const today = new Date().toISOString().slice(0, 10);

  if (!data) return <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading...</p>;

  const inView = (r: Row) => currencies.includes(r.currency ?? "");
  const lockedCount = data.accounts.reduce((n, r) => n + (r.hasAccountNumber ? 1 : 0) + (r.hasRoutingNumber ? 1 : 0), 0) + data.cards.filter((r) => r.hasAccountNumber).length + data.loans.filter((r) => r.hasLoanNumber).length;
  const ownerLabel = (ref: string | null) => { if (!ref) return "General"; const [section, id] = ref.split(":"); const row = (data as unknown as Record<string, Row[]>)[section]?.find((r) => r.id === id); return row ? (row.accountName || row.cardName || row.lender || row.institution || row.name || "Record") : "Record"; };

  // Coming up: card due days, loan instalment days, and payables to people.
  const coming = [
    ...data.cards.filter(inView).filter((r) => r.paymentDueDay && r.currentBalance > 0).map((r) => ({ key: `c${r.id}`, name: r.cardName, what: `Card payment${r.autopay && r.autopay !== "off" ? " (autopay)" : ""}`, day: r.paymentDueDay as number, amount: r.currentBalance as number, cu: r.currency as string, overdue: false })),
    ...data.loans.filter(inView).filter((r) => r.startDate && (!r.endDate || r.endDate.slice(0, 10) >= today)).map((r) => ({ key: `l${r.id}`, name: r.lender, what: `${String(r.loanType).replace(/_/g, " ")} instalment`, day: Number(r.startDate.slice(8, 10)), amount: (r.monthlyPayment ?? 0) as number, cu: r.currency as string, overdue: false })),
    ...data.cashflow.filter(inView).filter((r) => r.direction === "PAYABLE" && r.outstanding > 0).map((r) => ({ key: `p${r.id}`, name: r.person, what: `You owe${r.description ? ` · ${r.description}` : ""}`, day: r.dueDate ? Number(String(r.dueDate).slice(8, 10)) : 99, amount: r.outstanding as number, cu: r.currency as string, overdue: r.status === "OVERDUE" })),
  ].sort((a, b) => a.day - b.day);

  const combined = currency === "ALL" && fx && currencies.length > 1 ? (["net", "assets", "liabilities"] as const).map((k) => total(currencies.map((cu) => ({ amount: worth(data, cu)[k], currency: cu })), showIn, fx)) : null;

  return (
    <div className={gs.dash}>
      <TripleWalletShowcase
        creditCards={data.cards}
        debitCards={data.accounts}
        otherCards={[
          ...data.investments.map((i) => ({ id: i.id, cardName: i.institution || "Investment", issuer: i.accountType || "Brokerage", currentBalance: i.currentValue ?? 0, currency: i.currency ?? "USD", last4: "INV", cardholder: "PORTFOLIO" })),
          ...data.cash.map((c) => ({ id: c.id, cardName: `Cash (${c.location || "Holding"})`, issuer: "Liquid Reserve", currentBalance: c.amount ?? 0, currency: c.currency ?? "USD", last4: "CASH", cardholder: "CASH ON HAND" })),
          ...data.loans.map((l) => ({ id: l.id, cardName: l.lender || "Loan", issuer: String(l.loanType || "Loan").replace(/_/g, " "), currentBalance: l.currentBalance ?? 0, currency: l.currency ?? "USD", last4: "LOAN", cardholder: "LIABILITY" })),
        ]}
        activeTab="overview"
        currency={currencies[0] ?? "USD"}
        onSelectTab={onGoto}
      />

      {currencies.length === 0 && <p className={gs.empty}>Nothing recorded yet. <button type="button" className={gs.link} onClick={() => onGoto("accounts")}>Add an account</button></p>}

      {combined && combined.every((v) => v !== null) && (
        <div className={gs.grid}>
          <div className={gs.rowTitle}>All currencies, converted to
            <span className="flex rounded-xl border border-surface-muted bg-surface p-1 normal-case tracking-normal" role="group" aria-label="Show the combined total in">
              {(["INR", "USD"] as const).map((c) => <button key={c} type="button" onClick={() => setShowIn(c)} aria-pressed={showIn === c} className={`rounded-lg px-3 py-1 text-xs font-semibold ${showIn === c ? "bg-accent text-on-accent" : "text-gray-500 hover:bg-surface-muted"}`}>{c}</button>)}
            </span>
          </div>
          <Stat title="Total net worth" w={4} value={`${combined[0]! < 0 ? "−" : ""}${formatMoney(Math.abs(combined[0]!), showIn)}`} bg={combined[0]! < 0 ? TINT.red : TINT.green} sub={rateNote(fx!)} />
          <Stat title="Total assets" w={4} value={formatMoney(combined[1]!, showIn)} bg={TINT.blue} sub="accounts · investments · cash" />
          <Stat title="Total liabilities" w={4} value={formatMoney(combined[2]!, showIn)} bg={combined[2]! > 0 ? TINT.red : TINT.grey} sub="cards · loans" />
        </div>
      )}

      {currencies.map((cu) => {
        const w = worth(data, cu);
        const m = (v: number) => formatMoney(v, cu);
        const of = (rows: Row[]) => rows.filter((r) => r.currency === cu);
        const history = data.snapshots[cu] ?? [];
        const first = history[0]?.net, change = first !== undefined && history.length > 1 ? w.net - first : null;
        const rec = cashflowTotals(data, "RECEIVABLE", cu), pay = cashflowTotals(data, "PAYABLE", cu);
        const records = (["accounts", "cards", "loans", "investments", "cash"] as const).flatMap((kind) => of(data[kind]).map((row) => ({ kind, row })));
        const value = (kind: keyof typeof KIND_LABEL, r: Row) => kind === "investments" ? r.currentValue : kind === "cash" ? r.amount : r.currentBalance;
        const detail = (kind: keyof typeof KIND_LABEL, r: Row) =>
          kind === "cards" && r.creditLimit ? `${Math.round((r.currentBalance / r.creditLimit) * 100)}% of ${m(r.creditLimit)} used`
          : kind === "loans" && r.originalAmount ? `${Math.round((1 - r.currentBalance / r.originalAmount) * 100)}% paid${r.interestRate ? ` · ${r.interestRate}%` : ""}`
          : kind === "investments" && r.costBasis ? `${r.currentValue >= r.costBasis ? "+" : "−"}${m(Math.abs(r.currentValue - r.costBasis))} gain`
          : kind === "accounts" && r.apy != null ? `${r.apy}% APY` : "";
        return (
          <div key={cu} className={gs.grid}>
            {currencies.length > 1 && <div className={gs.rowTitle}>{cu}</div>}
            <Stat title="Net worth" w={3} value={`${w.net < 0 ? "−" : ""}${m(Math.abs(w.net))}`} bg={w.net < 0 ? TINT.red : TINT.green} sub={change === null ? "assets minus what you owe" : `${change >= 0 ? "▲" : "▼"} ${m(Math.abs(change))} in ${history.length - 1} months`} />
            <Stat title="Assets" w={3} value={m(w.assets)} bg={TINT.blue} sub={`${w.assets > 0 ? Math.round((Math.max(0, w.net) / w.assets) * 100) : 0}% is yours after debts`} />
            <Stat title="Liabilities" w={2} value={m(w.liabilities)} bg={w.liabilities > 0 ? TINT.red : TINT.grey} sub="cards · loans" />
            <Stat title="Investments" w={2} value={m(w.investments)} bg={TINT.purple} sub={`${of(data.investments).length} accounts`} />
            <Stat title="Cash on hand" w={2} value={m(w.liquid)} bg={TINT.yellow} sub="bank + cash" />

            <Panel title="Net worth, assets and liabilities" w={8} hint={history.length ? `last ${history.length} months` : undefined}>
              {history.length >= 2 ? (
                <TimeSeries labels={history.map((h) => short(h.month))} format={m} series={[
                  { name: "Net worth", color: G.blue, values: history.map((h) => h.net), fill: true },
                  { name: "Assets", color: G.green, values: history.map((h) => h.assets), dashed: true },
                  { name: "Liabilities", color: G.red, values: history.map((h) => h.liabilities), dashed: true },
                ]} />
              ) : <p className={gs.empty}>The history builds up from monthly snapshots, taken automatically.</p>}
            </Panel>
            <Panel title="Where the money sits" w={4}>
              <Donut format={m} slices={[{ name: "Bank accounts", value: Math.max(0, w.accounts), color: G.green }, { name: "Investments", value: w.investments, color: G.purple }, { name: "Cash", value: w.cash, color: G.yellow }].filter((x) => x.value > 0)} />
            </Panel>

            <Panel title="Card utilization" w={4} hint="keep under 30%">
              {of(data.cards).length ? <BarGauge rows={of(data.cards).map((r) => { const u = r.creditLimit ? r.currentBalance / r.creditLimit : 0; return { name: r.cardName, pct: u, value: r.creditLimit ? `${Math.round(u * 100)}%` : "—", color: u > 0.7 ? G.red : u > 0.3 ? G.yellow : G.green }; })} /> : <p className={gs.empty}>No cards</p>}
            </Panel>
            <Panel title="Loans paid off" w={4}>
              {of(data.loans).length ? <BarGauge rows={of(data.loans).map((r) => { const p = r.originalAmount ? Math.max(0, 1 - r.currentBalance / r.originalAmount) : 0; return { name: r.lender, pct: p, value: r.originalAmount ? `${Math.round(p * 100)}%` : "—", color: G.blue }; })} /> : <p className={gs.empty}>No loans</p>}
            </Panel>
            <Panel title="Cashflow with people" w={4} hint={<button type="button" className={gs.link} onClick={() => onGoto("cashflow")}>Open</button>}>
              <table className={gs.table}><tbody>
                <tr><td>Owed to me</td><td className={gs.num} style={{ color: G.green }}>{m(rec.outstanding)}</td><td className={`${gs.num} ${gs.muted}`}>{rec.open} open</td></tr>
                <tr><td>I owe</td><td className={gs.num} style={{ color: G.red }}>{m(pay.outstanding)}</td><td className={`${gs.num} ${gs.muted}`}>{pay.open} open</td></tr>
                <tr><td>Net</td><td className={gs.num} style={{ color: rec.outstanding - pay.outstanding < 0 ? G.red : G.green }}>{rec.outstanding - pay.outstanding < 0 ? "−" : "+"}{m(Math.abs(rec.outstanding - pay.outstanding))}</td><td className={gs.num}>{rec.overdue + pay.overdue ? <span className={gs.pill} style={{ background: G.red }}>{rec.overdue + pay.overdue} overdue</span> : ""}</td></tr>
              </tbody></table>
            </Panel>

            <Panel title="Everything you track" w={12} hint={`${records.length} records, all entered by hand`}>
              {records.length ? (
                <div className="overflow-x-auto"><table className={gs.table}>
                  <thead><tr><th>Type</th><th>Name</th><th>Institution</th><th className={gs.num}>Balance</th><th>Detail</th></tr></thead>
                  <tbody>{records.sort((a, b) => Math.abs(value(b.kind, b.row)) - Math.abs(value(a.kind, a.row))).map(({ kind, row }) => {
                    const liability = kind === "cards" || kind === "loans", v = value(kind, row) ?? 0;
                    return <tr key={kind + row.id}>
                      <td className={gs.muted}>{KIND_LABEL[kind]}</td>
                      <td><button type="button" className={gs.link} onClick={() => onGoto(kind)}>{row.accountName || row.cardName || (kind === "loans" ? `${String(row.loanType ?? "").replace(/_/g, " ")} loan` : "") || row.name || row.institution}</button></td>
                      <td className={gs.muted}>{row.institution || row.issuer || row.lender || String(row.holdingType ?? "").replace(/_/g, " ")}</td>
                      <td className={gs.num} style={{ color: liability ? G.red : undefined }}>{liability ? "−" : ""}{m(Math.abs(v))}</td>
                      <td className={gs.muted}>{detail(kind, row)}</td>
                    </tr>;
                  })}</tbody>
                </table></div>
              ) : <p className={gs.empty}>Nothing in {cu} yet</p>}
            </Panel>
          </div>
        );
      })}

      {currencies.length > 0 && (
        <div className={gs.grid}>
          <Panel title="Coming up" w={5} hint={`${coming.length} obligations`}>
            {coming.length ? (
              <table className={gs.table}><thead><tr><th>Day</th><th>What</th><th className={gs.num}>Amount</th></tr></thead>
                <tbody>{coming.map((x) => <tr key={x.key}><td>{x.overdue ? <span className={gs.pill} style={{ background: G.red }}>overdue</span> : x.day === 99 ? "—" : x.day}</td><td>{x.name}<div className={gs.muted} style={{ fontSize: 11, textTransform: "capitalize" }}>{x.what}</div></td><td className={gs.num}>{x.amount ? formatMoney(x.amount, x.cu) : "—"}</td></tr>)}</tbody></table>
            ) : <p className={gs.empty}>Nothing due</p>}
            <p className={gs.muted} style={{ fontSize: 11, marginTop: 6 }}>Built from what you entered. Nothing is ever paid automatically.</p>
          </Panel>
          <Panel title="Recent documents" w={4} hint={<button type="button" className={gs.link} onClick={() => onGoto("documents")}>All {data.documents.length}</button>}>
            {data.documents.length ? (
              <table className={gs.table}><tbody>{data.documents.slice(0, 5).map((d) => <tr key={d.id}><td><a className={gs.link} href={`/api/banking/documents/${d.id}`}>{d.title}</a><div className={gs.muted} style={{ fontSize: 11 }}>{ownerLabel(d.ownerRef)}</div></td><td className={gs.muted}>{DOC_TYPES.find((t) => t.value === d.docType)?.label ?? d.docType}</td></tr>)}</tbody></table>
            ) : <p className={gs.empty}>No documents yet</p>}
          </Panel>
          <Panel title="Security" w={3}>
            <p className={gs.text}>Account, routing and loan numbers are encrypted (AES-256-GCM). Revealing one needs your password and is logged without the value.</p>
            <table className={gs.table} style={{ marginTop: 8 }}><tbody>
              <tr><td>Encrypted fields</td><td className={gs.num}>{lockedCount}</td></tr>
              <tr><td>Bank connections</td><td className={gs.num}><span className={gs.pill} style={{ background: G.green }}>None</span></td></tr>
            </tbody></table>
          </Panel>
        </div>
      )}
    </div>
  );
}
