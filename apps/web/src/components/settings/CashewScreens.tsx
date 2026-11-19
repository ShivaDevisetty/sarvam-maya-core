"use client";

import { useEffect, useRef, useState } from "react";
import { MacCard } from "@/components/settings/MacControls";
import { useDisplay } from "@/components/DisplayProvider";
import { type AppLook } from "@/lib/cashewSettings";
import { applyCashewLook, CASHEW_FRAME, openCashewPage, openCashewScreen, shownCashewPage } from "@/lib/cashewFrame";
import { cashewTarget, type CashewSection, type CashewTarget } from "@/lib/cashewSections";

// Settings › About, More, Settings, Activity Log and Backup, below Credits: Cashew's own screens (ADR 0007) in a frame,
// unchanged inside (lib/cashewSections.ts). One frame serves all five: Settings keeps this component mounted while you
// move between them, so Cashew loads once, and each section asks it for its screen once Cashew says it's up. A reload
// inside Cashew (a restored backup, a new language) asks again; so does clicking the open section (`visit`). These
// screens use Cashew's own database in this browser, not Cashflow's.
export function CashewScreens({ look, section, visit }: { look: Omit<AppLook, "display">; section: CashewSection; visit: number }) {
  const display = useDisplay();
  const [loaded, setLoaded] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false); // Cashew has said which page it shows, so it's listening
  const wanted = useRef<CashewTarget | null>(cashewTarget(section)); // sent once it's ready
  const current = useRef(section);
  current.current = section;

  const show = (target: CashewTarget) => {
    if (typeof target === "number") openCashewPage(frame.current, target);
    else openCashewScreen(frame.current, target);
  };

  // Cashew's look follows this account's; then the frame loads (once: the look is read on load).
  useEffect(() => {
    applyCashewLook({ ...look, display });
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cashew says which page it shows as soon as it's up: that's when the section's screen is sent, once.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const shown = shownCashewPage(event, frame.current);
      if (shown === null || ready.current) return;
      ready.current = true;
      if (wanted.current !== null && wanted.current !== shown) show(wanted.current);
      wanted.current = null;
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Another section, or the open one clicked again: ask the loaded Cashew for that screen; nothing reloads.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (ready.current) show(cashewTarget(section));
    else wanted.current = cashewTarget(section);
  }, [section, visit]);

  // Every load of the frame, including Cashew restarting itself, waits for Cashew again and then shows this section.
  const onLoad = () => {
    ready.current = false;
    wanted.current = cashewTarget(current.current);
  };

  return (
    <MacCard>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">Budget&apos;s own screen, opened here. Changes save inside Budget, exactly as before.</p>
        <div className="h-[70dvh] min-h-[480px] overflow-hidden rounded-card border border-line">
          {loaded && <iframe ref={frame} src={CASHEW_FRAME} onLoad={onLoad} title="Budget" className="block h-full w-full border-0" />}
        </div>
      </div>
    </MacCard>
  );
}
