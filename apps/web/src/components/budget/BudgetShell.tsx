"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { pageEnter } from "@/lib/motion";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { CurrencySelect } from "@/components/ui/CurrencySelect";
import { Fab } from "@/components/ui/Fab";
import { useDisplay } from "@/components/DisplayProvider";
import { AppIcon } from "@/components/icons/AppIcon";

import { BudgetHomeTab } from "./BudgetHomeTab";
import { BudgetTransactionsTab } from "./BudgetTransactionsTab";
import { BudgetsTab } from "./BudgetsTab";
import { GoalsTab } from "./GoalsTab";
import { SubscriptionsTab } from "./SubscriptionsTab";
import { ScheduledTab } from "./ScheduledTab";
import { LoansTab } from "./LoansTab";
import { AllSpendingTab } from "./AllSpendingTab";
import { EditDataTab } from "./EditDataTab";
import { QuickAddModal } from "./QuickAddModal";

type Tab =
  | "home"
  | "transactions"
  | "budgets"
  | "goals"
  | "subscriptions"
  | "scheduled"
  | "loans"
  | "analytics"
  | "edit-data";

const TABS: { value: Tab; label: string; icon: React.ReactNode }[] = [
  { value: "home", label: "Home", icon: <AppIcon name="home" size={14} /> },
  { value: "transactions", label: "Transactions", icon: <AppIcon name="transaction" size={14} /> },
  { value: "budgets", label: "Budgets", icon: <AppIcon name="analytics" size={14} /> },
  { value: "goals", label: "Goals", icon: <AppIcon name="target" size={14} /> },
  { value: "subscriptions", label: "Subscriptions", icon: <AppIcon name="refresh" size={14} /> },
  { value: "scheduled", label: "Scheduled", icon: <AppIcon name="calendar" size={14} /> },
  { value: "loans", label: "Loans", icon: <AppIcon name="loan" size={14} /> },
  { value: "analytics", label: "All Spending", icon: <AppIcon name="chart" size={14} /> },
  { value: "edit-data", label: "Edit Data", icon: <AppIcon name="settings" size={14} /> },
];

export function BudgetShell() {
  const [tab, setTab] = useState<Tab>("home");
  const display = useDisplay();
  const primary = display.currency || "USD";
  const [currency, setCurrency] = useState<string>("ALL");

  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [scheduled, setScheduled] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [accRes, catRes, budRes, goalRes, subRes, schRes, loanRes, txRes] =
        await Promise.all([
          fetch("/api/expenses/accounts"),
          fetch("/api/expenses/categories"),
          fetch("/api/budget/budgets"),
          fetch("/api/budget/goals"),
          fetch("/api/budget/subscriptions"),
          fetch("/api/budget/scheduled"),
          fetch("/api/budget/loans"),
          fetch(`/api/expenses/transactions?currency=${currency}&take=200`),
        ]);

      if (accRes.ok) setAccounts(await accRes.json());
      if (catRes.ok) setCategories(await catRes.json());
      if (budRes.ok) setBudgets(await budRes.json());
      if (goalRes.ok) setGoals(await goalRes.json());
      if (subRes.ok) setSubscriptions(await subRes.json());
      if (schRes.ok) setScheduled(await schRes.json());
      if (loanRes.ok) setLoans(await loanRes.json());
      if (txRes.ok) setTransactions(await txRes.json());
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <>
      <motion.div {...pageEnter} className="flex min-h-screen flex-col">
        <PageHeader
          title="Budget"
          subtitle="Day-to-day spending, budgets, goals, subscriptions, scheduled payments and loans."
          actions={
            <CurrencySelect
              value={currency}
              onChange={(val) => setCurrency(val)}
              primaryCurrency={primary}
              allowAll={true}
            />
          }
        />

        <div className="flex flex-col gap-6 p-5 sm:p-8">
          <FilterPills<Tab> value={tab} onChange={setTab} options={TABS} />

          {loading ? (
            <div className="flex items-center justify-center p-20 text-sm text-muted">
              Loading budget data…
            </div>
          ) : (
            <>
              {tab === "home" && (
                <BudgetHomeTab
                  currency={currency}
                  accounts={accounts}
                  budgets={budgets}
                  goals={goals}
                  subscriptions={subscriptions}
                  scheduled={scheduled}
                  loans={loans}
                  transactions={transactions}
                  onSelectTab={(t) => setTab(t as Tab)}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "transactions" && (
                <BudgetTransactionsTab
                  transactions={transactions}
                  categories={categories}
                  accounts={accounts}
                  currency={currency}
                  onRefresh={loadData}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "budgets" && (
                <BudgetsTab
                  budgets={budgets}
                  transactions={transactions}
                  categories={categories}
                  currency={currency}
                  onRefresh={loadData}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "goals" && (
                <GoalsTab
                  goals={goals}
                  currency={currency}
                  onRefresh={loadData}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "subscriptions" && (
                <SubscriptionsTab
                  subscriptions={subscriptions}
                  currency={currency}
                  onRefresh={loadData}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "scheduled" && (
                <ScheduledTab
                  scheduled={scheduled}
                  currency={currency}
                  onRefresh={loadData}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "loans" && (
                <LoansTab
                  loans={loans}
                  currency={currency}
                  onRefresh={loadData}
                  onOpenAdd={() => setIsAddOpen(true)}
                />
              )}

              {tab === "analytics" && (
                <AllSpendingTab
                  transactions={transactions}
                  categories={categories}
                  currency={currency}
                />
              )}

              {tab === "edit-data" && (
                <EditDataTab
                  categories={categories}
                  accounts={accounts}
                  currency={currency}
                  onRefresh={loadData}
                />
              )}
            </>
          )}
        </div>
      </motion.div>

      {/* Floating Action Button */}
      <Fab label="Add" onClick={() => setIsAddOpen(true)} />

      {/* Quick Add Modal */}
      <QuickAddModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={loadData}
        currency={currency}
        accounts={accounts}
        categories={categories}
      />
    </>
  );
}
