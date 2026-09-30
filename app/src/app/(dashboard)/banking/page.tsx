"use client";

import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { pageEnter } from "@/lib/motion";
import { ACCOUNT_SECTIONS, SECTIONS, type Option, type SectionKey } from "@/lib/bankingSections";
import { AppIcon } from "@/components/icons/AppIcon";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";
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
  { value: "cash", label: "Cash & Wallet", icon: <AppIcon name="cash" size={14} /> },
  { value: "transactions", label: "Transactions", icon: <AppIcon name="transaction" size={14} /> },
  { value: "cashflow", label: "Cashflow", icon: <AppIcon name="family" size={14} /> },
  { value: "documents", label: "Financial Documents", icon: <AppIcon name="document" size={14} /> },
];

const CURRENCIES: { value: CurrencyView; label: string }[] = [
  { value: "USD", label: "$ USD" },
  { value: "INR", label: "₹ INR" },
  { value: "ALL", label: "Both" },
];

export default function BankingPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [currency, setCurrency] = useState<CurrencyView>("USD");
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
    <MotionConfig reducedMotion="user">
      <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <IconChip icon="bank" tint="mint" />
            <div>
              <h1 className="text-3xl font-bold">Banking & Accounts</h1>
              <p className="max-w-xl text-sm text-gray-500">Everything is entered by hand. Nothing connects to your bank. Account and loan numbers are encrypted and only shown after you re-enter your password.</p>
            </div>
          </div>
          {(tab === "overview" || tab === "cashflow") && (
            <div className="flex rounded-xl border border-surface-muted bg-surface p-1" role="group" aria-label="Currency">
              {CURRENCIES.map((c) => (
                <button key={c.value} onClick={() => setCurrency(c.value)} aria-pressed={currency === c.value} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${currency === c.value ? "bg-accent text-white" : "text-gray-500 hover:bg-surface-muted"}`}>{c.label}</button>
              ))}
            </div>
          )}
        </div>

        <FilterPills<Tab> value={tab} onChange={setTab} options={TABS} />

        {tab === "overview" ? (
          <BankingOverview currency={currency} onGoto={setTab} />
        ) : tab === "cashflow" ? (
          <CashflowView currency={currency} />
        ) : tab === "documents" ? (
          <div className="rounded-card bg-surface p-6 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
            <DocumentsPanel defaultDocType="bank_statement" linkOptions={accountOptions} />
          </div>
        ) : (
          <SectionView key={tab} cfg={SECTIONS[tab]} accountOptions={accountOptions} onGoto={setTab} />
        )}
      </motion.div>
    </MotionConfig>
  );
}
