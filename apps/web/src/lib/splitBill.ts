// Bill Splitter (Settings › More, from Sarvix's): how a bill's total divides between the people who shared it. Money is
// worked in paise (or cents) so the parts always add up to the total: whatever can't divide evenly goes to the first
// people, starting with you. No `@/` imports: moreActions.check.ts runs this under plain ts-node.

export const SPLIT_MODES = ["equal", "amount", "share"] as const;
export type SplitMode = (typeof SPLIT_MODES)[number];
export const toMinor = (amount: number) => Math.round(amount * 100);

// Each person's part in minor units, or why it can't be split. `values` are amounts (in minor units) for "amount" and
// whole-number shares for "share"; "equal" ignores them.
export function splitMinor(total: number, mode: SplitMode, values: number[]): number[] | string {
  const n = values.length;
  if (!Number.isInteger(total) || total <= 0) return "Enter the bill's total";
  if (n < 2) return "Add at least one other person";
  if (n > 20) return "Up to 20 people";
  if (mode === "amount") {
    if (values.some((v) => !Number.isInteger(v) || v < 0)) return "Each amount must be zero or more";
    const sum = values.reduce((a, b) => a + b, 0);
    return sum === total ? values : `The amounts add up to ${(sum / 100).toFixed(2)}, not ${(total / 100).toFixed(2)}`;
  }
  const weights = mode === "equal" ? values.map(() => 1) : values;
  if (weights.some((w) => !Number.isInteger(w) || w < 0 || w > 1000)) return "Each share must be a whole number up to 1000";
  const all = weights.reduce((a, b) => a + b, 0);
  if (all <= 0) return "Give someone a share";
  const parts = weights.map((w) => Math.floor((total * w) / all));
  let left = total - parts.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % n) if (weights[i] > 0) { parts[i]++; left--; }
  return parts;
}
