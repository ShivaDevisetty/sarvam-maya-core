"use client";

import { useEffect, useState } from "react";
import { dateLocale } from "./displayState";

// Browser side of lib/fx.ts: one /api/fx request per page load, shared by every component that converts.
export type FxRates = {
  base: string;
  rates: Record<string, number>;
  asOf: string;
  stale: boolean;
};

let pending: Promise<FxRates | null> | null = null;
export function loadFx(): Promise<FxRates | null> {
  pending ??= fetch("/api/fx")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((fx) => {
      if (!fx) pending = null;
      return fx;
    });
  return pending;
}

// undefined while loading, null when no rate is available
export function useFx() {
  const [fx, setFx] = useState<FxRates | null | undefined>(undefined);
  useEffect(() => {
    loadFx().then(setFx);
  }, []);
  return fx;
}

export function convert(amount: number, from: string, to: string, fx: FxRates): number | null {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t) return amount;
  const a = fx.rates[f], b = fx.rates[t];
  return a && b ? (amount / a) * b : null;
}

// Sum amounts held in different currencies, in one currency. null if any of them has no rate.
export function total(parts: { amount: number; currency: string }[], to: string, fx: FxRates): number | null {
  let sum = 0;
  for (const p of parts) {
    const v = convert(p.amount, p.currency, to, fx);
    if (v === null) return null;
    sum += v;
  }
  return sum;
}

// "$1 = ₹95.83 · 30 Sep" (and "last known rate" when it couldn't be refreshed)
export function rateNote(fx: FxRates, primaryCurrency = "USD") {
  const p = primaryCurrency.toUpperCase();
  const inr = fx.rates.INR;
  const rateStr = p === "USD" && inr ? `$1 = ₹${inr.toFixed(2)} · ` : "";
  const date = new Date(`${fx.asOf}T00:00`).toLocaleDateString(dateLocale(), {
    day: "numeric",
    month: "short",
  });
  return `${rateStr}${fx.stale ? "last known rate, " : ""}${date}`;
}
