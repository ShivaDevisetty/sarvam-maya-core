"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Download, FileJson, FileSpreadsheet, Receipt, Briefcase, Calendar } from "@/components/icons/lucide";
import { cardHover } from "@/lib/motion";
import { monthLabel } from "@/lib/expensesClient";

export function ExportTab({
  month,
  transactionCountAll,
  transactionCountMonth,
}: {
  month: string;
  transactionCountAll: number;
  transactionCountMonth: number;
}) {
  const currentYear = new Date().getFullYear();
  const [references, setReferences] = useState(false);
  const withReferences = (href: string) => (references ? `${href}&references=1` : href);

  const standardCards = [
    {
      key: "json",
      label: "Full JSON Backup",
      detail: `${transactionCountAll} transactions, plus accounts, categories & budgets`,
      href: "/api/expenses/export?format=json",
      gradient: "linear-gradient(140deg,#8494a8,#3d4a5a)",
      icon: <FileJson size={20} />,
    },
    {
      key: "csv-all",
      label: "All Transactions (CSV)",
      detail: `${transactionCountAll} recorded transactions`,
      href: "/api/expenses/export?format=csv",
      gradient: "linear-gradient(140deg,#1fe0a6,#00885e)",
      icon: <FileSpreadsheet size={20} />,
    },
    {
      key: "csv-month",
      label: `${monthLabel(month)} (CSV)`,
      detail: `${transactionCountMonth} transactions this month`,
      href: `/api/expenses/export?format=csv&month=${month}`,
      gradient: "linear-gradient(140deg,#ff9152,#e04a05)",
      icon: <FileSpreadsheet size={20} />,
    },
  ];

  const taxCards = [
    {
      key: "tax-deductible",
      label: "Tax Deductible Expenses",
      detail: "All transactions tagged with #tax-deductible",
      href: "/api/expenses/export?format=csv&tag=tax-deductible",
      gradient: "linear-gradient(140deg,#3b82f6,#1d4ed8)",
      icon: <Receipt size={20} />,
    },
    {
      key: "business",
      label: "Business Expenses",
      detail: "Corporate and client expenses tagged with #business",
      href: "/api/expenses/export?format=csv&tag=business",
      gradient: "linear-gradient(140deg,#0d9488,#0f766e)",
      icon: <Briefcase size={20} />,
    },
    {
      key: "ytd",
      label: `${currentYear} Tax Year (YTD)`,
      detail: `All transactions from Jan 1, ${currentYear} to Dec 31, ${currentYear}`,
      href: `/api/expenses/export?format=csv&from=${currentYear}-01-01&to=${currentYear}-12-31`,
      gradient: "linear-gradient(140deg,#0ea5e9,#0369a1)",
      icon: <Calendar size={20} />,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Standard Full Exports */}
      <div>
        <h3 className="mb-1 text-sm font-bold text-fg">Full Exports &amp; Backups</h3>
        <p className="mb-3 text-xs text-muted">Complete ledger snapshots in CSV and structured JSON formats</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {standardCards.map((card) => (
            <motion.a
              key={card.key}
              href={withReferences(card.href)}
              {...cardHover}
              className="relative flex flex-col gap-2 overflow-hidden rounded-2xl p-5 text-white shadow-[0_18px_40px_color-mix(in_oklab,var(--text)_18%,transparent)]"
              style={{ background: card.gradient }}
            >
              <span className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                {card.icon}
              </div>
              <p className="relative text-base font-semibold">{card.label}</p>
              <p className="relative text-xs opacity-80">{card.detail}</p>
              <span className="relative mt-2 flex items-center gap-1 text-xs font-semibold">
                <Download size={13} /> Download CSV
              </span>
            </motion.a>
          ))}
        </div>
      </div>

      {/* Tax & Categorized Exports */}
      <div>
        <h3 className="mb-1 text-sm font-bold text-fg">Tax &amp; Categorized Reports</h3>
        <p className="mb-3 text-xs text-muted">1-click filtered downloads for accountant filing, tax deductibles, and business travel</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {taxCards.map((card) => (
            <motion.a
              key={card.key}
              href={withReferences(card.href)}
              {...cardHover}
              className="relative flex flex-col gap-2 overflow-hidden rounded-2xl p-5 text-white shadow-[0_18px_40px_color-mix(in_oklab,var(--text)_18%,transparent)]"
              style={{ background: card.gradient }}
            >
              <span className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                {card.icon}
              </div>
              <p className="relative text-base font-semibold">{card.label}</p>
              <p className="relative text-xs opacity-80">{card.detail}</p>
              <span className="relative mt-2 flex items-center gap-1 text-xs font-semibold">
                <Download size={13} /> Download Report
              </span>
            </motion.a>
          ))}
        </div>
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={references} onChange={(e) => setReferences(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
        <span>Include payment references<span className="block text-xs text-muted">Payment methods and apps are always included. References can identify a payment, so they&apos;re left out unless you tick this.</span></span>
      </label>

      <p className="text-xs text-muted">
        Exports stream directly from PostgreSQL with zero client leakage. Tag transactions with{" "}
        <code className="rounded bg-surface-muted px-1.5 py-0.5 font-semibold text-accent">#tax-deductible</code> or{" "}
        <code className="rounded bg-surface-muted px-1.5 py-0.5 font-semibold text-accent">#business</code> for auto-categorization.
      </p>
    </div>
  );
}
