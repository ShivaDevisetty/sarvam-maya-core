"use client";

import { createContext, useContext } from "react";
import { DEFAULT_DISPLAY, setCurrentDisplay, type Display } from "@/lib/displayState";

// The account's display settings for every page (lib/display.ts, plus its currency and date and time formats). The
// dashboard layout renders this with the values it read on the server, so components using useDisplay() render the
// same on the server and in the browser; plain formatting functions read lib/displayState.ts. Contrast, motion and
// header size go on the wrapper as data attributes for globals.css.
const DisplayContext = createContext<Display>(DEFAULT_DISPLAY);
export const useDisplay = () => useContext(DisplayContext);

export function DisplayProvider({ value, children }: { value: Display; children: React.ReactNode }) {
  setCurrentDisplay(value);
  return (
    <DisplayContext.Provider value={value}>
      <div className="contents" data-contrast={value.contrast ? "more" : undefined} data-motion={value.animations} data-header={value.compactHeader ? "compact" : undefined}>
        {children}
      </div>
    </DisplayContext.Provider>
  );
}
