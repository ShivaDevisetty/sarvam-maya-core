"use client";

import { ChevronLeft, ChevronRight, Download, Plus, RefreshCw, Wallet } from "lucide-react";
import { formatMoney, monthLabel, shiftMonth, type Currency, type CurrencyFilter, type CurrencySummary } from "@/lib/expensesClient";
import { ACCOUNT_KIND_LABEL, CURRENCY_SYMBOL } from "@/lib/expensesTypes";
import { BarGauge, Dashboard, Donut, G, GBG, Gauge, gs, Panel, Stat, TimeSeries, Variable } from "@/components/grafana/Grafana";

const PALETTE = [G.blue, G.green, G.yellow, G.orange, G.purple, G.teal, G.red];
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });

// Expenses & Spending › Overview as a Grafana dashboard: currency and month are dashboard variables; with "Both" the
// panels repeat once per currency (amounts are never converted).
export function ExpensesGrafana({ currencies, summaries, month, currency, onMonth, onCurrency, onGoto, onRefresh }: {
  currencies: Currency[]; summaries: Record<string, CurrencySummary>; month: string; currency: CurrencyFilter;
  onMonth: (m: string) => void; onCurrency: (c: CurrencyFilter) => void; onGoto: (tab: "add" | "budget" | "export") => void; onRefresh: () => void;
}) {
  const bar = (
    <>
      <Variable label="currency">
        <select aria-label="Currency" value={currency} onChange={(e) => onCurrency(e.target.value as CurrencyFilter)}>
          <option value="USD">USD</option><option value="INR">INR</option><option value="ALL">Both</option>
        </select>
      </Variable>
      <Variable label="month">
        <button type="button" aria-label="Previous month" onClick={() => onMonth(shiftMonth(month, -1))}><ChevronLeft size={14} /></button>
        <button type="button" style={{ cursor: "default" }} tabIndex={-1}>{monthLabel(month)}</button>
        <button type="button" aria-label="Next month" onClick={() => onMonth(shiftMonth(month, 1))}><ChevronRight size={14} /></button>
      </Variable>
      <span className={gs.tools}>
        <button type="button" className={`${gs.tbtn} ${gs.primary}`} onClick={() => onGoto("add")}><Plus size={14} />Add expense</button>
        <button type="button" className={gs.tbtn} onClick={() => onGoto("budget")}><Wallet size={14} />Budget</button>
        <button type="button" className={gs.tbtn} onClick={() => onGoto("export")}><Download size={14} />Export</button>
        <button type="button" className={gs.tbtn} onClick={onRefresh} aria-label="Refresh"><RefreshCw size={14} /></button>
      </span>
    </>
  );

  return (
    <Dashboard folder="Finance" title="Expenses & Spending" bar={bar}>
      {currencies.length === 0 && <p className={gs.empty}>No data yet for {monthLabel(month)}.</p>}
      {currencies.map((cu) => {
        const sm = summaries[cu];
        if (!sm) return null;
        const m = (v: number) => formatMoney(v, cu);
        const { totals, average, byCategory, byMerchant, budgets, accounts, trend } = sm;
        const rate = totals.income > 0 ? totals.net / totals.income : null;
        const vsAvg = average.average > 0 ? totals.expense / average.average - 1 : null;
        const catTotal = byCategory.reduce((t, c) => t + c.total, 0);
        const top = byCategory.slice(0, 5);
        const rest = byCategory.slice(5).reduce((t, c) => t + c.total, 0);
        const slices = [...top.map((c, i) => ({ name: c.name, value: c.total, color: PALETTE[i % PALETTE.length] })), ...(rest > 0 ? [{ name: "Other", value: rest, color: "#8e8e9a" }] : [])];
        return (
          <div key={cu} className={gs.grid}>
            {currencies.length > 1 && <div className={gs.rowTitle}>▾ currency: {CURRENCY_SYMBOL[cu]} {cu}</div>}
            <Stat title={`Spent · ${short(month)}`} value={m(totals.expense)} bg={totals.expense === 0 ? GBG.grey : vsAvg !== null && vsAvg > 0 ? GBG.orange : GBG.green}
              sub={vsAvg === null ? "no average yet" : `${vsAvg > 0 ? "▲" : "▼"} ${Math.abs(Math.round(vsAvg * 100))}% vs your ${m(average.average)} average`} />
            <Stat title="Income" value={m(totals.income)} bg={GBG.blue} sub={`${totals.transactionCount} transactions · ${totals.recurringCount} recurring`} />
            <Stat title="Net saved" value={`${totals.net < 0 ? "−" : ""}${m(Math.abs(totals.net))}`} bg={totals.net < 0 ? GBG.red : GBG.green} sub={totals.net < 0 ? "spent more than came in" : "income minus spending"} />
            <Panel title="Savings rate" w={3}>
              {rate === null ? <p className={gs.empty}>No income this month</p> : <Gauge pct={Math.max(0, rate)} label={`${Math.round(rate * 100)}%`} color={rate < 0 ? G.red : rate < 0.2 ? G.yellow : G.green} />}
            </Panel>

            <Panel title="Income vs spending" w={8} hint="last 6 months">
              <TimeSeries labels={trend.map((t) => short(t.month))} format={m}
                series={[{ name: "Income", color: G.green, values: trend.map((t) => t.income) }, { name: "Spending", color: G.orange, values: trend.map((t) => t.expense), fill: true }]} />
            </Panel>
            <Panel title="Spending by category" w={4} hint={catTotal ? m(catTotal) : undefined}>
              <Donut slices={slices} format={m} />
            </Panel>

            <Panel title="Budgets" w={6} hint={budgets.length ? `${budgets.filter((b) => b.status === "over").length} over` : undefined}>
              {budgets.length ? <BarGauge rows={budgets.map((b) => ({ name: b.name, pct: b.limit > 0 ? b.spent / b.limit : 0, value: `${b.limit > 0 ? Math.round((b.spent / b.limit) * 100) : 0}%`, color: b.status === "over" ? G.red : b.status === "close" ? G.yellow : G.green }))} />
                : <p className={gs.empty}>No budgets. <button type="button" className={gs.link} onClick={() => onGoto("budget")}>Add one</button></p>}
            </Panel>
            <Panel title="Top merchants" w={6}>
              {byMerchant.length ? (
                <table className={gs.table}><thead><tr><th>Merchant</th><th className={gs.num}>Amount</th><th className={gs.num}>Share</th></tr></thead>
                  <tbody>{byMerchant.slice(0, 6).map((r) => <tr key={r.merchant}><td>{r.merchant}</td><td className={gs.num}>{m(r.total)}</td><td className={`${gs.num} ${gs.muted}`}>{catTotal ? Math.round((r.total / catTotal) * 100) : 0}%</td></tr>)}</tbody></table>
              ) : <p className={gs.empty}>No spending yet</p>}
            </Panel>

            <Panel title="Accounts" w={12}>
              {accounts.length ? (
                <table className={gs.table}><thead><tr><th>Account</th><th>Type</th><th className={gs.num}>Balance</th><th className={gs.num}>In · {short(month)}</th><th className={gs.num}>Out · {short(month)}</th></tr></thead>
                  <tbody>{accounts.map((a) => <tr key={a.id}><td><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: a.color, marginRight: 8 }} />{a.name}</td><td className={gs.muted}>{ACCOUNT_KIND_LABEL[a.kind as keyof typeof ACCOUNT_KIND_LABEL] ?? a.kind}</td>
                    <td className={gs.num} style={{ color: a.balance < 0 ? G.red : undefined }}>{a.balance < 0 ? "−" : ""}{m(Math.abs(a.balance))}</td><td className={gs.num} style={{ color: G.green }}>{m(a.inThisMonth)}</td><td className={gs.num} style={{ color: G.orange }}>{m(a.outThisMonth)}</td></tr>)}</tbody></table>
              ) : <p className={gs.empty}>No accounts yet. Add one from the Accounts tab.</p>}
            </Panel>
          </div>
        );
      })}
    </Dashboard>
  );
}
