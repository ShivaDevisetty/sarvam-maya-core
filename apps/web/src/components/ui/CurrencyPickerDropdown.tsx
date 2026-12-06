"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { useCurrency } from "@/context/CurrencyContext";
import { ALL_CURRENCIES, POPULAR_CURRENCIES, getCurrency } from "@/lib/currencies";
import { AppIcon } from "@/components/icons/AppIcon";

export function CurrencyPickerDropdown() {
  const { selectedCurrency, setSelectedCurrency, currencyInfo, rateNote } = useCurrency();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close on click outside or Escape
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      searchInputRef.current?.focus();
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const filteredCurrencies = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return ALL_CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [search]);

  const popularList = useMemo(() => {
    return POPULAR_CURRENCIES.map((code) => getCurrency(code)).filter(Boolean);
  }, []);

  const currentSymbol = currencyInfo?.symbol || "$";

  return (
    // On phones the menu spans the page header (its nearest positioned box) instead of hanging off this pill, which can
    // sit anywhere in the header's action row.
    <div className="relative inline-block text-start max-sm:static" ref={dropdownRef}>
      {/* Trigger Button: Compact M3 pill showing current symbol + code (e.g. ₹ INR ▾) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="hit-44 flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-container px-3 py-1.5 text-xs font-bold text-on-container shadow-sm transition hover:opacity-90 focus:outline-none"
        aria-label={`Currency: ${currentSymbol} ${selectedCurrency}`} // the visible symbol and code are in the name (WCAG 2.5.3)
        aria-expanded={isOpen}
      >
        <span>{currencyInfo?.flag || "🌐"}</span>
        <span>
          {currentSymbol} {selectedCurrency}
        </span>
        <span className="text-[10px] opacity-70">▾</span>
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div className="absolute end-0 top-10 z-50 w-72 max-w-[90vw] max-sm:inset-x-4 max-sm:top-auto max-sm:mt-2 max-sm:w-auto max-sm:max-w-none rounded-2xl border border-line bg-container p-3 shadow-2xl transition-all animate-in fade-in zoom-in-95">
          {/* Search Header */}
          <div className="relative mb-2">
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-2.5 text-muted">
              <AppIcon name="search" size={13} />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search currency or country..."
              className="w-full rounded-xl border border-line bg-surface-muted/60 ps-8 pe-3 py-1.5 text-xs text-fg placeholder:text-muted outline-none focus:border-accent"
            />
          </div>

          {rateNote && <p className="mb-2 px-1 text-[11px] text-muted">{rateNote}</p>}

          {/* Currency List */}
          <div className="max-h-60 overflow-y-auto space-y-1 pe-1 text-xs">
            {filteredCurrencies !== null ? (
              filteredCurrencies.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted">
                  No currencies match &quot;{search}&quot;
                </div>
              ) : (
                filteredCurrencies.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      setSelectedCurrency(c.code);
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-start transition-colors ${
                      selectedCurrency === c.code
                        ? "bg-accent text-on-accent font-bold"
                        : "text-fg hover:bg-surface-muted"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-sm shrink-0">{c.flag}</span>
                      <span className="font-bold shrink-0">
                        {c.symbol} {c.code}
                      </span>
                      <span
                        className={`truncate text-[11px] ${
                          selectedCurrency === c.code ? "text-on-accent/80" : "text-muted"
                        }`}
                      >
                        {c.name}
                      </span>
                    </div>
                    {selectedCurrency === c.code && <span className="ms-1 text-xs">✓</span>}
                  </button>
                ))
              )
            ) : (
              <>
                {/* Popular Currencies Header */}
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                  Popular Currencies
                </div>
                {popularList.map((c) => {
                  if (!c) return null;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setSelectedCurrency(c.code);
                        setIsOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-start transition-colors ${
                        selectedCurrency === c.code
                          ? "bg-accent text-on-accent font-bold"
                          : "text-fg hover:bg-surface-muted"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-sm shrink-0">{c.flag}</span>
                        <span className="font-bold shrink-0">
                          {c.symbol} {c.code}
                        </span>
                        <span
                          className={`truncate text-[11px] ${
                            selectedCurrency === c.code ? "text-on-accent/80" : "text-muted"
                          }`}
                        >
                          {c.name}
                        </span>
                      </div>
                      {selectedCurrency === c.code && <span className="ms-1 text-xs">✓</span>}
                    </button>
                  );
                })}

                {/* All Currencies Divider */}
                <div className="mt-2 border-t border-line px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                  All Currencies
                </div>
                {ALL_CURRENCIES.filter(
                  (c) => !POPULAR_CURRENCIES.includes(c.code as any)
                ).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      setSelectedCurrency(c.code);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-start transition-colors ${
                      selectedCurrency === c.code
                        ? "bg-accent text-on-accent font-bold"
                        : "text-fg hover:bg-surface-muted"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-sm shrink-0">{c.flag}</span>
                      <span className="font-bold shrink-0">
                        {c.symbol} {c.code}
                      </span>
                      <span
                        className={`truncate text-[11px] ${
                          selectedCurrency === c.code ? "text-on-accent/80" : "text-muted"
                        }`}
                      >
                        {c.name}
                      </span>
                    </div>
                    {selectedCurrency === c.code && <span className="ms-1 text-xs">✓</span>}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

