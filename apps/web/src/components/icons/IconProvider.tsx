"use client";

import { createContext, useContext, useState } from "react";
import { toIconTheme, type IconThemeId } from "./iconThemes";

type IconContextValue = { theme: IconThemeId; setTheme: (theme: IconThemeId) => void };

// Outside a provider (e.g. the login page) icons use the default style.
const IconContext = createContext<IconContextValue>({ theme: "default", setTheme: () => undefined });

// The saved style comes from the user's row (read on the server in the dashboard layout), so the first
// render already uses it: no flash, and it follows the user across devices. setTheme switches live.
export function IconProvider({ initialTheme, children }: { initialTheme: string; children: React.ReactNode }) {
  const [theme, setTheme] = useState<IconThemeId>(() => toIconTheme(initialTheme));
  return <IconContext.Provider value={{ theme, setTheme }}>{children}</IconContext.Provider>;
}

export const useIconTheme = () => useContext(IconContext);
