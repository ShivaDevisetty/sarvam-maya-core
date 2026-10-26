"use client";

import { useEffect, useRef, useState } from "react";
import { CASHEW_SETTINGS_KEY, withAppLook, type AppLook } from "@/lib/cashewSettings";
import { FilterPills } from "@/components/ui/FilterPills";
import { CalendarClock, ChevronDown, FileText, HandCoins, Home, Pencil, PiggyBank, Receipt, Repeat, Wallet } from "@/components/icons/lucide";
import { SECTIONS } from "@/lib/bankingSections";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";

// Cashew's pages by its own numbers (its navBarIconsData navigationIndexedStackIndex), as tabs like Spending's.
const TABS = [
  { value: "0", label: "Home", icon: <Home size={14} /> },
  { value: "1", label: "Transactions", icon: <FileText size={14} /> },
  { value: "2", label: "Budgets", icon: <Wallet size={14} /> },
  { value: "14", label: "Goals", icon: <PiggyBank size={14} /> },
  { value: "5", label: "Subscriptions", icon: <Repeat size={14} /> },
  { value: "16", label: "Scheduled", icon: <CalendarClock size={14} /> },
  { value: "17", label: "Loans", icon: <HandCoins size={14} /> },
  { value: "7", label: "All Spending", icon: <Receipt size={14} /> },
];
// Cashew's "Edit Data" list.
const EDIT = [["9", "Accounts"], ["10", "Budgets"], ["11", "Categories"], ["12", "Titles"], ["15", "Goals"]] as const;

// Writes the app's look into Cashew's saved settings, then loads Cashew without its own sidebar or bottom bar
// (?embedded=1, apps/web/cashew.patch); these tabs open its pages instead, and Cashew says which page it shows.
// Messages are JSON {"cashewPage": n}, accepted only from this site's Cashew frame. On phones the frame stops above
// the app's navigation bar, which the layout leaves room for.
export function CashewFrame({ look, openSettings }: { look: AppLook; openSettings: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [page, setPage] = useState("0");
  const [editOpen, setEditOpen] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CASHEW_SETTINGS_KEY, withAppLook(localStorage.getItem(CASHEW_SETTINGS_KEY), look));
    } catch { /* storage blocked: Cashew opens with its own settings */ }
    setSrc(openSettings ? "/cashew/index.html?embedded=1&page=settings" : "/cashew/index.html?embedded=1");
  }, [look.palette, look.theme, look.accent, look.language, look.timeFormat, JSON.stringify(look.display), openSettings]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || typeof event.data !== "string") return;
      try {
        const shown = JSON.parse(event.data)?.cashewPage;
        if (Number.isInteger(shown)) setPage(String(shown));
      } catch { /* not ours */ }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // The Edit data menu closes on Escape, a click elsewhere, or a click into Cashew (the window loses focus).
  useEffect(() => {
    if (!editOpen) return;
    const close = () => setEditOpen(false);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", onKey); window.removeEventListener("blur", close); };
  }, [editOpen]);

  function open(value: string) {
    setPage(value);
    setEditOpen(false);
    frame.current?.contentWindow?.postMessage(JSON.stringify({ cashewPage: Number(value) }), window.location.origin);
  }

  if (!src) return null;
  const editing = EDIT.some(([value]) => value === page);
  const isNative = page === "5" || page === "16" || page === "17";
  return (
    <div className="flex h-[calc(100dvh-80px-env(safe-area-inset-bottom))] flex-col md:h-screen">
      <div className="relative z-20 flex items-center gap-2 px-5 pb-2 pt-4 sm:px-8">
        <div className="min-w-0 flex-1"><FilterPills<string> value={page} onChange={open} options={TABS} /></div>
        <div className="relative shrink-0" onMouseDown={(event) => event.stopPropagation()}>
          <button type="button" aria-haspopup="menu" aria-expanded={editOpen} onClick={() => setEditOpen((v) => !v)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${editing ? "bg-container text-on-container" : "bg-surface-muted text-fg hover:bg-container/60"}`}>
            <Pencil size={14} />Edit data<ChevronDown size={14} />
          </button>
          {editOpen && (
            <div role="menu" aria-label="Edit data" className="liquid-glass absolute right-0 top-full mt-2 flex w-48 flex-col rounded-2xl p-1.5">
              {EDIT.map(([value, label]) => (
                <button key={value} type="button" role="menuitem" onClick={() => open(value)}
                  className={`rounded-xl px-3 py-2 text-left text-sm ${value === page ? "bg-container text-on-container" : "hover:bg-surface-muted"}`}>{label}</button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={isNative ? "hidden" : "block min-h-0 w-full flex-1"}>
        <iframe ref={frame} key={src} src={src} title="Budget (Cashew)" className="block h-full w-full border-0" />
      </div>
      {isNative && (
        <div className="flex-1 overflow-y-auto px-5 pb-12 pt-4 sm:px-8">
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
