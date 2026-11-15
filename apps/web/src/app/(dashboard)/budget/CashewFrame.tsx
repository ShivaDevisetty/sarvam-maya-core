"use client";

import { useEffect, useRef, useState } from "react";
import { type AppLook } from "@/lib/cashewSettings";
import { applyCashewLook, CASHEW_FRAME, openCashewPage, shownCashewPage } from "@/lib/cashewFrame";
import { FilterPills } from "@/components/ui/FilterPills";
import {
  Calendar,
  CalendarClock,
  ChevronDown,
  FileText,
  HandCoins,
  Home,
  Landmark,
  Pencil,
  PiggyBank,
  Receipt,
  Repeat,
  Wallet,
  X,
} from "@/components/icons/lucide";
import {
  Tags,
  Heading,
} from "lucide-react";
import { SECTIONS } from "@/lib/bankingSections";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";

// Cashew's pages by its own numbers (its navBarIconsData navigationIndexedStackIndex),
// restored in full horizontal orientation matching Cashew's "More" screen and bottom bar.
// Budget's core views (2026-11-14). More, Settings, Notifications (Cashew's page 6, which this tab list used to call
// "Activity Log"), Backup and About moved to Settings › Budget tools; Guide & FAQ and Feedback to Settings too;
// Dummy Data and Cashew Pro were removed.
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
  { value: "11", label: "Categories", icon: <Tags size={14} /> },
  { value: "12", label: "Edit Titles", icon: <Heading size={14} /> },
  { value: "calendar", label: "Calendar", icon: <Calendar size={14} /> },
];

// Cashew's "Edit Data" list for accounts, budgets, categories, titles, goals, loans.
const EDIT = [
  ["9", "Accounts"],
  ["10", "Budgets"],
  ["11", "Categories"],
  ["12", "Titles"],
  ["14", "Goals"],
  ["17", "Loans"],
] as const;

type ModalKind = "calendar" | null;

export function CashewFrame({ look }: { look: AppLook }) {
  const [src, setSrc] = useState<string | null>(null);
  const [page, setPage] = useState("0");
  const [editOpen, setEditOpen] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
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

  // The Edit data menu closes on Escape, click outside, or focus loss.
  useEffect(() => {
    if (!editOpen) return;
    const close = () => setEditOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", close);
    };
  }, [editOpen]);

  function open(value: string) {
    setEditOpen(false);
    if (value === "calendar") {
      setModal(value);
      return;
    }

    setPage(value);
    setUseTableView(false);
    // Post page change directly to Cashew iframe
    openCashewPage(frame.current, Number(value));
  }

  if (!src) return null;
  const editing = EDIT.some(([value]) => value === page);
  const hasTableViewOption = page === "5" || page === "16" || page === "17";

  return (
    <div className="flex h-[calc(100dvh-80px-env(safe-area-inset-bottom))] flex-col md:h-[calc(100dvh-120px)]">
      {/* Top Horizontal Toolbar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/80 px-4 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)].5 backdrop-blur-md sm:px-8">
        <div className="min-w-0 flex-1 overflow-x-auto no-scrollbar py-0.5">
          <FilterPills<string> value={page} onChange={open} options={TABS} />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Dual-view toggle for Subscriptions, Scheduled, and Loans */}
          {hasTableViewOption && (
            <div className="flex items-center rounded-full bg-surface-muted p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setUseTableView(false)}
                className={`rounded-full px-3 py-1 transition-all ${
                  !useTableView ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
                }`}
              >
                Cashew App
              </button>
              <button
                type="button"
                onClick={() => setUseTableView(true)}
                className={`rounded-full px-3 py-1 transition-all ${
                  useTableView ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
                }`}
              >
                Database Table
              </button>
            </div>
          )}

          {/* Quick Edit Data Dropdown */}
          <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={editOpen}
              onClick={() => setEditOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                editing ? "bg-container text-on-container" : "bg-surface-muted text-fg hover:bg-container/60"
              }`}
            >
              <Pencil size={13} />
              <span>Edit Data</span>
              <ChevronDown size={13} />
            </button>
            {editOpen && (
              <div
                role="menu"
                aria-label="Edit data"
                className="liquid-glass absolute right-0 top-full mt-2 flex w-48 flex-col rounded-2xl p-1.5 shadow-xl z-50 border border-line"
              >
                <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                  Reorder & Edit
                </div>
                {EDIT.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="menuitem"
                    onClick={() => open(value)}
                    className={`rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                      value === page ? "bg-container text-on-container font-semibold" : "hover:bg-surface-muted text-fg"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main View Area */}
      <div className={useTableView ? "hidden" : "block min-h-0 w-full flex-1"}>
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

      {/* Budget is a separate program under the GPL (ADR 0007): its notice and the way to its source, always visible. */}
      <p className="shrink-0 border-t border-line bg-surface px-4 py-1.5 text-[11px] leading-snug text-muted sm:px-8">
        Budget is <a className="text-accent underline" href="https://github.com/jameskokoska/Cashew" target="_blank" rel="noopener noreferrer">Cashew</a> by
        James Kokoska, free software under the{" "}
        <a className="text-accent underline" href="/cashew/LICENSE" target="_blank" rel="noopener noreferrer">GNU GPL v3</a>, with no warranty, run
        here unchanged apart from <a className="text-accent underline" href="/cashew-source/cashew.patch" target="_blank" rel="noopener noreferrer">our patch</a>.
        Source: <a className="text-accent underline" href="https://github.com/jameskokoska/Cashew/tree/9cfbe50c16d95429891d44faf5f2c77a3abdb93b" target="_blank" rel="noopener noreferrer">commit 9cfbe50</a>{" "}
        and <a className="text-accent underline" href="/cashew/SOURCE.md" target="_blank" rel="noopener noreferrer">how it&apos;s built</a>.
      </p>

      {/* Calendar Modal */}
      {modal === "calendar" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-surface p-6 shadow-2xl border border-line flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-accent" />
                <h3 className="text-base font-bold text-fg">Calendar View</h3>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="hit rounded-full p-1 text-muted hover:text-fg hover:bg-surface-muted"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-muted">
              View your day-to-day transaction history, daily expenditures, and scheduled renewals.
            </p>

            <div className="rounded-2xl bg-surface-muted/50 p-4 text-center">
              <p className="text-sm font-bold text-fg">
                {new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" })}
              </p>
              <p className="mt-1 text-xs text-muted">
                Navigate to <strong>Transactions</strong> or <strong>Scheduled</strong> to filter by specific date ranges.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setModal(null);
                  open("1"); // Open transactions
                }}
                className="hit flex-1 rounded-full bg-accent py-2 text-xs font-bold text-on-accent hover:opacity-90"
              >
                Open Transactions
              </button>
              <button
                type="button"
                onClick={() => {
                  setModal(null);
                  open("16"); // Open scheduled
                }}
                className="hit flex-1 rounded-full bg-container py-2 text-xs font-semibold text-on-container hover:opacity-90"
              >
                Open Scheduled
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
