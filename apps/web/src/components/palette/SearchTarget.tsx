"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Opens what a search result points at (?open=<id>, lib/searchCore.ts searchHref): waits up to six seconds for the page
// to show the row marked data-search-id="<id>", scrolls to it, rings it for a moment (.search-hit fades by itself) and,
// when the row (or a control in it) is marked data-search-open, clicks that to open the item. Then drops ?open= from the
// address, found or not, so a reload doesn't try again. A row the page doesn't show leaves the page as it is.
export function SearchTarget() {
  const pathname = usePathname();
  const params = useSearchParams();
  const id = params.get("open");

  useEffect(() => {
    if (!id) return;
    let tries = 0;
    let timer = 0;
    const done = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("open");
      window.history.replaceState(window.history.state, "", url);
    };
    const find = () => {
      const row = Array.from(document.querySelectorAll<HTMLElement>("[data-search-id]")).find((el) => el.dataset.searchId === id);
      if (!row) {
        if (++tries < 40) timer = window.setTimeout(find, 150);
        else done();
        return;
      }
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      row.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
      row.classList.remove("search-hit");
      void row.offsetWidth; // restart the fade when the same row is found again
      row.classList.add("search-hit");
      (row.matches("[data-search-open]") ? row : row.querySelector<HTMLElement>("[data-search-open]"))?.click();
      done();
    };
    find();
    return () => window.clearTimeout(timer);
  }, [id, pathname]);

  return null;
}
