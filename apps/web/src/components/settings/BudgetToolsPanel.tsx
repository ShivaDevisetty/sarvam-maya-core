"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FilterPills } from "@/components/ui/FilterPills";
import { MacCard } from "@/components/settings/MacControls";
import { useDisplay } from "@/components/DisplayProvider";
import { type AppLook } from "@/lib/cashewSettings";
import { applyCashewLook, CASHEW_FRAME, openCashewPage, shownCashewPage } from "@/lib/cashewFrame";

// Settings › Budget tools: Budget's own utility screens (Cashew, ADR 0007) in a frame, moved here from Budget's tabs on
// 2026-11-14. Cashew's page numbers come from its navigationFramework.dart at commit 9cfbe50: 3 More, 6 Notifications,
// 8 Backup, 10 Edit Budgets, 11 Categories, 12 Edit Titles, 13 About; its Settings opens with ?page=settings. The Transaction Activity Log has no page number of its own:
// it's under More › Tools & Extras, so "Activity Log" opens More with a pointer to it. The open screen is kept in the URL
// (?section=budget-tools&page=<screen>), so a reload or a shared link opens the same one.
type Screen = "more" | "settings" | "activity" | "notifications" | "backup" | "about" | "categories" | "edit-titles" | "edit-budgets";
const SCREENS: { value: Screen; label: string; page: number | "settings"; hint?: string }[] = [
  { value: "more", label: "More", page: 3 },
  { value: "settings", label: "Settings", page: "settings" },
  { value: "activity", label: "Activity Log", page: 3, hint: "Open Transaction Activity Log under Tools & Extras." },
  { value: "notifications", label: "Notifications", page: 6, hint: "Budget's reminders can't be sent from a web page; app-wide alerts are in Settings › Notifications." },
  { value: "backup", label: "Backup", page: 8 },
  { value: "about", label: "About", page: 13 },
  { value: "categories", label: "Categories", page: 11 },
  { value: "edit-titles", label: "Edit Titles", page: 12 },
  { value: "edit-budgets", label: "Edit Budgets", page: 10 },
];

export function BudgetToolsPanel({ look, initial }: { look: Omit<AppLook, "display">; initial?: string | null }) {
  const display = useDisplay();
  const router = useRouter();
  const start = SCREENS.find((s) => s.value === initial) ?? SCREENS[0];
  const [screen, setScreen] = useState<Screen>(start.value);
  const [src, setSrc] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false); // Cashew has said which page it shows, so it's listening
  const wanted = useRef<number | null>(typeof start.page === "number" ? start.page : null); // to ask for once it's ready

  // Budget's look follows this account's, as on the Budget page; then the frame loads (once: the look is read on load).
  useEffect(() => {
    applyCashewLook({ ...look, display });
    setSrc(start.page === "settings" ? `${CASHEW_FRAME}&page=settings` : CASHEW_FRAME);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cashew says which page it shows as soon as it's up: that's when a page asked for before then is sent, once. After
  // that the frame is the user's; nothing is re-sent when they move around inside it.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const shown = shownCashewPage(event, frame.current);
      if (shown === null || ready.current) return;
      ready.current = true;
      if (wanted.current !== null && shown !== wanted.current) openCashewPage(frame.current, wanted.current);
      wanted.current = null;
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function open(value: Screen) {
    const next = SCREENS.find((s) => s.value === value)!;
    setScreen(value);
    router.replace(`/settings?section=budget-tools&page=${value}`, { scroll: false });
    if (next.page === "settings") {
      ready.current = false;
      wanted.current = null;
      setSrc(`${CASHEW_FRAME}&page=settings&at=${Date.now()}`); // Cashew's Settings opens only when it loads
      return;
    }
    if (ready.current) openCashewPage(frame.current, next.page);
    else wanted.current = next.page;
  }

  const hint = SCREENS.find((s) => s.value === screen)?.hint;
  return (
    <MacCard title="Budget tools" description="Budget's own screens, opened here. Changes save inside Budget, exactly as before.">
      <div className="flex flex-col gap-3">
        <FilterPills<Screen> value={screen} onChange={open} options={SCREENS.map(({ value, label }) => ({ value, label }))} wrap />
        {hint && <p className="text-sm text-muted">{hint}</p>}
        {/* Test data for Budget (public/budget-sample.csv, Cashew's CSV template): it stays in this browser, never on the server. */}
        <p className="text-sm text-muted">
          Test data: <a href="/budget-sample.csv" download className="font-semibold text-accent underline">download the sample file</a>, then open More › Import CSV File and pick it. Its 90 transactions say &ldquo;Sample data&rdquo; in their note.
        </p>
        <div className="h-[70dvh] min-h-[480px] overflow-hidden rounded-card border border-line">
          {src && <iframe ref={frame} key={src} src={src} title="Budget tools" className="block h-full w-full border-0" />}
        </div>
      </div>
    </MacCard>
  );
}
