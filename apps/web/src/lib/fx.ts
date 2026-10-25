import { prisma } from "@/lib/prisma";

// Exchange rates from Frankfurter (European Central Bank reference rates, free, no key; public-apis list).
// The last good rates are kept in the database, so when Frankfurter is unreachable net worth still converts,
// labelled with the date of those rates. Refreshed at most every 6 hours (ECB publishes once a working day).
const BASE = "USD";
const FRESH_MS = 6 * 60 * 60 * 1000;

export type Rates = { base: string; rates: Record<string, number>; asOf: string; stale: boolean };

export async function getRates(): Promise<Rates | null> {
  const stored = await prisma.fxRate.findUnique({ where: { base: BASE } });
  if (stored && Date.now() - stored.fetchedAt.getTime() < FRESH_MS) return { base: BASE, rates: stored.rates as Record<string, number>, asOf: stored.asOf.toISOString().slice(0, 10), stale: false };
  try {
    const response = await fetch(`https://api.frankfurter.dev/v1/latest?base=${BASE}`, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const data = (await response.json()) as { date: string; rates: Record<string, number> };
    const rates = { ...data.rates, [BASE]: 1 };
    await prisma.fxRate.upsert({ where: { base: BASE }, create: { base: BASE, rates, asOf: new Date(data.date) }, update: { rates, asOf: new Date(data.date) } });
    return { base: BASE, rates, asOf: data.date, stale: false };
  } catch {
    // Offline or the service is down: use the last rates we had, marked stale.
    return stored ? { base: BASE, rates: stored.rates as Record<string, number>, asOf: stored.asOf.toISOString().slice(0, 10), stale: true } : null;
  }
}

