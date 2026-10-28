"use client";

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import { formatCurrency, getCurrency, type CurrencyInfo } from "@/lib/currencies";

interface CurrencyContextType {
  selectedCurrency: string;
  setSelectedCurrency: (currency: string) => void;
  currencyInfo: CurrencyInfo | undefined;
  formatAmount: (amount: number, opts?: { short?: boolean; decimals?: number }) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const STORAGE_KEY = "smc_selected_currency";

export function CurrencyProvider({
  children,
  defaultCurrency = "USD",
}: {
  children: React.ReactNode;
  defaultCurrency?: string;
}) {
  const [selectedCurrency, setSelectedCurrencyState] = useState<string>(defaultCurrency);

  // Fallback to localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && stored.length === 3) {
        setSelectedCurrencyState(stored.toUpperCase());
      }
    } catch {
      // Storage unavailable
    }
  }, []);

  const setSelectedCurrency = useCallback((code: string) => {
    const upper = (code || "USD").toUpperCase();
    setSelectedCurrencyState(upper);
    try {
      localStorage.setItem(STORAGE_KEY, upper);
      window.dispatchEvent(new CustomEvent("currency:change", { detail: { currency: upper } }));
    } catch {
      // Storage unavailable
    }
  }, []);

  const currencyInfo = useMemo(() => getCurrency(selectedCurrency), [selectedCurrency]);

  const formatAmount = useCallback(
    (amount: number, opts?: { short?: boolean; decimals?: number }) => {
      return formatCurrency(amount, selectedCurrency, opts);
    },
    [selectedCurrency]
  );

  const value = useMemo(
    () => ({
      selectedCurrency,
      setSelectedCurrency,
      currencyInfo,
      formatAmount,
    }),
    [selectedCurrency, setSelectedCurrency, currencyInfo, formatAmount]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextType {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    return {
      selectedCurrency: "USD",
      setSelectedCurrency: () => {},
      currencyInfo: getCurrency("USD"),
      formatAmount: (amount: number, opts?: { short?: boolean; decimals?: number }) =>
        formatCurrency(amount, "USD", opts),
    };
  }
  return ctx;
}

