"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { pageEnter } from "@/lib/motion";
import { ACCOUNT_SECTIONS, SECTIONS, type Option, type SectionKey } from "@/lib/bankingSections";
import { AppIcon } from "@/components/icons/AppIcon";
import { FilterPills } from "@/components/ui/FilterPills";
import { PageHeader } from "@/components/ui/PageHeader";
import { HideAmountsButton } from "@/components/ui/HideAmountsButton";
import { useCurrency } from "@/context/CurrencyContext";
import { BankingOverview, type CurrencyView } from "@/components/banking/BankingOverview";
import { CashflowView } from "@/components/banking/CashflowView";
import { DocumentsPanel } from "@/components/banking/DocumentsPanel";
import { SectionView } from "@/components/banking/SectionView";

type Tab = SectionKey | "overview" | "documents";

const TABS: { value: Tab; label: string; icon: React.ReactNode }[] = [
  { value: "overview", label: "Overview", icon: <AppIcon name="analytics" size={14} /> },
  { value: "accounts", label: "Bank Accounts", icon: <AppIcon name="bank" size={14} /> },
  { value: "cards", label: "Credit Cards", icon: <AppIcon name="credit-card" size={14} /> },
  { value: "loans", label: "Loans", icon: <AppIcon name="loan" size={14} /> },
  { value: "investments", label: "Investments", icon: <AppIcon name="investment" size={14} /> },
  { value: "cash", label: "Cash", icon: <AppIcon name="cash" size={14} /> },
  { value: "transactions", label: "Transactions", icon: <AppIcon name="transaction" size={14} /> },
  { value: "cashflow", label: "Owed & Lent", icon: <AppIcon name="family" size={14} /> },
  { value: "documents", label: "Statements", icon: <AppIcon name="document" size={14} /> },
];

export default function BankingPage() {
  const [tab, setTab] = useState<Tab>("overview");
  // A search result names its tab (?tab=cards, lib/searchCore.ts).
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("tab");
    if (TABS.some((t) => t.value === asked)) setTab(asked as Tab);
  }, []);
  const { selectedCurrency } = useCurrency();
  const [currency, setCurrency] = useState<CurrencyView>(
    selectedCurrency === "USD" || selectedCurrency === "INR" ? (selectedCurrency as CurrencyView) : "ALL"
  );

  useEffect(() => {
    if (selectedCurrency === "USD" || selectedCurrency === "INR") {
      setCurrency(selectedCurrency as CurrencyView);
    } else {
      setCurrency("ALL");
    }
  }, [selectedCurrency]);
  const [accountOptions, setAccountOptions] = useState<Option[]>([]);

  // Records a transaction or document can point at. Only those two tabs use the list, so only they fetch it.
  const needsAccounts = tab === "transactions" || tab === "documents";
  useEffect(() => {
    if (!needsAccounts) return;
    let cancelled = false;
    Promise.all(ACCOUNT_SECTIONS.map(async (key) => {
      const response = await fetch(`/api/banking/${key}`);
      const rows = response.ok ? await response.json() : [];
      const cfg = SECTIONS[key];
      return rows.map((row: any) => ({ value: `${key}:${row.id}`, label: `${cfg.singular[0].toUpperCase()}${cfg.singular.slice(1)}: ${cfg.title(row)}` }));
    })).then((groups) => { if (!cancelled) setAccountOptions(groups.flat()); });
    return () => { cancelled = true; };
  }, [needsAccounts, tab]);

  return (
    <>
      <motion.div {...pageEnter} className="flex min-h-screen flex-col">
        <PageHeader currency
          title="Net Worth"
          subtitle="Everything is entered by hand. Nothing connects to your bank. Account and loan numbers are encrypted and only shown after you re-enter your password."
          actions={<HideAmountsButton />}
        />
        <div className="flex flex-col gap-6 p-5 sm:p-8">

        <FilterPills<Tab> value={tab} onChange={setTab} options={TABS} />

        {tab === "overview" ? (
          <BankingOverview currency={currency} onGoto={setTab} />
        ) : tab === "cashflow" ? (
          <CashflowView currency={currency} />
        ) : tab === "documents" ? (
          <div className="rounded-card bg-surface p-6 shadow-card">
            <DocumentsPanel defaultDocType="bank_statement" linkOptions={accountOptions} />
          </div>
        ) : (
          <SectionView key={tab} cfg={SECTIONS[tab]} accountOptions={accountOptions} />
        )}
        </div>
      </motion.div>
    </>
  );
}
