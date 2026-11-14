"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import type { BrandSuggestion } from "@/lib/brandSearch";

// A text field that suggests brands while typing ("swi" → Swiggy, swiggy.com) from /api/logos/search (ADR 0016), as an
// accessible combobox: arrows move, Enter picks, Escape or a click outside closes. Picking fills in the brand's name and
// hands back its domain so the logo shows at once; typing anything else keeps exactly what was typed. Searches 250 ms
// after typing stops and drops answers to older text. Give the field its own <label htmlFor={id}> outside it, so the
// suggestions never become part of the field's name.
export function BrandAutocompleteInput({ id, value, onChange, onPick, placeholder, className }: {
  id: string;
  value: string;
  onChange: (text: string) => void;
  onPick: (brand: BrandSuggestion) => void;
  placeholder?: string;
  className?: string;
}) {
  const [items, setItems] = useState<BrandSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const justPicked = useRef(false); // the picked name isn't searched again
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = `${id}-suggestions`;

  useEffect(() => {
    if (justPicked.current) { justPicked.current = false; return; }
    const q = value.trim();
    if (q.length < 2) { setItems([]); setOpen(false); return; }
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      // Whole characters, so an emoji is never cut in half (encodeURIComponent would throw).
      fetch(`/api/logos/search?q=${encodeURIComponent(Array.from(q).slice(0, 50).join(""))}&limit=6`, { signal: request.signal })
        .then((res) => (res.ok ? res.json() : { results: [] }))
        .then((data: { results?: BrandSuggestion[] }) => {
          const results = Array.isArray(data.results) ? data.results : [];
          setItems(results);
          setActive(-1);
          setOpen(results.length > 0 && document.activeElement === input.current);
        })
        .catch(() => undefined); // aborted by newer typing, or offline: no suggestions
    }, 250);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (brand: BrandSuggestion) => {
    justPicked.current = true;
    setOpen(false);
    setItems([]);
    onPick(brand);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!items.length) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + items.length) % items.length);
    } else if (event.key === "Enter" && open && active >= 0) {
      event.preventDefault(); // pick, don't submit the form
      pick(items[active]);
    } else if (event.key === "Escape" && open) {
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
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        // Typing closes the old list, so Enter can't pick a stale highlight, until the new suggestions arrive.
        onChange={(event) => { justPicked.current = false; setOpen(false); setActive(-1); onChange(event.target.value); }}
        onKeyDown={onKeyDown}
        onFocus={() => { if (items.length) setOpen(true); }}
        // Tabbing away closes the list (options pick on mouse-down without taking focus, so a click still lands).
        onBlur={() => setOpen(false)}
        className={className}
      />
      {open && (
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
