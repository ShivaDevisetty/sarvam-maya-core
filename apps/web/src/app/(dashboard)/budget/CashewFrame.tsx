"use client";

import { useEffect, useRef, useState } from "react";
import { type AppLook } from "@/lib/cashewSettings";
import { applyCashewLook, askCashewSample, CASHEW_FRAME, cashewSampleState, openCashewPage, shownCashewPage, type CashewSampleState } from "@/lib/cashewFrame";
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
  // Sample data, as Budget reports it (null until it has: the pill waits). `asked` words the busy pill.
  const [sample, setSample] = useState<CashewSampleState | null>(null);
  const [asked, setAsked] = useState<"load" | "clear">("load");
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    applyCashewLook(look);
    setSrc(CASHEW_FRAME); // the same frame: the sample state it last reported still holds
  }, [look.palette, look.theme, look.accent, look.language, look.timeFormat, JSON.stringify(look.display)]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const shown = shownCashewPage(event, frame.current);
      if (shown !== null) setPage(String(shown));
      const state = cashewSampleState(event, frame.current);
      if (state) setSample(state);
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

  function toggleSample() {
    if (sample === "on" && !window.confirm("Clear the sample data? Your own accounts, budgets and transactions stay. Anything you added to the sample accounts (Sample Bank, Euros, Bitcoin) goes with them.")) return;
    const action = sample === "on" ? "clear" : "load";
    setAsked(action);
    setSample("busy");
    askCashewSample(frame.current, action);
  }

  if (!src) return null;
  const hasTableViewOption = page === "5" || page === "16" || page === "17";

  return (
    <div className="flex h-[calc(100dvh-80px-env(safe-area-inset-bottom))] flex-col overflow-y-auto md:h-[calc(100dvh-120px)] md:overflow-hidden">
      <PageHeader
        title="Budget"
        subtitle="Budgets, goals and loans."
        actions={
          // Sample data lives only in Budget, in this browser (the patch's dashboardSample.dart); never on the server.
          <div className="flex flex-wrap items-center justify-end gap-2 max-sm:justify-center">
            {sample === "on" && (
              <span role="status" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-tint-peach px-3 text-xs font-semibold text-fg">
                <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
                Sample data active
              </span>
            )}
            <button type="button" onClick={toggleSample} disabled={sample === null || sample === "busy"} title={sample === null ? "Budget is still starting. If this stays, reload the page." : undefined}
              className="h-10 rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg hover:bg-container/60 disabled:cursor-default disabled:text-muted disabled:hover:bg-surface-muted">
              {sample === "busy" ? (asked === "clear" ? "Clearing sample data…" : "Loading sample data…") : sample === "on" ? "Clear sample data" : "Load sample data"}
            </button>
          </div>
        }
      />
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
      {/* At least 420px tall on phones: on a short phone the header and tabs scroll away instead of squeezing Budget.
          On laptops Budget fills what's left and nothing around it scrolls, so a scroll inside Budget can't slide its top
          under the sticky header. */}
      <div className={useTableView ? "hidden" : "block min-h-[420px] w-full flex-1 md:min-h-0"}>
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
