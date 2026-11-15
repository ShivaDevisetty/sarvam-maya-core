"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CalendarClock, ChevronLeft, ChevronRight, Download, FileText, HandCoins, Home, Landmark, PiggyBank, Receipt, Repeat, ShoppingBag, Wallet } from "@/components/icons/lucide";
import { pageEnter } from "@/lib/motion";
import { currentMonth, expensesApi, monthLabel, shiftMonth, type Currency, type CurrencyFilter, type CurrencySummary } from "@/lib/expensesClient";
import { CURRENCIES, CURRENCY_SYMBOL, type AccountDto, type CategoryDto, type TransactionDto } from "@/lib/expensesTypes";
import { askedBudgetTab, type BudgetTab as TabName } from "@/lib/budgetTabs";
import { SECTIONS } from "@/lib/bankingSections";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";
import { CashflowView } from "@/components/banking/CashflowView";
import { GoalsTab } from "./GoalsTab";
import { TransactionsTab } from "./TransactionsTab";
import { BudgetTab } from "./BudgetTab";
import { ReportsTab } from "./ReportsTab";
import { AccountsTab } from "./AccountsTab";
import { CategoriesTab } from "./CategoriesTab";
import { ExportTab } from "./ExportTab";
import { BatchCsvImportModal } from "./BatchCsvImportModal";
import { StatementDropZone } from "./StatementDropZone";
import { AddTransactionTab } from "./AddTransactionTab";
import { PageHeader } from "@/components/ui/PageHeader";
import { HideAmountsButton } from "@/components/ui/HideAmountsButton";
import { FilterPills } from "@/components/ui/FilterPills";
import { Fab } from "@/components/ui/Fab";
import { HomeTab } from "@/components/budget/HomeTab";
import { QuickAddDrawer } from "@/components/budget/QuickAddDrawer";
import { BillAlertsBanner } from "@/components/notifications/BillAlertsBanner";
import { useCurrency } from "@/context/CurrencyContext";

// Money › Budget (ADR 0019): every account's own transactions, budgets, subscriptions, bills, loans and accounts, in
// Neon. "add" (the expense form) opens from the add button, not a tab; Categories and Export open in place of
// Transactions' list, from its header.
type Tab = TabName | "add";
const TABS: { value: Tab; label: string; icon: React.ReactNode }[] = [
  { value: "home", label: "Home", icon: <Home size={14} /> },
  { value: "transactions", label: "Transactions", icon: <FileText size={14} /> },
  { value: "budgets", label: "Budgets", icon: <Wallet size={14} /> },
  { value: "all-spending", label: "All Spending", icon: <Receipt size={14} /> },
  { value: "subscriptions", label: "Subscriptions", icon: <Repeat size={14} /> },
  { value: "scheduled", label: "Scheduled", icon: <CalendarClock size={14} /> },
  { value: "goals", label: "Goals", icon: <PiggyBank size={14} /> },
  { value: "loans", label: "Loans", icon: <HandCoins size={14} /> },
  { value: "accounts", label: "Accounts", icon: <Landmark size={14} /> },
];

export function BudgetShell() {
  const [tab, setTab] = useState<Tab>("home");
  const [view, setView] = useState<"categories" | "export" | null>(null); // on Transactions, instead of its list
  // The month comes from the browser's clock after mount: the server runs in UTC, so in the evening (US time) at a
  // month end it would render next month and the page would fail to hydrate. "" until then.
  const [month, setMonth] = useState("");
  // A search result names its month and tab (?month=2026-03&tab=transactions, lib/searchCore.ts); Spending's old
  // links arrive here with their tab names mapped (?tab=transactions&view=export).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const asked = params.get("month");
    setMonth(asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : currentMonth());
    const askedTab = askedBudgetTab(params.get("tab"));
    if (askedTab) {
      setTab(askedTab.tab);
      if (askedTab.view) setView(askedTab.view);
    }
    const askedView = params.get("view");
    if (askedView === "categories" || askedView === "export") setView(askedView);
  }, []);

  const openTab = (next: Tab) => { setTab(next); setView(null); };
  // Home's links (accounts, budgets, goals, loans, what's due, all transactions) each open their tab.
  const goto = (to: TabName) => openTab(to);

  useEffect(() => {
    function handleNewExpense() {
      setTab("add");
    }
    window.addEventListener("expense:new", handleNewExpense);
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "new") {
      handleNewExpense();
    }
    return () => window.removeEventListener("expense:new", handleNewExpense);
  }, []);
  // Global currency context: defaults to selected currency (USD, INR, or ALL if other currency).
  const { selectedCurrency } = useCurrency();
  const [currency, setCurrency] = useState<CurrencyFilter>(
    selectedCurrency === "USD" || selectedCurrency === "INR" ? selectedCurrency : "ALL"
  );

  useEffect(() => {
    // A search result opening a transaction names its currency, so the row is on the list.
    const params = new URLSearchParams(window.location.search);
    const asked = params.get("currency");
    if (params.get("open") && (asked === "USD" || asked === "INR")) return setCurrency(asked);
    if (selectedCurrency === "USD" || selectedCurrency === "INR") {
      setCurrency(selectedCurrency);
    } else {
      setCurrency("ALL");
    }
  }, [selectedCurrency]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [statementFile, setStatementFile] = useState<File | null>(null);
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [summaries, setSummaries] = useState<Record<string, CurrencySummary>>({});
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [readOnly, setReadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  // Sample data (ADR 0019 release 3): null until known, "busy" while loading or clearing.
  const [sample, setSample] = useState<boolean | "busy" | null>(null);
  const [sampleError, setSampleError] = useState("");
  const [sampleVersion, setSampleVersion] = useState(0); // remounts the lists that load their own data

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

  useEffect(() => { expensesApi.sample().then(({ data }) => setSample(data ? data.on : null)); }, []);

  async function toggleSample() {
    const on = sample === true;
    if (on && !window.confirm("Clear the sample data? Your own records stay, except: transactions you added to the sample accounts go with them, ones you filed under a sample category lose that category, and a budget of yours made only of sample categories is removed.")) return;
    setSample("busy");
    setSampleError("");
    const { data, error } = on ? await expensesApi.clearSample() : await expensesApi.loadSample(new Date().toLocaleDateString("en-CA"));
    if (error) setSampleError(error);
    setSample(data ? data.on : on);
    setSampleVersion((v) => v + 1);
    await refreshAll();
  }

  const refreshAll = useCallback(async () => { setLoading(true); await Promise.all([loadStatic(), loadSummary(), loadTransactions()]); setLoading(false); }, [loadStatic, loadSummary, loadTransactions]);

  useEffect(() => { if (month) refreshAll(); }, [refreshAll, month]);

  const shownCurrencies: Currency[] = currency === "ALL" ? CURRENCIES.filter((c) => summaries[c]) : [currency];
  const transactionCountMonth = transactions.length;
  const overspendByCurrency = new Map<Currency, Set<string>>();
  for (const cur of shownCurrencies) overspendByCurrency.set(cur, new Set((summaries[cur]?.budgets ?? []).filter((b) => b.status === "over").flatMap((b) => b.categoryIds)));

  if (!month) return null;
  // Subscriptions, scheduled bills, goals and loans aren't kept by month: no month switcher or month loading there.
  const monthBound = tab !== "subscriptions" && tab !== "scheduled" && tab !== "goals" && tab !== "loans";

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col">
      <PageHeader currency
        title="Budget"
        subtitle={monthBound ? `${transactionCountMonth} transaction${transactionCountMonth === 1 ? "" : "s"} logged by hand for ${monthLabel(month)}.` : "Subscriptions, scheduled bills, goals and loans."}
        actions={
        <div className="flex flex-wrap items-center justify-end gap-2 max-sm:contents">
          {sample === true && (
            <span role="status" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-tint-peach px-3 text-xs font-semibold text-fg">
              <span aria-hidden className="h-2 w-2 rounded-full bg-accent" /> Sample data
            </span>
          )}
          {!readOnly && sample !== null && (
            <button type="button" onClick={toggleSample} disabled={sample === "busy"}
              className="h-10 rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg hover:bg-container/60 disabled:cursor-default disabled:text-muted">
              {sample === "busy" ? "Working…" : sample ? "Clear sample data" : "Load sample data"}
            </button>
          )}
          <HideAmountsButton />
          {monthBound && <div className="flex items-center gap-1 rounded-[15px] bg-surface-muted p-1">
            <button onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month" className="hit-44 rounded-[12px] p-1.5 text-muted hover:bg-container hover:text-on-container"><ChevronLeft size={16} /></button>
            <span className="w-32 text-center text-sm font-medium">{monthLabel(month)}</span>
            <button onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Next month" className="hit-44 rounded-[12px] p-1.5 text-muted hover:bg-container hover:text-on-container"><ChevronRight size={16} /></button>
          </div>}
          {/* Laptops: the add form, which also takes a dropped statement; phones and quick entry use the + button. */}
          {!readOnly && (
            <>
              <button type="button" onClick={() => setTab("add")} className="hidden h-10 items-center rounded-xl border border-line bg-surface px-4 text-[13px] font-bold md:inline-flex">Import statement</button>
              <button type="button" onClick={() => setTab("add")} className="hidden h-10 items-center rounded-xl bg-fg px-4 text-[13px] font-bold text-[var(--bg)] md:inline-flex">Add transaction</button>
            </>
          )}
        </div>
        }
      />
      <div className="flex flex-col gap-5 p-5 sm:p-8">

      <BillAlertsBanner />
      {sampleError && <p role="alert" className="rounded-card bg-surface p-4 text-sm text-expense shadow-card">{sampleError}</p>}

      {/* Statement import where transactions are added, not on every tab */}
      {!readOnly && (tab === "transactions" || tab === "add") && <StatementDropZone onFile={setStatementFile} />}
      {statementFile && <BatchCsvImportModal initialFile={statementFile} onClose={() => setStatementFile(null)} onImported={refreshAll} />}

      <FilterPills<Tab> value={tab} onChange={openTab} options={TABS} wrap />

      {loading ? (
        monthBound && <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading...</p>
      ) : (
        <PerCurrency currencies={shownCurrencies} tab={tab}>
          {(cur) => {
            const summary = summaries[cur];
            if (!summary) return null;
            switch (tab) {
              case "budgets": return <BudgetTab currency={cur} summary={summary} categories={categories} onChanged={refreshAll} />;
              case "all-spending": return <ReportsTab currency={cur} summary={summary} transactions={transactions} />;
              default: return null;
            }
          }}
        </PerCurrency>
      )}

      {!loading && tab === "home" && (
        <HomeTab key={sampleVersion} currencies={shownCurrencies} summaries={summaries} transactions={transactions} categories={categories} today={new Date().toLocaleDateString("en-CA")} onGoto={goto} />
      )}

      {!loading && tab === "transactions" && (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {view ? (
              <button type="button" onClick={() => setView(null)} className="hit mr-auto inline-flex h-9 items-center gap-1 rounded-full px-2 text-[13px] font-bold text-fg hover:bg-surface-muted"><ChevronLeft size={16} /> Transactions</button>
            ) : (
              <>
                <button type="button" onClick={() => setView("categories")} className="hit inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg hover:bg-container/60"><ShoppingBag size={14} /> Categories</button>
                <button type="button" onClick={() => setView("export")} className="hit inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg hover:bg-container/60"><Download size={14} /> Export</button>
              </>
            )}
          </div>
          {view === "categories" && (shownCurrencies[0] && summaries[shownCurrencies[0]]
            ? <CategoriesTab categories={categories} summary={summaries[shownCurrencies[0]]} onChanged={refreshAll} />
            : <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">No data yet.</p>)}
          {view === "export" && (
            <ExportTab month={month} transactionCountAll={Object.values(summaries).reduce((sum, s) => sum + s.totals.transactionCount, 0) || transactions.length} transactionCountMonth={transactionCountMonth} />
          )}
          {!view && (
            <TransactionsTab
              transactions={transactions} accounts={accounts} categories={categories}
              budgetOverspend={new Set([...overspendByCurrency.values()].flatMap((s) => [...s]))}
              onChanged={refreshAll}
            />
          )}
        </>
      )}
      {/* Subscriptions, scheduled bills and loans: Neon records of their own, not month-bound. */}
      {tab === "subscriptions" && <SectionView key={`subscriptions-${sampleVersion}`} cfg={SUBSCRIPTION_SECTION} apiBase="/api/budget" docs={null} />}
      {tab === "scheduled" && <SectionView key={`scheduled-${sampleVersion}`} cfg={SCHEDULED_SECTION} apiBase="/api/budget" docs={null} />}
      {!loading && tab === "goals" && <GoalsTab key={sampleVersion} accounts={accounts} categories={categories} currency={currency === "ALL" ? "USD" : currency} />}
      {tab === "loans" && (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Long-term loans</h2>
            <SectionView key={`loans-${sampleVersion}`} cfg={SECTIONS.loans} apiBase="/api/banking" docs={null} />
          </section>
          {/* Money lent and borrowed, with part payments: Banking's own ledger (ADR 0019). */}
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Owed &amp; lent</h2>
            <CashflowView key={sampleVersion} currency={currency === "USD" || currency === "INR" ? currency : "ALL"} />
          </section>
        </div>
      )}
      {!loading && tab === "accounts" && <AccountsTab accounts={accounts} live={new Map(Object.values(summaries).flatMap((sm) => sm.accounts.map((acc) => [acc.id, acc] as const)))} onChanged={refreshAll} />}
      {!loading && tab === "add" && !readOnly && (
        <AddTransactionTab accounts={accounts} categories={categories} onImported={refreshAll} onSaved={(savedMonth, savedCurrency) => { setMonth(savedMonth); setCurrency(savedCurrency); setTab("transactions"); refreshAll(); }} />
      )}
      {readOnly && tab === "add" && <p className="rounded-card bg-surface p-6 text-sm text-muted shadow-card">You have read-only access to Budget.</p>}
      </div>
      {/* Quick add (+): expense, income, transfer, goal funds or money owed, from any tab */}
      {!readOnly && tab !== "add" && <Fab label="Add" onClick={() => setQuickAddOpen(true)} />}
      {quickAddOpen && (
        <QuickAddDrawer accounts={accounts} categories={categories} currency={shownCurrencies[0] ?? "USD"} onClose={() => setQuickAddOpen(false)}
          onSaved={() => { setSampleVersion((v) => v + 1); refreshAll(); }} />
      )}
    </motion.div>
  );
}

// Budget/Reports repeat "per currency" when the toggle is set to Both, each under its own heading.
function PerCurrency({ currencies, tab, children }: { currencies: Currency[]; tab: Tab; children: (currency: Currency) => React.ReactNode }) {
  if (!["budgets", "all-spending"].includes(tab)) return null;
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
