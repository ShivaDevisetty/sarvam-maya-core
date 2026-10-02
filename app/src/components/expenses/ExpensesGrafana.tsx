"use client";

import { formatMoney, monthLabel, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { ACCOUNT_KIND_LABEL, CURRENCY_SYMBOL } from "@/lib/expensesTypes";
import { BarGauge, Donut, Gauge, gs, Panel, Stat, TimeSeries } from "@/components/grafana/Grafana";

// Chart colours that read on the app's light and dark backgrounds (status colours match --success/--warning/--danger).
const G = { green: "#30A46C", yellow: "#F5A524", orange: "#F97316", red: "#E5484D", blue: "#3B82F6", purple: "#8B5CF6", teal: "#14B8A6" };
const PALETTE = [G.blue, G.green, G.yellow, G.orange, G.purple, G.teal, G.red];
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });

// Expenses & Spending › Overview: Grafana-style panels drawn as the app's own cards (gs.app). Currency and month come
// from the module header like every other tab; with "Both" the panels repeat once per currency (never converted).
export function ExpensesGrafana({ currencies, summaries, month, onGoto }: {
  currencies: Currency[]; summaries: Record<string, CurrencySummary>; month: string; onGoto: (tab: "budget") => void;
}) {
  return (
    <div className={`${gs.dash} ${gs.app}`}>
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
        const slices = [...top.map((c, i) => ({ name: c.name, value: c.total, color: PALETTE[i % PALETTE.length] })), ...(rest > 0 ? [{ name: "Other", value: rest, color: "#94A3B8" }] : [])];
        return (
          <div key={cu} className={gs.grid}>
            {currencies.length > 1 && <div className={gs.rowTitle}>{CURRENCY_SYMBOL[cu]} {cu}</div>}
            <Stat title={`Spent · ${short(month)}`} value={m(totals.expense)} bg={totals.expense === 0 ? "var(--surface)" : vsAvg !== null && vsAvg > 0 ? "var(--tint-peach)" : "var(--tint-mint)"}
              sub={vsAvg === null ? "no average yet" : `${vsAvg > 0 ? "▲" : "▼"} ${Math.abs(Math.round(vsAvg * 100))}% vs your ${m(average.average)} average`} />
            <Stat title="Income" value={m(totals.income)} bg="var(--tint-lilac)" sub={`${totals.transactionCount} transactions · ${totals.recurringCount} recurring`} />
            <Stat title="Net saved" value={`${totals.net < 0 ? "−" : ""}${m(Math.abs(totals.net))}`} bg={totals.net < 0 ? "var(--tint-pink)" : "var(--tint-mint)"} sub={totals.net < 0 ? "spent more than came in" : "income minus spending"} />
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
    </div>
  );
}
