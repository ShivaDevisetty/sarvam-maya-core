"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_DISPLAY, setCurrentDisplay, type Display } from "@/lib/displayState";

// The account's display settings for every page (lib/display.ts, plus its currency and date and time formats). The
// dashboard layout renders this with the values it read on the server, so components using useDisplay() render the
// same on the server and in the browser; plain formatting functions read lib/displayState.ts. Contrast, motion and
// header size go on the wrapper as data attributes for globals.css.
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
  const [hidden, setHidden] = useState(false);
  const [toggles, setToggles] = useState(0);
  useEffect(() => {
    try { setHidden(localStorage.getItem(HIDE_KEY) === "1"); } catch { /* private mode */ }
    const onChange = (e: Event) => { setHidden((e as CustomEvent<boolean>).detail); setToggles((n) => n + 1); };
    window.addEventListener(HIDE_EVENT, onChange);
    return () => window.removeEventListener(HIDE_EVENT, onChange);
  }, []);
  const display = { ...value, hideAmounts: hidden };
  setCurrentDisplay(display);
  return (
    <DisplayContext.Provider value={display}>
      {/* Amounts are formatted by plain functions all over the app, so pressing the eye renders the pages afresh. On
          load, the saved choice is read before any data arrives, so nothing renders twice. */}
      <div key={toggles} className="contents" data-contrast={value.contrast ? "more" : undefined} data-motion={value.animations} data-header={value.compactHeader ? "compact" : undefined}>
        {children}
      </div>
    </DisplayContext.Provider>
  );
}
