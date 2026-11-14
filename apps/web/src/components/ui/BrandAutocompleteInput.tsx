"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { searchBrands } from "@/lib/brandLogos";
import { mergeSuggestions, type BrandSuggestion } from "@/lib/brandSearch";

// A text field that suggests brands while typing ("sw" → Swiggy, swiggy.com), as an accessible combobox (ADR 0016):
// arrows move, Enter picks, Escape or a click outside closes. The app's own brand list answers on every keystroke;
// 200 ms after typing stops, /api/logos/search adds outside suggestions below them, one per domain, and answers to
// older text are dropped. Picking fills in the brand's name and hands back its domain so the logo shows at once; typing
// anything else keeps exactly what was typed. Give the field its own <label htmlFor={id}> outside it, so the
// suggestions never become part of the field's name.
export function BrandAutocompleteInput({ id, value, onChange, onPick, placeholder, className }: {
  id: string;
  value: string;
  onChange: (text: string) => void;
  onPick: (brand: BrandSuggestion) => void;
  placeholder?: string;
  className?: string;
}) {
  const [remote, setRemote] = useState<{ q: string; results: BrandSuggestion[] }>({ q: "", results: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const justPicked = useRef(false); // the picked name isn't searched again
  const typed = useRef(false); // typed since the last pick, so focusing a filled field doesn't reopen the list
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = `${id}-suggestions`;

  const q = value.trim();
  const local = useMemo(() => searchBrands(q, 6), [q]);
  const items = useMemo(() => {
    // The site's answer to shorter text stays until the new one arrives, so appended rows don't blink: only rows whose
    // name has a word, or whose domain, starting with the new text.
    const lower = q.toLowerCase();
    const stillFits = (r: BrandSuggestion) => r.domain.startsWith(lower) || r.name.toLowerCase().split(/[\s&+.\-']+/).some((w) => w.startsWith(lower));
    const carried = remote.q === q ? remote.results
      : remote.q && lower.startsWith(remote.q.toLowerCase()) ? remote.results.filter(stillFits) : [];
    return mergeSuggestions([local, carried], 6); // the site answers six at most, its own list's first
  }, [q, local, remote]);
  const shown = open && items.length > 0;

  useEffect(() => {
    if (justPicked.current) { justPicked.current = false; return; }
    if (Array.from(q).length < 2 || local.length >= 6) return; // six from the list: the site would add nothing
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      // Whole characters, so an emoji is never cut in half (encodeURIComponent would throw).
      fetch(`/api/logos/search?q=${encodeURIComponent(Array.from(q).slice(0, 50).join(""))}&limit=6`, { signal: request.signal })
        .then((res) => (res.ok ? res.json() : { results: [] }))
        .then((data: { results?: BrandSuggestion[] }) => {
          setRemote({ q, results: Array.isArray(data.results) ? data.results : [] });
          setActive((at) => (at >= local.length ? -1 : at)); // a highlighted site row may now be a different brand
        })
        .catch(() => undefined); // aborted by newer typing, or offline: the list's matches stay
    }, 200);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [q, local]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (brand: BrandSuggestion) => {
    justPicked.current = true;
    typed.current = false;
    setOpen(false);
    setActive(-1);
    onPick(brand);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!items.length) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + items.length) % items.length);
    } else if (event.key === "Enter" && shown && active >= 0 && items[active]) {
      event.preventDefault(); // pick, don't submit the form
      pick(items[active]);
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={box} className="relative">
      <input
        ref={input}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        // Typing shows the list's matches at once and drops the highlight, so Enter can't pick a stale row.
        onChange={(event) => { justPicked.current = false; typed.current = true; setOpen(true); setActive(-1); onChange(event.target.value); }}
        onKeyDown={onKeyDown}
        onFocus={() => { if (typed.current && items.length) setOpen(true); }}
        // Tabbing away closes the list (options pick on mouse-down without taking focus, so a click still lands).
        onBlur={() => setOpen(false)}
        className={className}
      />
      {shown && (
        <ul id={listId} role="listbox" aria-label="Brand suggestions" className="liquid-glass absolute inset-x-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-2xl p-1.5">
          {items.map((brand, i) => (
            <li
              key={brand.domain}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              title={`${brand.name} · ${brand.domain}`}
              onMouseDown={(event) => { event.preventDefault(); pick(brand); }}
              onMouseEnter={() => setActive(i)}
              className={clsx("flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2", i === active && "bg-surface-muted")}
            >
              <MerchantAvatar name={brand.name} domain={brand.domain} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-fg">{brand.name}</span>
                <span className="block truncate text-xs text-muted">{brand.domain}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
