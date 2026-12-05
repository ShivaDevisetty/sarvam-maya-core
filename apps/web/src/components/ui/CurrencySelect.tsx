"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ALL_CURRENCIES, getCurrency } from "@/lib/currencies";
import { Check, ChevronDown, Globe, Search } from "@/components/icons/lucide";

interface CurrencySelectProps {
  value: string;
  onChange: (value: string) => void;
  primaryCurrency?: string;
  allowAll?: boolean;
  className?: string;
  size?: "sm" | "md";
}

export function CurrencySelect({
  value,
  onChange,
  primaryCurrency = "USD",
  allowAll = true,
  className = "",
  size = "md",
}: CurrencySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchId = useId();

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const handleDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else {
      setQuery("");
    }
  }, [open]);

  const currentInfo = useMemo(() => getCurrency(value), [value]);

  const filteredCurrencies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_CURRENCIES;
    return ALL_CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [query]);

  const select = (code: string) => {
    onChange(code);
    setOpen(false);
  };

  const isAll = value === "ALL";

  return (
    <div className={`relative inline-block text-start ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-full border border-line bg-surface font-medium text-fg shadow-sm transition hover:bg-container/40 ${
          size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm"
        }`}
      >
        {isAll ? (
          <>
            <Globe size={size === "sm" ? 13 : 15} className="text-accent" />
            <span>All, in {primaryCurrency}</span>
          </>
        ) : (
          <>
            <span className="text-base leading-none">{currentInfo?.flag ?? "🏳️"}</span>
            <span className="font-semibold">{currentInfo?.code ?? value}</span>
            <span className="text-muted text-xs">({currentInfo?.symbol ?? value})</span>
          </>
        )}
        <ChevronDown size={size === "sm" ? 12 : 14} className="text-muted ms-0.5" />
      </button>

      {open && (
        <div
          role="listbox"
          className="liquid-glass absolute end-0 z-50 mt-1.5 max-h-96 w-72 overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-xl animate-in fade-in zoom-in-95 duration-100"
        >
          {/* Search box */}
          <div className="relative mb-2 px-1">
            <Search size={14} className="absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id={searchId}
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search currency or country..."
              className="w-full rounded-xl border border-line bg-surface-muted py-1.5 ps-8 pe-3 text-xs text-fg outline-none placeholder:text-muted focus:ring-1 focus:ring-accent"
            />
          </div>

          <div className="max-h-72 overflow-y-auto space-y-0.5">
            {allowAll && !query && (
              <>
                <button
                  type="button"
                  onClick={() => select("ALL")}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-medium transition ${
                    isAll ? "bg-container text-on-container font-semibold" : "text-fg hover:bg-surface-muted"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Globe size={15} className="text-accent" />
                    <div>
                      <div className="font-semibold">All currencies</div>
                      <div className="text-[10px] text-muted">Converted to {primaryCurrency}</div>
                    </div>
                  </div>
                  {isAll && <Check size={14} className="text-accent" />}
                </button>
                <div className="my-1.5 border-t border-line" />
              </>
            )}

            {!query && (
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Popular Currencies
              </div>
            )}

            {/* List */}
            {filteredCurrencies.map((c) => {
              const isSelected = value === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => select(c.code)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-start text-xs transition ${
                    isSelected ? "bg-container text-on-container font-semibold" : "text-fg hover:bg-surface-muted"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-base leading-none">{c.flag}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold">{c.code}</span>
                        <span className="text-muted text-[11px]">{c.symbol}</span>
                      </div>
                      <div className="truncate text-[10px] text-muted">{c.name}</div>
                    </div>
                  </div>
                  {isSelected && <Check size={14} className="text-accent shrink-0" />}
                </button>
              );
            })}

            {filteredCurrencies.length === 0 && (
              <div className="py-6 text-center text-xs text-muted">No currencies match &quot;{query}&quot;</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
