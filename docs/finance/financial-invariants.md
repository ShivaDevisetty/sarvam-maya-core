# Finance invariants

- Stored Cashflow amounts remain native USD or INR values and are never silently mixed.
- FX conversion is presentation-only. Source amount, rate source, as-of date and stale state remain visible; conversion rounds only at the target minor-unit boundary.
- Remittance fees are tracking values. A remittance is not an income, expense or transfer transaction and does not change account balances.
- Goal and sinking-fund calculations use integer minor units at the calculation boundary and return an explicit insufficient-input state when a recurring contribution is missing.
- Debt simulations operate in cents and basis points, apply rounded monthly interest, minimum payments and a separately allocated extra payment, and cap non-amortizing simulations at 600 months.
- Forecasts distinguish historical `CashFlowForecastCard` output from obligation-aware planning. Known unpaid scheduled bills and active subscriptions are subtracted only in the planning view.
- All API writes are scoped through the existing data-owner authorization path. Client-only gating is not used for financial data.
- Both apps compute the payoff estimate (#20, #21) by the same rules and check them against the same cases:
  `apps/web/src/lib/financeVectors.json`, read by `financeMath.check.ts` (web) and `test/finance_math_test.dart`
  (Flutter, `lib/data/finance_math.dart`). Amounts in cents, rates in basis points, interest rounded each month, a paid-off
  debt's minimum rolls into the next, equal rates tie on the smaller balance, 600 months at most.
- "Can I afford it" by a date (#6) counts the obligations due on or before that date and the observed income and spending
  for that many days (`planningCore.affordByDate`); a past or empty date counts as one day.
- A subscription's cancellation link is http(s) or nothing; opening it never changes the subscription.
