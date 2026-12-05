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
  const [pop, setPop] = useState(0); // bumped when a star is confirmed on: replays the reaction (P06 icons that react)
  const page = pageShortcut(pathname, new URLSearchParams(search.toString()));
  if (!page || pathname.startsWith("/vault")) return null;
  const on = favorites.some((f) => f.route === page.route);
  const tap = async () => {
    const result = await toggleFavorite(page);
    if (result === "on") setPop((n) => n + 1);
    setNote(result === "full" ? "Favorites is full (12). Remove one first." : result === "failed" ? "Couldn't save that. Try again." : "");
    if (result === "full" || result === "failed") setTimeout(() => setNote(""), 4000);
  };
  return (
    <span className="relative inline-grid">
      <button type="button" onClick={() => void tap()} aria-pressed={on} aria-label={on ? `Remove ${page.label} from Favorites` : `Add ${page.label} to Favorites`} title={on ? "In Favorites" : "Add to Favorites"}
        className={`sx-press relative grid h-11 w-11 place-items-center rounded-full transition-colors ${on ? "bg-container text-on-container" : "text-fg hover:bg-surface-muted"}`}>
        <span key={pop} className={pop ? "sx-pop grid" : "grid"}><AppIcon name="star" size={20} /></span>
        {pop > 0 && <span key={`r${pop}`} aria-hidden className="sx-ring absolute inset-0 rounded-full border-2 border-accent" />}
      </button>
      <span role="status" aria-live="polite" className={note ? "absolute start-0 top-full z-40 mt-1 w-56 md:start-auto md:end-0 rounded-2xl bg-fg px-3 py-2 text-xs text-[var(--bg)] shadow-md" : "sr-only"}>{note}</span>
    </span>
  );
}
