import assert from "node:assert/strict";
import {
  toMoneyPrefs,
  DEFAULT_MONEY_PREFS,
  type MoneyPrefs,
} from "./moneyPrefs";

// 1. Empty or non-object returns default preferences
assert.deepEqual(toMoneyPrefs(null), DEFAULT_MONEY_PREFS);
assert.deepEqual(toMoneyPrefs(undefined), DEFAULT_MONEY_PREFS);
assert.deepEqual(toMoneyPrefs("invalid"), DEFAULT_MONEY_PREFS);
assert.deepEqual(toMoneyPrefs(123), DEFAULT_MONEY_PREFS);
assert.deepEqual(toMoneyPrefs([]), DEFAULT_MONEY_PREFS);

// 2. primaryCurrency uppercase and trimmed, falls back on invalid
{
  const p1 = toMoneyPrefs({ primaryCurrency: "eur" });
  assert.equal(p1.primaryCurrency, "EUR");

  const p2 = toMoneyPrefs({ primaryCurrency: "  inr  " });
  assert.equal(p2.primaryCurrency, "INR");

  const p3 = toMoneyPrefs({ primaryCurrency: "x" });
  assert.equal(p3.primaryCurrency, DEFAULT_MONEY_PREFS.primaryCurrency);
}

// 3. rates validation: mode, rate, and updatedAt
{
  const p = toMoneyPrefs({
    rates: {
      eur: { mode: "fixed", rate: 0.95, updatedAt: "2026-10-26" },
      inr: { mode: "invalid", rate: -10 }, // should default mode to auto and keep default rate
    },
  });
  assert.equal(p.rates.EUR?.mode, "fixed");
  assert.equal(p.rates.EUR?.rate, 0.95);
  assert.equal(p.rates.EUR?.updatedAt, "2026-10-26");

  assert.equal(p.rates.INR?.mode, "auto");
  assert.equal(p.rates.INR?.rate, DEFAULT_MONEY_PREFS.rates.INR.rate);
}

// 4. homeSections validation & deduplication
{
  const p = toMoneyPrefs({
    homeSections: ["budgets", "goals", "budgets", "invalid_section", "accounts"],
  });
  assert.deepEqual(p.homeSections, ["budgets", "goals", "accounts"]);

  // All invalid falls back to current
  const pInvalid = toMoneyPrefs({ homeSections: ["invalid1", "invalid2"] });
  assert.deepEqual(pInvalid.homeSections, DEFAULT_MONEY_PREFS.homeSections);
}

// 5. homeHidden validation
{
  const p = toMoneyPrefs({
    homeHidden: ["pieChart", "invalid_section", "pieChart"],
  });
  assert.deepEqual(p.homeHidden, ["pieChart"]);
}

// 6. upcomingDays bounded between 1 and 90
{
  const p1 = toMoneyPrefs({ upcomingDays: 14 });
  assert.equal(p1.upcomingDays, 14);

  const pTooSmall = toMoneyPrefs({ upcomingDays: 0 });
  assert.equal(pTooSmall.upcomingDays, DEFAULT_MONEY_PREFS.upcomingDays);

  const pTooBig = toMoneyPrefs({ upcomingDays: 100 });
  assert.equal(pTooBig.upcomingDays, DEFAULT_MONEY_PREFS.upcomingDays);
}

// 7. Partial patch merging preserves current state
{
  const initial: MoneyPrefs = {
    primaryCurrency: "EUR",
    rates: {
      EUR: { mode: "fixed", rate: 0.9, updatedAt: "2026-10-25" },
    },
    homeSections: ["goals", "budgets"],
    homeHidden: ["accounts"],
    defaultAccountId: "acc_123",
    upcomingDays: 10,
  };

  const updated = toMoneyPrefs({ upcomingDays: 15 }, initial);
  assert.equal(updated.upcomingDays, 15);
  assert.equal(updated.primaryCurrency, "EUR");
  assert.deepEqual(updated.homeSections, ["goals", "budgets"]);
  assert.equal(updated.defaultAccountId, "acc_123");
}

console.log("moneyPrefs: all checks passed");
