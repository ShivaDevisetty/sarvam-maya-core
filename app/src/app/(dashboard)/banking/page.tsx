"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeftRight, CreditCard, FileText, HandCoins, Landmark, TrendingUp, Wallet } from "lucide-react";
import { pageEnter } from "@/lib/motion";
import { ACCOUNT_SECTIONS, SECTIONS, type Option, type SectionKey } from "@/lib/bankingSections";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";
import { DocumentsPanel } from "@/components/banking/DocumentsPanel";
import { SectionView } from "@/components/banking/SectionView";

type Tab = SectionKey | "documents";

const TABS: { value: Tab; label: string; icon: React.ReactNode }[] = [
  { value: "accounts", label: "Bank Accounts", icon: <Landmark size={14} /> },
  { value: "cards", label: "Credit Cards", icon: <CreditCard size={14} /> },
  { value: "loans", label: "Loans", icon: <HandCoins size={14} /> },
  { value: "investments", label: "Investments", icon: <TrendingUp size={14} /> },
  { value: "cash", label: "Cash & Wallet", icon: <Wallet size={14} /> },
  { value: "transactions", label: "Transactions", icon: <ArrowLeftRight size={14} /> },
  { value: "documents", label: "Financial Documents", icon: <FileText size={14} /> },
];

export default function BankingPage() {
  const [tab, setTab] = useState<Tab>("accounts");
  const [accountOptions, setAccountOptions] = useState<Option[]>([]);

  // Records a transaction or document can point at, refreshed whenever the tab changes.
  useEffect(() => {
    let cancelled = false;
    Promise.all(ACCOUNT_SECTIONS.map(async (key) => {
      const response = await fetch(`/api/banking/${key}`);
      const rows = response.ok ? await response.json() : [];
      const cfg = SECTIONS[key];
      return rows.map((row: any) => ({ value: `${key}:${row.id}`, label: `${cfg.singular[0].toUpperCase()}${cfg.singular.slice(1)}: ${cfg.title(row)}` }));
    })).then((groups) => { if (!cancelled) setAccountOptions(groups.flat()); });
    return () => { cancelled = true; };
  }, [tab]);

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
      <div className="flex items-center gap-3">
        <IconChip icon={Landmark} tint="mint" />
        <div>
          <h1 className="text-3xl font-bold">Banking & Accounts</h1>
          <p className="text-sm text-gray-500">Everything is entered by hand. Nothing connects to your bank. Locked fields are stored encrypted.</p>
        </div>
      </div>

      <FilterPills<Tab> value={tab} onChange={setTab} options={TABS} />

      {tab === "documents" ? (
        <div className="rounded-card bg-surface p-6 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <DocumentsPanel defaultDocType="bank_statement" linkOptions={accountOptions} />
        </div>
      ) : (
        <SectionView key={tab} cfg={SECTIONS[tab]} accountOptions={accountOptions} />
      )}
    </motion.div>
  );
}
