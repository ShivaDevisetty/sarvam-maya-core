import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compareDebtStrategies, convertMinor, goalPurchaseImpact, sinkingFundMonthlyNeed, type DebtInput } from "./financeMath";
const assert = (condition: boolean, message: string) => { if (!condition) throw new Error(message); };
assert(convertMinor(10000, 83.25) === 832500, "FX conversion rounds to target minor units");
assert(goalPurchaseImpact({ targetMinor: 100000, savedMinor: 40000, purchaseMinor: 10000, monthlyContributionMinor: 10000, targetDate: "2027-12-01", today: "2026-01-01" }).delayMonths === 1, "goal purchase delay");
assert(goalPurchaseImpact({ targetMinor: 100000, savedMinor: 40000, purchaseMinor: 10000, monthlyContributionMinor: 0, targetDate: "2027-12-01", today: "2026-01-01" }).delayMonths === null, "missing contribution is explicit");
assert(sinkingFundMonthlyNeed(120000, 20000, "2026-12-31", "2026-01-01").monthlyMinor === 9091, "sinking fund need");
const strategies = compareDebtStrategies([{ name: "high APR", balanceCents: 100000, aprBps: 2400, minimumCents: 5000 }, { name: "small", balanceCents: 20000, aprBps: 1200, minimumCents: 1000 }], 3000);
assert(strategies.avalanche.interestCents <= strategies.snowball.interestCents, "avalanche does not cost more interest");
assert(strategies.avalanche.remainingCents === 0 && strategies.snowball.remainingCents === 0, "strategies finish");
// A paid-off debt's minimum rolls into the next one (the point of both strategies): 10 + 90 owed, 10 a month each,
// no interest: the small one is gone in month 1, then the other gets 20 a month, so 6 months, not 10.
const rollover = compareDebtStrategies([{ name: "small", balanceCents: 1000, aprBps: 0, minimumCents: 1000 }, { name: "big", balanceCents: 10000, aprBps: 0, minimumCents: 1000 }], 0);
assert(rollover.snowball.months === 6 && rollover.avalanche.months === 6, `freed minimums roll over (got ${rollover.snowball.months} and ${rollover.avalanche.months} months)`);
// The shared cases (financeVectors.json): the Flutter app checks itself against the same file
// (apps/mobile/test/finance_math_test.dart), so the two payoff estimates can't drift apart.
type Vector = { name: string; debts: DebtInput[]; extraCents: number; expected: Record<"snowball" | "avalanche", { months: number; interestCents: number; remainingCents: number }> };
const vectors = (JSON.parse(readFileSync(join(__dirname, "financeVectors.json"), "utf8")) as { cases: Vector[] }).cases;
assert(vectors.length >= 5, "the shared payoff cases are there");
for (const v of vectors) {
  const r = compareDebtStrategies(v.debts, v.extraCents);
  for (const k of ["snowball", "avalanche"] as const) {
    assert(r[k].months === v.expected[k].months && r[k].interestCents === v.expected[k].interestCents && r[k].remainingCents === v.expected[k].remainingCents, `${v.name} (${k})`);
  }
}
console.log("finance math: all checks pass");
