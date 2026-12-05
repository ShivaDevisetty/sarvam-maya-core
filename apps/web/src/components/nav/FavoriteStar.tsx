"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/icons/AppIcon";
import { pageShortcut, toggleFavorite, useShortcuts } from "./shortcutsStore";

// The page header's star (ADR 0029, U19): adds this page (with its tab or section) to Favorites, or takes it out. Pages
// only; the Vault isn't starred from inside (its page is in the tabs already).
export function FavoriteStar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const { favorites } = useShortcuts();
  const page = pageShortcut(pathname, new URLSearchParams(search.toString()));
  if (!page || pathname.startsWith("/vault")) return null;
  const on = favorites.some((f) => f.route === page.route);
  return (
    <button type="button" onClick={() => void toggleFavorite(page)} aria-pressed={on} aria-label={on ? `Remove ${page.label} from Favorites` : `Add ${page.label} to Favorites`} title={on ? "In Favorites" : "Add to Favorites"}
      className={`sx-press grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-surface-muted ${on ? "text-warning" : "text-fg"}`}>
      <AppIcon name="star" size={20} />
    </button>
  );
}
