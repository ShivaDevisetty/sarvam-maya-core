import { prisma } from "./prisma";

// Dual exchange rate sources (docs/free-resources.md):
// 1. Frankfurter (ECB reference rates, free, keyless, ~30 major currencies).
// 2. fawazahmed0/currency-api via jsdelivr CDN (free, keyless, 150+ global currencies).
// Stored in Postgres (FxRate) so offline / build / downtime never breaks calculations.
// Refreshed at most every 6 hours.

const BASE = "USD";
const FRESH_MS = 6 * 60 * 60 * 1000;

export type Rates = {
  base: string;
  rates: Record<string, number>;
  asOf: string;
  stale: boolean;
};

// Pure conversion math: converts `amount` in `from` currency to `to` currency.
// Priority:
// 1. Same currency -> 1:1.
// 2. Fixed rate override from user settings if present.
// 3. Rate from cached/fetched table.
// Returns null if rate cannot be resolved.
export function convertCurrency(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
  fixedOverrides?: Record<string, { mode: "auto" | "fixed"; rate?: number }>
): number | null {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t) return amount;

  const getEffectiveRate = (code: string): number | null => {
    if (code === BASE) return 1;
    const override = fixedOverrides?.[code];
    if (override && override.mode === "fixed" && typeof override.rate === "number" && override.rate > 0) {
      return override.rate;
    }
    return rates[code] ?? (override?.rate && override.rate > 0 ? override.rate : null);
  };

  const rateFrom = getEffectiveRate(f);
  const rateTo = getEffectiveRate(t);

  if (!rateFrom || !rateTo) return null;
  return (amount / rateFrom) * rateTo;
}

export async function getRates(): Promise<Rates | null> {
  const stored = await prisma.fxRate.findUnique({ where: { base: BASE } });
  if (stored && Date.now() - stored.fetchedAt.getTime() < FRESH_MS) {
    return {
      base: BASE,
      rates: stored.rates as Record<string, number>,
      asOf: stored.asOf.toISOString().slice(0, 10),
      stale: false,
    };
  }

  const combinedRates: Record<string, number> = { [BASE]: 1 };
  let latestDate = new Date().toISOString().slice(0, 10);
  let anySuccess = false;

  // 1. Fetch from Frankfurter (primary for major currencies)
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${BASE}`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { date: string; rates: Record<string, number> };
      Object.assign(combinedRates, data.rates);
      if (data.date) latestDate = data.date;
      anySuccess = true;
    }
  } catch {
    // Frankfurter unavailable; fallback will populate or DB will be used
  }

  // 2. Fetch from fawazahmed0/currency-api CDN (covers 150+ global currencies)
  try {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { date?: string; usd?: Record<string, number> };
      if (data.usd && typeof data.usd === "object") {
        for (const [code, val] of Object.entries(data.usd)) {
          const upper = code.toUpperCase();
          // Frankfurter takes precedence for overlapping pairs, currency-api supplies the rest
          if (combinedRates[upper] === undefined && typeof val === "number" && val > 0) {
            combinedRates[upper] = val;
          }
        }
        if (!anySuccess && data.date) latestDate = data.date;
        anySuccess = true;
      }
    }
  } catch {
    // Secondary source failed
  }

  if (anySuccess) {
    try {
      await prisma.fxRate.upsert({
        where: { base: BASE },
        create: { base: BASE, rates: combinedRates, asOf: new Date(latestDate) },
        update: { rates: combinedRates, asOf: new Date(latestDate), fetchedAt: new Date() },
      });
    } catch {
      // Database write issue shouldn't block returning fresh rates
    }
    return { base: BASE, rates: combinedRates, asOf: latestDate, stale: false };
  }

  // Offline / down: return stored rates marked stale
  return stored
    ? {
        base: BASE,
        rates: stored.rates as Record<string, number>,
        asOf: stored.asOf.toISOString().slice(0, 10),
        stale: true,
      }
    : null;
}
