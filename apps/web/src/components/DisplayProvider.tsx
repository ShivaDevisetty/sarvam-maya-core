"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { currentDisplay, DEFAULT_DISPLAY, setCurrentDisplay, type Display } from "@/lib/displayState";
import { usePerfMode } from "@/lib/perfMode";

// The account's display settings for every page (lib/display.ts, plus its currency and date and time formats). The
// dashboard layout renders this with the values it read on the server, so components using useDisplay() render the
// same on the server and in the browser; plain formatting functions read lib/displayState.ts. Contrast, motion, header
// size and icon colour go on the wrapper as data attributes for globals.css.
const DisplayContext = createContext<Display>(DEFAULT_DISPLAY);
export const useDisplay = () => useContext(DisplayContext);

// The eye button's choice, kept on this device only (a shared screen, not the account): every amount of money shows as
// ₹•••• until it's switched back.
const HIDE_KEY = "sarvix.hideAmounts";
const HIDE_EVENT = "sarvix:hide-amounts";
export function setAmountsHidden(hidden: boolean) {
  try { if (hidden) localStorage.setItem(HIDE_KEY, "1"); else localStorage.removeItem(HIDE_KEY); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(HIDE_EVENT, { detail: hidden }));
}

export function DisplayProvider({ value, children }: { value: Display; children: React.ReactNode }) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  usePerfMode(); // O38: decoration steps back on a device that can't keep up
  // U14: the wrapper's dir lays out the first paint; <html dir> covers what renders outside it (sheets, the celebration).
  useEffect(() => { document.documentElement.dir = value.direction; }, [value.direction]);
  // Icon colour reaches floating layers (sheets, menus) rendered outside the wrapper too.
  useEffect(() => { document.documentElement.dataset.iconColor = value.iconColor; }, [value.iconColor]);
  useEffect(() => {
    try { setHidden(localStorage.getItem(HIDE_KEY) === "1"); } catch { /* private mode */ }
    // Amounts are formatted by plain functions all over the app (lib/displayState.ts), so pressing the eye sets the flag
    // they read, then re-renders the page in place: every component keeps its state, half-typed forms included.
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<boolean>).detail;
      setCurrentDisplay({ ...currentDisplay(), hideAmounts: next });
      setHidden(next);
      router.refresh();
    };
    window.addEventListener(HIDE_EVENT, onChange);
    return () => window.removeEventListener(HIDE_EVENT, onChange);
  }, [router]);
  const display = { ...value, hideAmounts: hidden };
  setCurrentDisplay(display);
  return (
    <DisplayContext.Provider value={display}>
      <div className="contents" dir={value.direction} data-contrast={value.contrast ? "more" : undefined} data-motion={value.animations} data-header={value.compactHeader ? "compact" : undefined} data-icon-color={value.iconColor}>
        {children}
      </div>
    </DisplayContext.Provider>
  );
}
