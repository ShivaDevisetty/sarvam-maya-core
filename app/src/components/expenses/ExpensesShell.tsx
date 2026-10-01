"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, ChevronLeft, ChevronRight, CreditCard, Download, FileText, Plus, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { pageEnter } from "@/lib/motion";
import { currentMonth, expensesApi, monthLabel, shiftMonth, type Currency, type CurrencyFilter, type CurrencySummary } from "@/lib/expensesClient";
import { CURRENCIES, CURRENCY_SYMBOL, type AccountDto, type CategoryDto, type TransactionDto } from "@/lib/expensesTypes";
import { IconChip } from "@/components/ui/IconChip";
import { OverviewTab } from "./OverviewTab";
import { ExpensesChartCard } from "./ExpensesChartCard";
import { TransactionsTab } from "./TransactionsTab";
import { BudgetTab } from "./BudgetTab";
import { ReportsTab } from "./ReportsTab";
import { AccountsTab } from "./AccountsTab";
import { CategoriesTab } from "./CategoriesTab";
import { ExportTab } from "./ExportTab";
import { AddTransactionTab } from "./AddTransactionTab";

type Tab = "overview" | "transactions" | "budget" | "reports" | "accounts" | "categories" | "export" | "add";
const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "overview", label: "Overview", icon: <BarChart3 size={14} /> },
  { key: "transactions", label: "Transactions", icon: <FileText size={14} /> },
  { key: "budget", label: "Budget", icon: <Wallet size={14} /> },
  { key: "reports", label: "Reports", icon: <TrendingUp size={14} /> },
  { key: "accounts", label: "Accounts", icon: <CreditCard size={14} /> },
  { key: "categories", label: "Categories", icon: <ShoppingBag size={14} /> },
  { key: "export", label: "Export", icon: <Download size={14} /> },
  { key: "add", label: "Add expense", icon: <Plus size={14} /> },
];

export function ExpensesShell() {
  const [tab, setTab] = useState<Tab>("overview");
  // The month comes from the browser's clock after mount: the server runs in UTC, so in the evening (US time) at a
  // month end it would render next month and the page would fail to hydrate. "" until then.
  const [month, setMonth] = useState("");
  useEffect(() => setMonth(currentMonth()), []);
  const [currency, setCurrency] = useState<CurrencyFilter>("USD");
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [summaries, setSummaries] = useState<Record<string, CurrencySummary>>({});
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [readOnly, setReadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadStatic = useCallback(async () => {
    const [acc, cat] = await Promise.all([expensesApi.accounts(), expensesApi.categories()]);
    if (acc.status === 403 || cat.status === 403) setReadOnly(true);
    if (acc.data) setAccounts(acc.data);
    if (cat.data) setCategories(cat.data);
  }, []);

  const loadSummary = useCallback(async () => {
    if (!month) return;
    const { data } = await expensesApi.summary(month, currency);
    if (data) setSummaries(data.currencies);
  }, [month, currency]);

  const loadTransactions = useCallback(async () => {
    if (!month) return;
    const { data } = await expensesApi.transactions({ month, currency });
    if (data) setTransactions(data);
  }, [month, currency]);

  const refreshAll = useCallback(async () => { setLoading(true); await Promise.all([loadStatic(), loadSummary(), loadTransactions()]); setLoading(false); }, [loadStatic, loadSummary, loadTransactions]);

  useEffect(() => { if (month) refreshAll(); }, [refreshAll, month]);

  const shownCurrencies: Currency[] = currency === "ALL" ? CURRENCIES.filter((c) => summaries[c]) : [currency];
  const transactionCountMonth = transactions.length;
  const overspendByCurrency = new Map<Currency, Set<string>>();
  for (const cur of shownCurrencies) overspendByCurrency.set(cur, new Set((summaries[cur]?.budgets ?? []).filter((b) => b.status === "over").map((b) => b.categoryId)));

  if (!month) return null;

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-5 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconChip icon="expenses" tint="lilac" />
          <div>
            <h1 className="text-3xl font-bold">Expenses & Spending</h1>
            <p className="text-sm text-gray-500">{transactionCountMonth} transaction{transactionCountMonth === 1 ? "" : "s"} logged by hand for {monthLabel(month)}.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-surface-muted bg-surface p-1">
            {(["USD", "INR", "ALL"] as CurrencyFilter[]).map((c) => (
              <button key={c} onClick={() => setCurrency(c)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${currency === c ? "bg-accent text-on-accent" : "text-gray-500 hover:bg-surface-muted"}`}>{c === "ALL" ? "Both" : `${CURRENCY_SYMBOL[c]} ${c}`}</button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-surface-muted bg-surface p-1">
            <button onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month" className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted"><ChevronLeft size={16} /></button>
            <span className="w-32 text-center text-sm font-medium">{monthLabel(month)}</span>
            <button onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Next month" className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted"><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-surface-muted">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm ${tab === t.key ? "border-accent font-medium text-accent" : "border-transparent text-gray-500 hover:text-accent"}`}>{t.icon}{t.label}</button>
        ))}
      </div>

      {loading ? (
        <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading...</p>
      ) : (
        <PerCurrency currencies={shownCurrencies} tab={tab}>
          {(cur) => {
            const summary = summaries[cur];
            if (!summary) return null;
            switch (tab) {
              case "overview": return <OverviewTab part="hero" currency={cur} summary={summary} onGoto={setTab} />;
              case "budget": return <BudgetTab currency={cur} summary={summary} categories={categories} onChanged={refreshAll} />;
              case "reports": return <ReportsTab currency={cur} summary={summary} />;
              default: return null;
            }
          }}
        </PerCurrency>
      )}

      {/* Overview: heroes above, then one full-width chart card (one cell per currency), then the rest. */}
      {!loading && tab === "overview" && shownCurrencies.length > 0 && (
        <>
          <ExpensesChartCard currencies={shownCurrencies} summaries={summaries} categories={categories} transactions={transactions} month={month} />
          <PerCurrency currencies={shownCurrencies} tab={tab}>
            {(cur) => summaries[cur] ? <OverviewTab part="body" currency={cur} summary={summaries[cur]} onGoto={setTab} /> : null}
          </PerCurrency>
        </>
      )}

      {!loading && tab === "transactions" && (
        <TransactionsTab
          transactions={transactions} accounts={accounts} categories={categories}
          budgetOverspend={new Set([...overspendByCurrency.values()].flatMap((s) => [...s]))}
          onChanged={refreshAll}
        />
      )}
      {!loading && tab === "accounts" && <AccountsTab accounts={accounts} onChanged={refreshAll} />}
      {!loading && tab === "categories" && shownCurrencies[0] && summaries[shownCurrencies[0]] && <CategoriesTab categories={categories} summary={summaries[shownCurrencies[0]]} onChanged={refreshAll} />}
      {!loading && tab === "export" && (
        <ExportTab month={month} transactionCountAll={Object.values(summaries).reduce((sum, s) => sum + s.totals.transactionCount, 0) || transactions.length} transactionCountMonth={transactionCountMonth} />
      )}
      {!loading && tab === "add" && !readOnly && (
        <AddTransactionTab accounts={accounts} categories={categories} onSaved={(savedMonth, savedCurrency) => { setMonth(savedMonth); setCurrency(savedCurrency); setTab("transactions"); refreshAll(); }} />
      )}
      {readOnly && tab === "add" && <p className="rounded-card border border-surface-muted bg-surface p-6 text-sm text-gray-500">You have read-only access to Expenses & Spending.</p>}
    </motion.div>
  );
}

// Overview/Budget/Reports repeat "per currency" when the toggle is set to Both, each under its own heading.
function PerCurrency({ currencies, tab, children }: { currencies: Currency[]; tab: Tab; children: (currency: Currency) => React.ReactNode }) {
  if (!["overview", "budget", "reports"].includes(tab)) return null;
  return (
    <div className="flex flex-col gap-8">
      {currencies.map((cur) => (
        <div key={cur}>
          {currencies.length > 1 && <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">{CURRENCY_SYMBOL[cur]} {cur}</h2>}
          {children(cur)}
        </div>
      ))}
      {currencies.length === 0 && <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">No data yet.</p>}
    </div>
  );
}
