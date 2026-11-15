# 0020. Budget › Loans: people first, interest, loan payments and proof

- Status: accepted
- Date: 2026-11-15

## Context

Budget › Loans showed Lent / Borrowed tiles, then the same totals again in Banking's Owed & lent columns, then the long-term loans. Money between people often carries interest: Indian hand loans are quoted per month ("2% vaddi"), US loans as an APR, UK ones as an AER or APR. Some of it is paid in instalments, and a short or missed month carries into the next one. Long-term loans had a rate, a monthly payment and dates but no payments, so their balance was typed in by hand. People also want proof of who paid what: a UPI screenshot, a bank statement, a promissory note. The layout, the interest rules and the schema were approved from a clickable preview.

## Decision

- **Layout:** Loans is people first. The top shows the net position per currency, and People and Bank loans are listed beneath it.
  - **People:** each person opens their whole story: every loan, payment and month, in date order, with the proof.
  - **Bank loans:** each loan opens its EMI, a monthly breakdown, the interest paid and a payoff date.
- **Interest:** an owed/lent entry and a loan can carry it, through the `interestStyle` and `interestRate` fields. The styles are:
  - NONE;
  - IN_MONTHLY: % a month;
  - US_APR: % a year ÷ 12, which is also an Indian bank's % p.a.;
  - UK_AER and UK_APR: effective yearly rates turned into the monthly rate that compounds to them.
- **Monthly rules** (`lib/interestSchedule.ts`, shared by the routes and the page):
  - A month's interest is charged on the principal at the start of the month and is due by its end.
  - A payment covers unpaid interest first, then the principal.
  - What a month leaves unpaid carries into the next one. With `interestRollover` SIMPLE, unpaid interest earns nothing. With COMPOUND, it joins the principal.
  - An entry's `monthlyDue`, or a loan's EMI, also makes part of the principal due each month.
  - Nothing per month is stored. The breakdown is worked out on read from the terms and the payments.
- **Long-term loans:** loans get `loan_payments`.
  - A loan has its terms once it has its amount, a start date, and a monthly payment or an end date (the EMI comes from the end date).
  - A loan with its terms and at least one payment keeps `currentBalance` worked out from its payments. That column stays the one Net Worth, Home and the app read.
  - Existing loans with a rate became US_APR.
- **Proof and documents:** these go in `loan_attachments`.
  - Each row links one file to exactly one entry, entry payment, loan or loan payment. A CHECK constraint enforces that.
  - The browser uploads the file to the account's own Drive (Files › Documents › Loans). The route claims the files by id, in the same write as the record they belong to.
  - Pictures and PDFs only, 10 MB each, up to 5 per record. A record's files move to Files › Trash when it's deleted.
- **Limits and notes:** loan payments count toward the 500-record Budget limit. A payment's note can be up to 200 characters.

## Alternatives considered

- **Storing each month's row:** it could drift from the payments, and every edit would have to rewrite history. Working it out on read is cheap for a household's few dozen loans.
- **Interest as extra transactions:** these ledgers deliberately create no transactions (Banking's rule since Owed & lent began).
- **A separate table per kind of attachment:** one link table with a one-owner CHECK is simpler. Removing a parent cascades only its links.
- **Charging interest daily:** it doesn't match how vaddi and EMIs are quoted or paid.

## Consequences

- The migration only adds things: new enums, columns, two tables and checks, plus one UPDATE for loans that already had a rate. Undoing it would drop the rates and loan payments, which would be a separate data-losing migration.
- `cashflow` DTOs report `outstanding` and `status` including interest, so Home's Lent / Borrowed tiles and Banking's Owed & lent follow it.
- Removing a loan's last payment leaves `currentBalance` at its last worked-out value. Edit the loan to type a balance again.
- To revisit:
  - penalty interest on late EMIs;
  - interest when the rate changes partway through;
  - the Flutter app, which doesn't show Loans yet.
