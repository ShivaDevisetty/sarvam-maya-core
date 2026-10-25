"use client";

import { motion } from "framer-motion";
import { Download, FileJson, FileSpreadsheet } from "@/components/icons/lucide";
import { cardHover } from "@/lib/motion";
import { monthLabel } from "@/lib/expensesClient";

export function ExportTab({ month, transactionCountAll, transactionCountMonth }: { month: string; transactionCountAll: number; transactionCountMonth: number }) {
  const cards = [
    { key: "json", label: "Full JSON backup", detail: `${transactionCountAll} transactions, plus accounts, categories and budgets`, href: "/api/expenses/export?format=json", gradient: "linear-gradient(140deg,#8494a8,#3d4a5a)", icon: <FileJson size={20} /> },
    { key: "csv-all", label: "All transactions (CSV)", detail: `${transactionCountAll} rows`, href: "/api/expenses/export?format=csv", gradient: "linear-gradient(140deg,#1fe0a6,#00885e)", icon: <FileSpreadsheet size={20} /> },
    { key: "csv-month", label: `${monthLabel(month)} (CSV)`, detail: `${transactionCountMonth} rows`, href: `/api/expenses/export?format=csv&month=${month}`, gradient: "linear-gradient(140deg,#ff9152,#e04a05)", icon: <FileSpreadsheet size={20} /> },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map((card) => (
        <motion.a key={card.key} href={card.href} {...cardHover} className="relative flex flex-col gap-2 overflow-hidden rounded-2xl p-5 text-white shadow-[0_18px_40px_color-mix(in_oklab,var(--text)_18%,transparent)]" style={{ background: card.gradient }}>
          <span className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">{card.icon}</div>
          <p className="relative text-base font-semibold">{card.label}</p>
          <p className="relative text-xs opacity-80">{card.detail}</p>
          <span className="relative mt-2 flex items-center gap-1 text-xs font-semibold"><Download size={13} /> Download</span>
        </motion.a>
      ))}
      <p className="col-span-full text-xs text-gray-500">There is no import. Bring data in only by adding it by hand.</p>
    </div>
  );
}

