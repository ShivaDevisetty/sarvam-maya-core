"use client";

import { useEffect, useRef, useState } from "react";
import { CASHEW_SETTINGS_KEY, withAppLook, type AppLook } from "@/lib/cashewSettings";
import { FilterPills } from "@/components/ui/FilterPills";
import {
  Calendar,
  CalendarClock,
  ChevronDown,
  DollarSign,
  FileText,
  HandCoins,
  Home,
  Info,
  Landmark,
  ListChecks,
  MoreHorizontal,
  Palette,
  Pencil,
  PiggyBank,
  Receipt,
  Repeat,
  Settings,
  Sparkles,
  Wallet,
  X,
  Check,
} from "@/components/icons/lucide";
import {
  HelpCircle,
  MessageSquare,
  HardDriveDownload,
  Tags,
  Heading,
} from "lucide-react";
import { SECTIONS } from "@/lib/bankingSections";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";

// Cashew's pages by its own numbers (its navBarIconsData navigationIndexedStackIndex),
// restored in full horizontal orientation matching Cashew's "More" screen and bottom bar.
const TABS = [
  { value: "0", label: "Home", icon: <Home size={14} /> },
  { value: "1", label: "Transactions", icon: <FileText size={14} /> },
  { value: "2", label: "Budgets", icon: <Wallet size={14} /> },
  { value: "3", label: "More", icon: <MoreHorizontal size={14} /> },
  { value: "pro", label: "Cashew Pro", icon: <Sparkles size={14} /> },
  { value: "settings", label: "Settings", icon: <Settings size={14} /> },
  { value: "7", label: "All Spending", icon: <Receipt size={14} /> },
  { value: "5", label: "Subscriptions", icon: <Repeat size={14} /> },
  { value: "16", label: "Scheduled", icon: <CalendarClock size={14} /> },
  { value: "14", label: "Goals", icon: <PiggyBank size={14} /> },
  { value: "17", label: "Loans", icon: <HandCoins size={14} /> },
  { value: "9", label: "Accounts", icon: <Landmark size={14} /> },
  { value: "11", label: "Categories", icon: <Tags size={14} /> },
  { value: "12", label: "Titles", icon: <Heading size={14} /> },
  { value: "6", label: "Activity Log", icon: <ListChecks size={14} /> },
  { value: "calendar", label: "Calendar", icon: <Calendar size={14} /> },
  { value: "8", label: "Backup", icon: <HardDriveDownload size={14} /> },
  { value: "13", label: "About Cashew", icon: <Info size={14} /> },
  { value: "guide", label: "Guide / FAQ", icon: <HelpCircle size={14} /> },
  { value: "feedback", label: "Feedback", icon: <MessageSquare size={14} /> },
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

// Cashew Pro activated settings & capabilities (displayed in a horizontal line)
const PRO_ACTIVATED_SETTINGS = [
  {
    title: "Unlimited Budgets",
    icon: <Wallet size={18} />,
    description: "Create more than 1 budget, goal, or loan without any free-tier restriction.",
    setting: "Budgets, Goals & Loans",
  },
  {
    title: "Past Budget Periods",
    icon: <CalendarClock size={18} />,
    description: "View spending breakdowns, rollover balances, and history of all past periods.",
    setting: "Historical Cycles",
  },
  {
    title: "Unlimited Color Picker",
    icon: <Palette size={18} />,
    description: "Pick any color you want with full hex color wheel and custom palette engine.",
    setting: "Color Engine",
  },
  {
    title: "Offline Local Storage",
    icon: <HardDriveDownload size={18} />,
    description: "Private browser-isolated SQLite database with zero telemetry or paywalls.",
    setting: "Private Database",
  },
  {
    title: "Full CSV Engine",
    icon: <DollarSign size={18} />,
    description: "One-click export and import of all transactions, categories, and accounts.",
    setting: "Data Portability",
  },
];

type ModalKind = "pro" | "guide" | "feedback" | "calendar" | null;

export function CashewFrame({ look, openSettings }: { look: AppLook; openSettings: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [page, setPage] = useState("0");
  const [editOpen, setEditOpen] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [toast, setToast] = useState("");
  const [useTableView, setUseTableView] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CASHEW_SETTINGS_KEY, withAppLook(localStorage.getItem(CASHEW_SETTINGS_KEY), look));
    } catch {
      /* storage blocked: Cashew opens with its own settings */
    }
    setSrc(openSettings ? "/cashew/index.html?embedded=1&page=settings" : "/cashew/index.html?embedded=1");
  }, [look.palette, look.theme, look.accent, look.language, look.timeFormat, JSON.stringify(look.display), openSettings]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || typeof event.data !== "string") return;
      try {
        const shown = JSON.parse(event.data)?.cashewPage;
        if (Number.isInteger(shown)) setPage(String(shown));
      } catch {
        /* not ours */
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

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
    if (value === "pro" || value === "guide" || value === "feedback" || value === "calendar") {
      setModal(value);
      return;
    }
    if (value === "settings") {
      setPage("settings");
      setUseTableView(false);
      setSrc("/cashew/index.html?embedded=1&page=settings");
      return;
    }

    setPage(value);
    setUseTableView(false);
    // Post page change directly to Cashew iframe
    frame.current?.contentWindow?.postMessage(JSON.stringify({ cashewPage: Number(value) }), window.location.origin);
  }

  if (!src) return null;
  const editing = EDIT.some(([value]) => value === page);
  const hasTableViewOption = page === "5" || page === "16" || page === "17";

  return (
    <div className="flex h-[calc(100dvh-80px-env(safe-area-inset-bottom))] flex-col md:h-screen">
      {/* Top Horizontal Toolbar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/80 px-4 py-2.5 backdrop-blur-md sm:px-8">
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

      {/* Cashew Pro Modal - Horizontal Line Layout */}
      {modal === "pro" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-4xl rounded-3xl bg-surface p-6 sm:p-8 shadow-2xl border border-line flex flex-col gap-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-accent text-on-accent shadow-sm">
                  <Sparkles size={20} />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-fg flex items-center gap-2">
                    Cashew <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-xs font-bold text-accent">Pro</span>
                  </h3>
                  <p className="text-xs text-muted">Budget like a pro — All premium capabilities enabled in your workspace</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-income/15 px-3 py-1 text-xs font-semibold text-income">
                  <Check size={14} /> All Activated
                </span>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="hit rounded-full p-1.5 text-muted hover:text-fg hover:bg-surface-muted transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Activated Features in Horizontal Line */}
            <div>
              <p className="text-[11px] font-bold text-muted mb-3 uppercase tracking-wider">
                Activated Pro Settings (Horizontal View)
              </p>
              <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-2 sm:grid sm:grid-cols-5">
                {PRO_ACTIVATED_SETTINGS.map((feat) => (
                  <div
                    key={feat.title}
                    className="flex flex-col justify-between rounded-2xl bg-surface-muted/60 p-4 border border-line min-w-[210px] sm:min-w-0 transition-transform hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-container text-on-container">
                          {feat.icon}
                        </span>
                        <span className="rounded-full bg-income/20 px-2 py-0.5 text-[10px] font-bold text-income">
                          Active
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-fg mb-1">{feat.title}</h4>
                      <p className="text-[11px] leading-relaxed text-muted">{feat.description}</p>
                    </div>
                    <div className="mt-4 pt-2 border-t border-line/60">
                      <span className="text-[10px] font-medium text-muted uppercase tracking-wider">
                        {feat.setting}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModal(null);
                  open("settings");
                }}
                className="hit inline-flex items-center gap-2 rounded-full bg-surface-muted px-4 py-2 text-xs font-semibold text-fg hover:bg-container hover:text-on-container transition-colors"
              >
                <Settings size={14} />
                Configure in Settings
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="hit rounded-full bg-accent px-6 py-2.5 text-xs font-bold text-on-accent hover:opacity-90 transition-opacity"
              >
                Continue to Budget
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guide & FAQ Modal */}
      {modal === "guide" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-surface p-6 shadow-2xl border border-line flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle size={18} className="text-accent" />
                <h3 className="text-base font-bold text-fg">Guide & FAQ</h3>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="hit rounded-full p-1 text-muted hover:text-fg hover:bg-surface-muted"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-muted">
              <div>
                <h4 className="font-bold text-fg mb-1">How does Cashew budgeting work?</h4>
                <p>Cashew operates on the envelope budget principle. You can set weekly, monthly, or custom cycle budgets for categories, or create an All-Spending ceiling.</p>
              </div>
              <div>
                <h4 className="font-bold text-fg mb-1">What is Budget Rollover?</h4>
                <p>When rollover is enabled on a budget, any unspent funds automatically roll over to increase the next cycle&apos;s available spending limit.</p>
              </div>
              <div>
                <h4 className="font-bold text-fg mb-1">Where is my data stored?</h4>
                <p>Cashew keeps its database safely stored locally inside your browser via SQLite WebAssembly (IndexedDB). Your financial data never leaves your device.</p>
              </div>
              <div>
                <h4 className="font-bold text-fg mb-1">How to backup or transfer data?</h4>
                <p>Click on <strong>Backup</strong> or go to <strong>Settings › Export to CSV</strong> to create a file export you can restore anytime.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setModal(null)}
              className="hit mt-2 w-full rounded-full bg-container py-2.5 text-xs font-semibold text-on-container hover:opacity-90"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {modal === "feedback" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl border border-line flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare size={18} className="text-accent" />
                <h3 className="text-base font-bold text-fg">Cashew Feedback</h3>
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
              Have suggestions or feedback for the budget module? Send us your thoughts:
            </p>

            <textarea
              rows={4}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Tell us what you'd like to improve..."
              className="w-full rounded-2xl bg-surface-muted p-3 text-xs text-fg placeholder:text-muted border border-line focus:outline-none focus:ring-1 focus:ring-accent"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="hit rounded-full px-4 py-2 text-xs font-medium text-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setModal(null);
                  setFeedbackText("");
                  setToast("Thank you for your feedback!");
                }}
                className="hit rounded-full bg-accent px-5 py-2 text-xs font-bold text-on-accent hover:opacity-90"
              >
                Submit Feedback
              </button>
            </div>
          </div>
        </div>
      )}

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

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-5 py-2.5 text-xs font-semibold shadow-lg text-fg border border-line"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
