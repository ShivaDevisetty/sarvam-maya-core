"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/icons/AppIcon";
import { pageShortcut, toggleFavorite, useShortcuts } from "./shortcutsStore";

// The page header's star (ADR 0029, U19): adds this page (with its tab or section) to Favorites, or takes it out. Pages
// only; the Vault isn't starred from inside (its page is in the tabs already). A full list says so instead of dropping
// the oldest.
export function FavoriteStar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const { favorites } = useShortcuts();
  const [note, setNote] = useState("");
  const page = pageShortcut(pathname, new URLSearchParams(search.toString()));
  if (!page || pathname.startsWith("/vault")) return null;
  const on = favorites.some((f) => f.route === page.route);
  const tap = async () => {
    const result = await toggleFavorite(page);
    setNote(result === "full" ? "Favorites is full (12). Remove one first." : result === "failed" ? "Couldn't save that. Try again." : "");
    if (result === "full" || result === "failed") setTimeout(() => setNote(""), 4000);
  };
  return (
    <span className="relative inline-grid">
      <button type="button" onClick={() => void tap()} aria-pressed={on} aria-label={on ? `Remove ${page.label} from Favorites` : `Add ${page.label} to Favorites`} title={on ? "In Favorites" : "Add to Favorites"}
        className={`sx-press grid h-11 w-11 place-items-center rounded-full transition-colors ${on ? "bg-container text-on-container" : "text-fg hover:bg-surface-muted"}`}>
        <AppIcon name="star" size={20} />
      </button>
      <span role="status" aria-live="polite" className={note ? "absolute left-0 top-full z-40 mt-1 w-56 md:left-auto md:right-0 rounded-2xl bg-fg px-3 py-2 text-xs text-[var(--bg)] shadow-md" : "sr-only"}>{note}</span>
    </span>
  );
}
