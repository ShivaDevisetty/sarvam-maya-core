# Finance integration and validation matrix

Legend: **PASS** means actually executed in this worktree; **PREPARED** means a
test contract exists but no permitted isolated runtime was available;
**BLOCKED** means the evidence cannot be produced locally without external
infrastructure or device access.

| Area | Test | Status | Evidence / next execution point |
|---|---|---|---|
| Planning | Legacy/corrupt preferences, validation, preservation, replacement and delete transforms | PASS | `planningPreferences.check.ts`; `check:planning-preferences` |
| Planning | Authenticated API route type/build and owner guard review | PASS | TypeScript/build and source inspection |
| Planning | PostgreSQL salary CRUD and same-user concurrent writes | PREPARED | Run against CI service DB; pure checks do not prove locking |
| Planning | Cross-user salary read/write denial | PREPARED | CI seeded-user API test |
| Remittance | Currency/fee/status validation and exposed route operations | PREPARED | CI after migration; no local DB target allowed |
| FX | Threshold ownership, duplicate constraint, stale/missing rate behavior | PREPARED | CI after migration |
| Subscriptions | Charge uniqueness, price history, usage check-in and owner isolation | PREPARED | CI after migration |
| Finance math | FX rounding, goal delay, sinking funds, debt strategies | PASS | `check:finance-math`; web check suite |
| Flutter API | Salary plan, remittance parsing, subscription check-in payloads | PASS | Focused API tests and full Flutter suite |
| Migration | Prisma schema validation/generation and static migration review | PASS | `prisma validate`, `prisma generate`, migration inspection |
| Migration | Clean baseline, upgrade, FK/index/cascade and rollback rehearsal | PREPARED | Requires disposable PostgreSQL service |
| API failure | Schema-not-migrated response without internal error leakage | PREPARED | CI route test with migration withheld |
| Browser | Five views, auth, loading/empty/error, responsive, a11y, light/dark/palettes | PREPARED | Existing Playwright suite is CI-oriented; no local server run |
| Browser finance suite | Finance routes, salary CRUD, remittance/FX history, subscription metadata/duplicate charge upsert and signed-out refusal at 1280px/390px | PREPARED | `e2e/finance.spec.ts`, selected by `finance-desktop` and `finance-phone`; CI only |
| Mobile | Widget/layout and API parity | PASS | `flutter analyze`; `flutter test` 170 passed |
| Device | Physical Android/iOS validation | BLOCKED | No approved emulator/device evidence in this session |

No production URL, Neon database, deployment workflow, or real financial record
was used.
