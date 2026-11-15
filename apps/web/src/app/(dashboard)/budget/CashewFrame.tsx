"use client";

import { useEffect, useRef, useState } from "react";
import { type AppLook } from "@/lib/cashewSettings";
import { applyCashewLook, CASHEW_FRAME, openCashewPage, shownCashewPage } from "@/lib/cashewFrame";
import { FilterPills } from "@/components/ui/FilterPills";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  CalendarClock,
  FileText,
  HandCoins,
  Home,
  Landmark,
  PiggyBank,
  Receipt,
  Repeat,
  Wallet,
} from "@/components/icons/lucide";
import { SECTIONS } from "@/lib/bankingSections";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";

// Budget's tabs: its 9 core views, by Cashew's own page numbers (its navigationFramework.dart at 9cfbe50). Since
// 2026-11-14 More, Settings, Notifications, Backup, About, Categories and Edit Titles open in Settings › Budget tools
// (/budget?tab=categories and ?tab=edit-titles redirect there); Calendar, the Edit Data menu, Dummy Data and Cashew Pro
// are gone; the main Calendar shows bills and renewals.
const TABS = [
  { value: "0", label: "Home", icon: <Home size={14} /> },
  { value: "1", label: "Transactions", icon: <FileText size={14} /> },
  { value: "2", label: "Budgets", icon: <Wallet size={14} /> },
  { value: "7", label: "All Spending", icon: <Receipt size={14} /> },
  { value: "5", label: "Subscriptions", icon: <Repeat size={14} /> },
  { value: "16", label: "Scheduled", icon: <CalendarClock size={14} /> },
  { value: "14", label: "Goals", icon: <PiggyBank size={14} /> },
  { value: "17", label: "Loans", icon: <HandCoins size={14} /> },
  { value: "9", label: "Accounts", icon: <Landmark size={14} /> },
];

export function CashewFrame({ look }: { look: AppLook }) {
  const [src, setSrc] = useState<string | null>(null);
  const [page, setPage] = useState("0");
  const [useTableView, setUseTableView] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    applyCashewLook(look);
    setSrc(CASHEW_FRAME);
  }, [look.palette, look.theme, look.accent, look.language, look.timeFormat, JSON.stringify(look.display)]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const shown = shownCashewPage(event, frame.current);
      if (shown !== null) setPage(String(shown));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function open(value: string) {
    setPage(value);
    setUseTableView(false);
    // Post page change directly to Cashew iframe
    openCashewPage(frame.current, Number(value));
  }

  if (!src) return null;
  const hasTableViewOption = page === "5" || page === "16" || page === "17";

  return (
    <div className="flex h-[calc(100dvh-80px-env(safe-area-inset-bottom))] flex-col overflow-y-auto md:h-[calc(100dvh-120px)]">
      <PageHeader title="Budget" subtitle="Budgets, goals and loans." />
      {/* The tabs as on Spending, with nothing around them that scrolls: they wrap on wider screens and swipe on phones. */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 sm:px-8">
        <div className="min-w-0 max-w-full">
          <FilterPills<string> value={page} onChange={open} options={TABS} wrap />
        </div>
        {hasTableViewOption && (
          <div className="flex items-center rounded-full bg-surface-muted p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setUseTableView(false)}
              className={`hit rounded-full px-3 py-1 transition-all ${
                !useTableView ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              Cashew App
            </button>
            <button
              type="button"
              onClick={() => setUseTableView(true)}
              className={`hit rounded-full px-3 py-1 transition-all ${
                useTableView ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              Database Table
            </button>
          </div>
        )}
      </div>

      {/* Main View Area */}
      {/* At least 420px tall: on a short phone the header and tabs scroll away instead of squeezing Budget. */}
      <div className={useTableView ? "hidden" : "block min-h-[420px] w-full flex-1"}>
        <iframe
          ref={frame}
          key={src}
          src={src}
          title="Budget (Cashew)"
          className="block h-full w-full border-0"
        />
      </div>

      {useTableView && (
        <div className="flex-1 overflow-y-auto px-5 pb-12 pt-4 sm:px-8 bg-surface">
          {page === "17" && (
            <SectionView
              key="loans"
              cfg={SECTIONS.loans}
              apiBase="/api/banking"
              docs={null}
              header={{
                title: "Loans",
                subtitle: "Track loan liabilities, terms, interest rates, and payoff progress.",
              }}
            />
          )}
          {page === "5" && (
            <SectionView
              key="subscriptions"
              cfg={SUBSCRIPTION_SECTION}
              apiBase="/api/budget"
              docs={null}
              header={{
                title: "Subscriptions",
                subtitle: "Manage recurring subscriptions, monthly commitments, and upcoming renewal dates.",
              }}
            />
          )}
          {page === "16" && (
            <SectionView
              key="scheduled"
              cfg={SCHEDULED_SECTION}
              apiBase="/api/budget"
              docs={null}
              header={{
                title: "Scheduled Bills",
                subtitle: "Manage upcoming bills, recurring dues, and scheduled payments.",
              }}
            />
          )}
        </div>
      )}

    </div>
  );
}
