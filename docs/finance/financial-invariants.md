# Finance invariants

- Stored Cashflow amounts remain native USD or INR values and are never silently mixed.
- FX conversion is presentation-only. Source amount, rate source, as-of date and stale state remain visible; conversion rounds only at the target minor-unit boundary.
- Remittance fees are tracking values. A remittance is not an income, expense or transfer transaction and does not change account balances.
- Goal and sinking-fund calculations use integer minor units at the calculation boundary and return an explicit insufficient-input state when a recurring contribution is missing.
- Debt simulations operate in cents and basis points, apply rounded monthly interest, minimum payments and a separately allocated extra payment, and cap non-amortizing simulations at 600 months.
- Forecasts distinguish historical `CashFlowForecastCard` output from obligation-aware planning. Known unpaid scheduled bills and active subscriptions are subtracted only in the planning view.
- All API writes are scoped through the existing data-owner authorization path. Client-only gating is not used for financial data.
