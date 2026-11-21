// Demo mode: numbers and charts drift a little on their own every few seconds so the motion shows, with a
// "Demo data · live" badge. Off since 2026-11-21 (owner's choice): real values only; they still count up and glide. Nothing is saved or sent; the real value is shown at
// tick 0 and whenever demo mode is off. No "@/" imports: display.check.ts runs this under plain ts-node.
export const DEMO_LIVE = false;
export const DEMO_TICK_MS = 3500;

// A repeatable wobble for one value: the same id and tick always give the same factor, within ±spread. Tick 0 (and any
// non-positive tick) is the real value.
export function demoFactor(id: string, tick: number, spread = 0.03): number {
  if (tick <= 0 || spread <= 0) return 1;
  let h = 2166136261;
  for (const ch of `${id}:${tick}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return 1 + (((h >>> 0) / 4294967295) * 2 - 1) * spread;
}
