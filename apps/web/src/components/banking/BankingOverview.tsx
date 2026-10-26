"use client";

import { useEffect, useState } from "react";
import { DOC_TYPES, formatMoney, type DocumentDto, type Row, type SectionKey } from "@/lib/bankingSections";
import { rateNote, total, useFx } from "@/lib/useFx";
import { BarGauge, G, gs, Panel, Stat, TINT } from "@/components/grafana/Grafana";
import { CategoryPieChart, SpendingLineChart } from "@/components/ui/charts";
import { TripleWalletShowcase } from "./TripleWalletShowcase";
import { Segmented } from "@/components/ui/Segmented";
import { Amount } from "@/components/ui/Amount";
import { percent } from "@/lib/displayState";
import { dateLocale } from "@/lib/displayState";

export type CurrencyView = "USD" | "INR" | "ALL";
type Tab = SectionKey | "overview" | "documents";
type Snapshot = { month: string; assets: number; liabilities: number; net: number };
type Data = { accounts: Row[]; cards: Row[]; loans: Row[]; investments: Row[]; cash: Row[]; documents: DocumentDto[]; snapshots: Record<string, Snapshot[]> };

const KIND_LABEL = { accounts: "Bank account", cards: "Credit card", loans: "Loan", investments: "Investment", cash: "Cash" } as const;
const sum = (rows: Row[], key: string) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", timeZone: "UTC" });

async function load(): Promise<Data> {
  const get = async (url: string) => { const r = await fetch(url); return r.ok ? r.json() : null; };
  const [accounts, cards, loans, investments, cash, documents, snapshots] = await Promise.all([
    get("/api/banking/accounts"), get("/api/banking/cards"), get("/api/banking/loans"), get("/api/banking/investments"),
    get("/api/banking/cash"), get("/api/banking/documents"), get("/api/banking/snapshots?months=6&currency=ALL"),
  ]);
  return { accounts: accounts ?? [], cards: cards ?? [], loans: loans ?? [], investments: investments ?? [], cash: cash ?? [], documents: documents ?? [], snapshots: snapshots?.currencies ?? {} };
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

export function BankingOverview({ currency, onGoto }: { currency: CurrencyView; onGoto: (tab: Tab) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [showIn, setShowIn] = useState<"INR" | "USD">("INR");
  const fx = useFx();
  useEffect(() => { load().then(setData); }, []);

  const present = new Set(data ? [...data.accounts, ...data.cards, ...data.loans, ...data.investments, ...data.cash].map((r) => r.currency as string) : []);
  const currencies = currency === "ALL" ? ["USD", "INR", ...[...present].filter((c) => c !== "USD" && c !== "INR").sort()].filter((c) => present.has(c)) : [currency];
  const today = new Date().toISOString().slice(0, 10);

  if (!data) return <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading...</p>;

  const inView = (r: Row) => currencies.includes(r.currency ?? "");
  const lockedCount = data.accounts.reduce((n, r) => n + (r.hasAccountNumber ? 1 : 0) + (r.hasRoutingNumber ? 1 : 0), 0) + data.cards.filter((r) => r.hasAccountNumber).length + data.loans.filter((r) => r.hasLoanNumber).length;
  const ownerLabel = (ref: string | null) => { if (!ref) return "General"; const [section, id] = ref.split(":"); const row = (data as unknown as Record<string, Row[]>)[section]?.find((r) => r.id === id); return row ? (row.accountName || row.cardName || row.lender || row.institution || row.name || "Record") : "Record"; };

  // Coming up: card due days and loan instalment days.
  const coming = [
    ...data.cards.filter(inView).filter((r) => r.paymentDueDay && r.currentBalance > 0).map((r) => ({ key: `c${r.id}`, name: r.cardName, what: `Card payment${r.autopay && r.autopay !== "off" ? " (autopay)" : ""}`, day: r.paymentDueDay as number, amount: r.currentBalance as number, cu: r.currency as string, overdue: false })),
    ...data.loans.filter(inView).filter((r) => r.startDate && (!r.endDate || r.endDate.slice(0, 10) >= today)).map((r) => ({ key: `l${r.id}`, name: r.lender, what: `${String(r.loanType).replace(/_/g, " ")} instalment`, day: Number(r.startDate.slice(8, 10)), amount: (r.monthlyPayment ?? 0) as number, cu: r.currency as string, overdue: false })),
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
            <span className="normal-case tracking-normal"><Segmented<"INR" | "USD"> label="Show the combined total in" value={showIn} onChange={setShowIn} options={[{ value: "INR", label: "INR" }, { value: "USD", label: "USD" }]} /></span>
          </div>
          <Stat title="Total net worth" w={4} value={`${combined[0]! < 0 ? "−" : ""}${formatMoney(Math.abs(combined[0]!), showIn, { short: true })}`} bg={combined[0]! < 0 ? TINT.red : TINT.green} sub={rateNote(fx!)} />
          <Stat title="Total assets" w={4} value={formatMoney(combined[1]!, showIn, { short: true })} bg={TINT.blue} sub="accounts · investments · cash" />
          <Stat title="Total liabilities" w={4} value={formatMoney(combined[2]!, showIn, { short: true })} bg={combined[2]! > 0 ? TINT.red : TINT.grey} sub="cards · loans" />
        </div>
      )}

      {currencies.map((cu) => {
        const w = worth(data, cu);
        const m = (v: number) => formatMoney(v, cu);
        const ms = (v: number) => formatMoney(v, cu, { short: true }); // headline totals (Short numbers)
        const of = (rows: Row[]) => rows.filter((r) => r.currency === cu);
        const history = data.snapshots[cu] ?? [];
        const first = history[0]?.net, change = first !== undefined && history.length > 1 ? w.net - first : null;
        const records = (["accounts", "cards", "loans", "investments", "cash"] as const).flatMap((kind) => of(data[kind]).map((row) => ({ kind, row })));
        const value = (kind: keyof typeof KIND_LABEL, r: Row) => kind === "investments" ? r.currentValue : kind === "cash" ? r.amount : r.currentBalance;
        const detail = (kind: keyof typeof KIND_LABEL, r: Row) =>
          kind === "cards" && r.creditLimit ? `${percent(r.currentBalance / r.creditLimit)} of ${m(r.creditLimit)} used`
          : kind === "loans" && r.originalAmount ? `${percent(1 - r.currentBalance / r.originalAmount)} paid${r.interestRate ? ` · ${r.interestRate}%` : ""}`
          : kind === "investments" && r.costBasis ? `${r.currentValue >= r.costBasis ? "+" : "−"}${m(Math.abs(r.currentValue - r.costBasis))} gain`
          : kind === "accounts" && r.apy != null ? `${r.apy}% APY` : "";
        return (
          <div key={cu} className={gs.grid}>
            {currencies.length > 1 && <div className={gs.rowTitle}>{cu}</div>}
            <Stat title="Net worth" w={3} value={`${w.net < 0 ? "−" : ""}${ms(Math.abs(w.net))}`} bg={w.net < 0 ? TINT.red : TINT.green} sub={change === null ? "assets minus what you owe" : `${change >= 0 ? "▲" : "▼"} ${m(Math.abs(change))} in ${history.length - 1} months`} />
            <Stat title="Assets" w={3} value={ms(w.assets)} bg={TINT.blue} sub={`${percent(w.assets > 0 ? Math.max(0, w.net) / w.assets : 0)} is yours after debts`} />
            <Stat title="Liabilities" w={2} value={ms(w.liabilities)} bg={w.liabilities > 0 ? TINT.red : TINT.grey} sub="cards · loans" />
            <Stat title="Investments" w={2} value={ms(w.investments)} bg={TINT.pink} sub={`${of(data.investments).length} accounts`} />
            <Stat title="Cash on hand" w={2} value={ms(w.liquid)} bg={TINT.yellow} sub="bank + cash" />

            <Panel title="Net worth trend" w={8} hint={history.length ? `last ${history.length} months` : undefined}>
              {history.length >= 2 ? (
                <SpendingLineChart
                  points={history.map((h) => ({
                    label: short(h.month),
                    amount: h.net,
                  }))}
                  currencySymbol={cu === "INR" ? "₹" : cu === "USD" ? "$" : cu}
                  color="var(--accent)"
                  height={190}
                />
              ) : <p className={gs.empty}>The history builds up from monthly snapshots, taken automatically.</p>}
            </Panel>
            <Panel title="Where the money sits" w={4}>
              <CategoryPieChart
                slices={[
                  { id: "bank", name: "Bank accounts", amount: Math.max(0, w.accounts), color: "var(--income)" },
                  { id: "invest", name: "Investments", amount: w.investments, color: "var(--accent)" },
                  { id: "cash", name: "Cash", amount: w.cash, color: "var(--container)" },
                ].filter((x) => x.amount > 0)}
                currencySymbol={cu === "INR" ? "₹" : cu === "USD" ? "$" : cu}
                currencyCode={cu}
                size={180}
              />
            </Panel>

            <Panel title="Card utilization" w={6} hint="keep under 30%">
              {of(data.cards).length ? <BarGauge rows={of(data.cards).map((r) => { const u = r.creditLimit ? r.currentBalance / r.creditLimit : 0; return { name: r.cardName, pct: u, value: r.creditLimit ? `${percent(u)}` : "—", color: u > 0.7 ? G.red : u > 0.3 ? G.yellow : G.green }; })} /> : <p className={gs.empty}>No cards</p>}
            </Panel>
            <Panel title="Loans paid off" w={6}>
              {of(data.loans).length ? <BarGauge rows={of(data.loans).map((r) => { const p = r.originalAmount ? Math.max(0, 1 - r.currentBalance / r.originalAmount) : 0; return { name: r.lender, pct: p, value: r.originalAmount ? `${percent(p)}` : "—", color: G.blue }; })} /> : <p className={gs.empty}>No loans</p>}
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
                      <td className={gs.num}><Amount direction={liability ? "out" : null}>{m(Math.abs(v))}</Amount></td>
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
