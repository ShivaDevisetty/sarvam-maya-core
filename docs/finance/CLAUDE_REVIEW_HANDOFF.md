# Sarvix Finance — Claude review handoff

Updated: 2026-11-22  
Repository: `D:\sarvam-maya-core`  
Branch: `Codex-incomplete`  
HEAD at handoff: `c967b0a5559b799ede8920360a428d4aa9127593`  
Preservation branch: `Codex-incomplete`  
Preservation commit: `c031877` (`WIP: preserve incomplete Codex finance and UI implementation`)  
Production release (as of 22 Nov): held. **Superseded: see the status below.**

## Status, 28 Nov 2026 (supersedes the 22 Nov notes below)

- The finance work is **live**: production runs `b9f467b` (PROD run 46075997297). The migration
  `20261122120000_finance_gate2_tracking` was **applied** to production on 27 Nov (PROD run 46055135566, after the restore
  point `prod-pre-migrate-46055135566`). Where the notes below say "unapplied", "migration pending" or "held", that was
  true on 22 Nov and isn't now.
- Both PROD runs passed Build & test, including `e2e/finance.spec.ts` on CI's fresh database.
- Current per-feature status: [feature-matrix.md](./feature-matrix.md). Release state: [release-readiness.md](./release-readiness.md).
- 28 Nov: the finance pass (`873ab1e`) passed CI's Web stages ([46133953430](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46133953430)), and the
  release P0s moved on: the restore test, the admin password and the Neon owner password are done; the new VAPID keys are
  live and wait only on the owner's device check (`docs/pending.md` P0-1 to P0-4). The notes below about them are history.

This is the canonical continuation note for the current Gate 2 finance release
candidate. The existing uncommitted worktree must be preserved. The approved Gate
1 previews remain the visual baseline at `D:\sarvam-maya-core-gate1-previews\`.

## Current implementation

Existing Cashflow, Wealth, Calendar, Trips, Goals, Loans, CSV and receipt-OCR
ownership remains authoritative. No second transaction ledger or account-balance
store was introduced. The finance migration is prepared but unapplied:

`apps/web/prisma/migrations/20261122120000_finance_gate2_tracking/migration.sql`

It adds owner-scoped remittances, FX thresholds, subscription charge history, and
nullable subscription metadata for cancel-by and manual usage check-ins.

The planning API is account-owned. GET performs a normal preference read. PUT and
DELETE perform read-modify-write inside a bounded, row-locked transaction, preserve
unrelated `User.preferences` keys, and return a generic retryable 503 for Prisma
transaction timeout/deadlock codes. Same-entry concurrent writes remain
last-writer-wins; PostgreSQL concurrency evidence is still required.

## Five-view UI status

| View | Web | Flutter | Evidence boundary |
|---|---|---|---|
| Money & Currencies | Cashflow accounts, USD/INR conversion, rate provenance, manual remittance entry/history, thresholds | Wealth/Cashflow conversion and remittance history | Local checks; browser/DB runtime unverified |
| Planning & Forecasts | Authenticated salary plans, safe-to-spend, affordability, goal impact, trip planned-vs-actual, dated goals | Salary-plan editor and goal-impact estimate | Pure/API tests; DB/browser runtime unverified |
| Bills & Subscriptions | Renewal records, manual charges, price comparison, usage check-in, cancel metadata | Subscription loading and manual usage check-in | Local Flutter/API tests; full workflow runtime unverified |
| Debt & Shared Money | Existing loans/IOUs, editable/copyable drafts, payoff and snowball/avalanche estimates | Authenticated loan/IOU view and estimates | Existing tests; detailed native amortization remains partial |
| Insights | Reports, weekly summary, categories, CSV import and existing OCR | Weekly summary and existing category display | Existing checks; mobile import/OCR parity remains incomplete |

Features 22, 23, and 29 remain separately gated and are not activated.

## Final push attempt status — 2026-11-22

The final local validation pass completed successfully:

- `npm run check:all`: 52 checks passed.
- Planning, planning-preferences, and finance-math checks passed.
- `npx prisma validate` and `npx prisma generate` passed.
- `npm run build`: passed; 118 pages generated.
- `npx tsc --noEmit`: passed.
- `flutter analyze`: passed.
- `flutter test`: 170 tests passed.
- `git diff --check`: passed, with only existing CRLF normalization warnings.
- Secret scanning is covered by the passing `check:all` scan; no secret or backup artifact was added.

Publication was held before commit/push because the production review gate failed:
`node scripts/check-reviews.mjs c967b0a5559b799ede8920360a428d4aa9127593` reported 20
changed UI/API/migration files with no counted review record. `registry.check.mjs`
passed, but the missing counted reviews are a mandatory `prod.yml` guard and must
not be bypassed. The incomplete candidate is preserved separately on
`Codex-incomplete`; this is not a production release commit. There is no production
deployment URL, migration result, or production smoke-test evidence.

The `restore_reader` recovery rehearsal remains an unresolved P0 and is still
deferred to the future Claude follow-up below. The finance migration also remains
unapplied. Browser E2E, disposable PostgreSQL integration tests, and physical
device validation remain unverified.

## Claude review, 27 Nov 2026

Fixed on `Codex-incomplete` (local commit, not pushed):

- The migration's two unique-index names didn't match what the schema generates (`fx_thresholds_unique`, `subscription_charges_unique`); it's now Prisma's own `migrate diff` output. Still unapplied anywhere.
- A duplicate rate target returned a 500; it's a 409 now, and rates come back as numbers. At most 50 per account.
- Remittances: year to date counted planned and cancelled records as sent; it counts Sent and Settled only. The record and its activity-log line are written in one transaction. Impossible dates (31 Feb) are a 400, not a 500, here and for subscription charges.
- Subscriptions: a create with a non-http(s) cancel link is refused, as an edit already was.
- Remittances tab: "Alert when…" promised an alert nothing sends; it's a rate target marked reached or not against the cached rate. Statuses read Planned, Sent and so on.
- Planning tab: the payday and obligation dates follow display settings; a salary plan saves only when valid and says when a save fails.
- A `Â·` encoding slip in the subscription check-in line.
- `scripts/finance-ci-db-guard.mjs` was never wired into CI; it's removed with its `FINANCE_CI_*` names in `docs/deploy.md`.
- CI's smoke test now covers `/api/finance/*` (200 signed in, 401 signed out); CLAUDE.md lists the routes for members; `docs/security.md` lists them in the attack surface.
- Phase 7 (on the feature branch): `?action=new` opened the add drawer before accounts loaded, so no account was picked; the browser test still drove the old form, and a hidden `aria-label="Description"` had been added to make it pass. The test now drives the drawer; the label is gone; the unused `ScanButton.tsx` is removed.

Then, at the owner's word ("ship all, whatever pending"), the five open items were built:

- Remittances: a status change (`PATCH /api/finance/remittances {id, status}`) and a delete (`DELETE ?id=`), both scoped to the owner, logged, and a 404 for anything else. The tab has a status picker and Delete per record, an × per rate target, and a loading state. The phone's form has a status picker (Sent by default) and says when a save fails.
- Subscription checks: inline fields (where it was last used, the actual charge, the date) instead of browser prompts, with a line saying how each save went.
- Planning: its figures are flat blocks, not cards inside cards; the salary row stacks on phones.
- Loans: each open IOU's reminder draft opens from a "Draft a reminder" button.
- Phone: money uses the app's format and symbol, and follows Hide amounts.
- The payoff estimate rolls a paid-off debt's minimum into the next one (it didn't on the web).

## Original 29-feature matrix

| ID | Feature | Web | Flutter | Persistence/runtime classification |
|---:|---|---|---|---|
| 1 | USD and INR tracking | Enhanced | Enhanced | Existing records; local verified |
| 2 | FX display/conversion | Enhanced | Partial | Existing FX API; browser/DB unverified |
| 3 | Send-money-home ledger | Partial | Partial | Migration pending; runtime unverified |
| 4 | Historical comparisons/thresholds | Partial | Absent | Migration pending; historical series unavailable |
| 5 | Converted net worth | Enhanced | Enhanced | Existing Wealth bridge; local verified |
| 6 | Can I afford it? | Enhanced | Partial | Existing planning data; local math verified |
| 7 | Safe-to-spend | Enhanced | Partial | Existing obligations; DB/runtime unverified |
| 8 | Savings-goal purchase scenario | Partial | Partial | Existing goals; estimate limitations |
| 9 | Salary-day planner | Partial | Partial | Existing preferences; CRUD DB concurrency unverified |
| 10 | Trip-mode budget | Partial | Absent | Existing Trips/tags; native parity absent |
| 11 | Annual/festival sinking funds | Partial | Partial | Existing Goals; dedicated CRUD absent |
| 12 | Obligation-aware forecast | Enhanced | Partial | Existing forecast; full income recurrence incomplete |
| 13 | Unified financial calendar | Enhanced | Absent by design | Web Calendar only; no fake Flutter route |
| 14 | Subscription price-change detection | Partial | Absent | Migration pending; manual history only |
| 15 | Manual usage check-in | Partial | Partial | Migration pending; API tests local |
| 16 | Cancel-by workflow | Partial | Absent | Metadata/API partial; native editing absent |
| 17 | Pause suggestions | Partial | Absent | Conservative heuristic/review only |
| 18 | Loans, IOUs and interest | Enhanced | Enhanced | Existing authoritative ledger |
| 19 | Copyable IOU drafts | Partial | Partial | No new persistence; editing/runtime partial |
| 20 | Loan payoff simulator | Partial | Partial | Estimates, not detailed amortization |
| 21 | Snowball vs avalanche | Partial | Partial | Deterministic math; native detail limited |
| 22 | Shared goal buddies | Gated | Gated | Separate security architecture required |
| 23 | Family budgets | Gated | Gated | Separate authorization model required |
| 24 | Plain-language insights | Enhanced | Enhanced | Existing reports/summaries |
| 25 | Weekly digest card | Enhanced | Enhanced | Existing data; local checks |
| 26 | Merchant rules | Enhanced | Partial | Existing web rules; native UI absent |
| 27 | CSV import | Enhanced | Absent | Existing web importer; native parity absent |
| 28 | Receipt OCR | Enhanced | Absent | Existing web OCR; offline native feasibility unverified |
| 29 | Local-first encrypted offline | Gated | Gated | Separate threat model/key/conflict design required |

The detailed matrix is maintained in [feature-matrix.md](./feature-matrix.md).

## Validation evidence

Previously executed locally on the preserved candidate:

- `npm run check:all` — PASS, 52 checks.
- `npm run check:planning`, `check:planning-preferences`, `check:finance-math` — PASS.
- `npx prisma validate` and `npx prisma generate` — PASS.
- `npm run build` — PASS; 118 static pages generated.
- `npx tsc --noEmit` after the build — PASS.
- `flutter analyze` — PASS.
- `flutter test` — PASS, 170 tests.
- `git diff --check` — PASS, with existing mobile line-ending warnings only.
- Playwright discovery — 69 tests listed, including finance desktop/390px projects.

Not executed and must not be reported as passed:

- Real PostgreSQL authorization/concurrency and migration rehearsal.
- Browser E2E against the disposable CI app.
- Gate 1 runtime visual comparison.
- Physical Android/iOS device validation.
- Production smoke checks.

The prepared CI path is [stage-web.yml](../../.github/workflows/stage-web.yml),
which uses a throwaway PostgreSQL service and seeded synthetic data. The focused
browser suite is `apps/web/e2e/finance.spec.ts`. Do not run it against a live URL.

## Deferred restore_reader recovery — P0

This task is intentionally handed off to Claude and remains open. It is **not** a
passed gate and its deadline must not be changed:

- P0 item: restore test with the `restore_reader` role.
- Deadline: **2026-12-02**.
- Workflow: `.github/workflows/restore-test.yml`.
- Backup source: encrypted newest dump in the admin’s Google Drive `Backups` folder.
- Required secret names only: `NEON_RESTORE_READER_URL`, `BACKUP_PASSPHRASE`,
  `FIELD_ENCRYPTION_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- Restore target: the workflow’s disposable PostgreSQL service, never production
  Neon and never the production application database.
- Required evidence: backup age/name without private records, role check proving
  `restore_reader` is read-only and not `neon_superuser`, restored table/account/
  migration counts, sealed-field sample counts, and cleanup completion.

No secret values were read or recorded. No backup was downloaded, decrypted, or
restored in this handoff. Claude should run the existing workflow by hand only
after the required secrets and role are configured, then record the run URL and
counts here and in `docs/pending.md` without exposing data. Do not bypass the
role restriction with `NEON_DIRECT_URL` or an owner account.

## Other release blockers

- Admin credential/monitor sign-in P0 remains unresolved unless separately evidenced.
- Neon owner-password rotation/consumer review remains unresolved unless separately evidenced.
- VAPID private-key rotation/verification remains unresolved unless separately evidenced.
- Database isolation/concurrency tests, browser E2E, and device evidence are absent.
- The finance migration is unapplied and must be rehearsed on disposable PostgreSQL
  before any controlled production migration.

## Actual deployment triggers

`dev.yml` can deploy the feature branch’s DEV-labelled path on a push if enabled;
`prod.yml` is manually dispatched from `main` and can create a restore point,
apply production migrations, and promote Vercel. No push or dispatch occurred for
this candidate. The trigger analysis is maintained in
[deployment-trigger-map.md](./deployment-trigger-map.md).

## Claude follow-up checklist

1. Run `.github/workflows/restore-test.yml` with the approved secret set and record
   non-sensitive evidence; keep P0 open if it fails.
2. Run the disposable PostgreSQL migration and finance authorization/concurrency
   suite; verify cross-user denial, duplicate handling, and schema-not-migrated
   behavior.
3. Run the full Stage 2 Playwright suite against its ephemeral app, including the
   finance desktop and phone projects.
4. Re-review the migration and planning route at
   `apps/web/src/app/api/finance/planning/route.ts`.
5. Reassess admin, Neon owner, VAPID, branch protection, and production trigger
   evidence before considering a release.
6. Only if every mandatory gate passes, use the existing PROD workflow; never run
   an ad-hoc production migration or bypass review/approval checks.
