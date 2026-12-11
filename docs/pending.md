# Pending work

The one backlog for everything parked while the web and phone UI/UX work is under way. Each item has a status and the
date its status was last checked. Section A doesn't wait for the UI work; CLAUDE.md asks for any of its items due within
14 days to be raised before work starts.

The release and hardening backlog (P0 to P2) holds everything still open from the documentation audit and the
20-point production-hardening audit of 22 Nov 2026. Statuses there are Pending, Partially Implemented, Unverified or
Blocked, and an item moves to "Done" only with the evidence its "Done when" asks for. "Unverified" means nobody has
shown the change was made; it doesn't mean the old value is proven still in use. No secret value appears here.

This file is the single status record: handover, roadmap and known bugs live here, not in separate files. Git history
and `.claude/review-log/` are the record of what changed and how it was reviewed.

## Current state (handover)

Last updated 6 Dec 2026. Facts marked GitHub are checked against the repository and its workflow runs; "local" means
on the owner's laptop only.

- **Live on production:** `9e131aa`, 6 Dec 2026 (`main` may be ahead with docs only; pushing `main` never deploys): Solar icons on web and Flutter in six styles with icon style and colour
  per account (ADR 0030), and the tagline "Everything That Matters. One Place." with Google Play and App Store listing
  text as files only (`apps/mobile/fastlane`, publishing deferred: both stores need a paid account). PROD
  [47657694579](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47657694579) (restore point
  `prod-pre-migrate-47657694579`, no migration), Web stages [47617045174](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47617045174)
  (axe clean, vitals good, the landing baselines replaced on purpose), APK [47657697648](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47657697648),
  Monitor [47659660653](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47659660653); 615 Flutter tests; every
  review recorded. Before it, `1efe72a` (PROD [47611768090](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47611768090)):
  Flutter Home's net worth lead and Metropolis 11.000 at 400/500/600. Still to do: the icons and fonts on a real phone
  (the APK isn't installed anywhere yet), the phone sheet drag test that passed on retry, P2-8 (Quick Command on the
  phone), and the Flutter session needs a full restart to load the new assets.
- **Live on production:** `a5f5087`, 5 Dec 2026: Pearl Aurora and the 118 approved design and motion capabilities
  (ADR 0029): tokens and Brand Kit V3.2, one destination list, the phone Menu grid and shortcuts drawer, favorites and
  recents (`/api/preferences/shortcuts`, no migration), Cashflow's five areas, the landing page and the pricing, paywall
  and provider sign-in placeholders, the motion details and goal celebration (Lottie), web right to left, unsaved-changes
  questions, and accessibility clean on every page. Status: [pearl-aurora/register.md](pearl-aurora/register.md), tests:
  [pearl-aurora/tests.md](pearl-aurora/tests.md) (38 passed, 9 need a device, 1 a person). Released at the owner's
  instruction (5 Dec) once every gate passed on `a5f5087`: the full OWASP scan [47590103015](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47590103015)
  (with Web stages: 113 browser tests, axe clean, vitals within limits), the APK [47590105273](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47590105273),
  592 Flutter tests, every review recorded. A backup by hand [47591973889](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47591973889)
  first; PROD [47592036653](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47592036653), restore point
  `prod-pre-migrate-47592036653` (`br-hidden-wildflower-b87l9vm1`), no migration pending; Monitor
  [47593726606](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47593726606) passed. Checked live from
  outside: the bundle names `a5f5087`, the landing page has "Request an invite" and no form, CSP, HSTS, `nosniff` and
  `X-Frame-Options` are sent, signed-out `/api/preferences/shortcuts`, `/api/account` and `/api/settings` answer 401.
  Still by hand: the APK on the owner's phone and an iPhone (R04, R05) and the other device checks in
  [pearl-aurora/device-validation.md](pearl-aurora/device-validation.md); the five-second test (P08). Follow-up: the
  Flutter sign-in hero is still the older orange gradient, not Pearl's.
- **Before it:** `f40b9cd`, 4 Dec 2026: the Telegram-style Settings and member Account on web and phone, with
  placeholders for what the app can't do yet (owner's preview approved 4 Dec). PROD [47449659324](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47449659324), restore
  point `prod-pre-migrate-47449659324`, no migration; Web stages [47446221575](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47446221575), APK [47449694437](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47449694437)
  and Monitor [47451652460](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47451652460) passed; 563 Flutter tests.
- **Before it:** `086ac1c`, 4 Dec 2026, the same app code as `87f7923` with P1-5, P1-8 and the Preview protection (PROD [47435144755](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47435144755), restore point `prod-pre-migrate-47435144755`, no migration pending; Monitor [47437399621](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47437399621) passed; the bundle names `086ac1c`, signed-out APIs answer 401).
- **Before it:** `87f7923`, 2 Dec 2026 (PROD [46815378563](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46815378563), restore point
  `prod-pre-migrate-46815378563` (`br-bold-darkness-b86q3akj`), migration `20261201220000_reconciliation_history` applied in
  one transaction with a 5 s lock bound). It carries the consolidated release: batches 1 to 7, P0-5, P1-2 to P1-4,
  ADR 0027 and ADR 0028 and the postcss override. Its app code is `6f6810c`'s, where Web stages [46810483092](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46810483092),
  the full OWASP scan [46810486706](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46810486706) and the APK [46810490144](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46810490144) passed, plus
  the migration's `BEGIN`/`SET LOCAL lock_timeout`/`COMMIT` lines, which PROD's own Build & test applied to a fresh database.
  After it: Monitor [46817597582](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46817597582) passed; a backup by hand [46817684146](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46817684146) and the
  restore test [46817771834](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46817771834) passed (65 tables, 77 migrations, the newest this release's). Checked live
  from outside: the bundle names `87f7923`, CSP, HSTS and `X-Frame-Options` are sent, signed-out `/api/account`,
  `/api/settings`, reconciliations and planning answer 401, a cross-site PATCH is refused. Not checked yet (by hand,
  below): signed-in Planning and Reconcile with real figures, a real upload, one export, the APK on a phone.
- **Before that:** `56ffcce`, 1 Dec 2026 (PROD [46715299906](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46715299906)).
- **Before any rollback past it:** `docs/deploy.md` §3c (accounts kept in CAD, GBP, AUD or MXN).
- **Backups:** daily, and passing (the newest checked 4 Dec). After the 2 Dec release a backup by hand and the restore test
  passed (above). Old `sarvix-backup-*.zip` files in Drive stay until the owner decides (P0-5).
- **Branch:** `feat/sarvam-maya-core` and `main` are both `a5f5087` (plus this note), the live site (pushing `main` never
  deploys).
- **Strategy (owner, 2 Dec 2026):** a PROD-only prototype. No DEV site, deployment or infrastructure; Web stages on a
  throwaway database is the check before a release; DEV comes back only with the owner's approval (`deploy.md` §3a).
  Web Settings stays the admin's; members use Account. Permanently excluded: bank sync and in-app generative AI
  (on-device receipt reading stays).
- **Released 2 Dec 2026 (above):** the consolidated candidate (the owner's instruction, 1 Dec 2026): batch 1; P0-5
  and batch 2 (P1-3, P1-4, P1-2, finding 27); batch 3 (text scaling, landscape, keyboard and accessibility, the
  installed app turns, signing prepared); 4a (five pay schedules, set-asides, balance warnings, UPI, SPEI and Spanish
  statements, card payments, gaps); 4b (Safe until payday, reconciliation and schedules on the phone); 4c (merchant rules
  and statement templates on every device, bulk filing); 5 and 6 (guides, What's New, bug and feature reports, Membership,
  Planned Features, on web, Account and phone); 7 (`prd.md`, `PUBLIC-LAUNCH-ROADMAP.md`, assessments, ADRs 0027 and 0028).
  Then ADR 0027 (reconciliation history; migration `20261201220000_reconciliation_history`), ADR 0028 (members' own profile
  and preferences, `/api/account`) and the postcss override, all approved 1 Dec 2026. No other migration or dependency and
  no workflow change. On the candidate `6f6810c` (2 Dec 2026): Web stages
  [46810483092](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46810483092) (92 browser tests, 53 screenshots, smoke
  and cross-account checks), the full OWASP scan [46810486706](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46810486706)
  and the APK [46810490144](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46810490144) passed; 65 checks, the build,
  `flutter analyze` and 538 Flutter tests passed on the laptop. Approved and released 2 Dec 2026. Reviewing the candidate found and fixed, among
  others: an import that could add its rows twice, preference saves that undid each other, and plan saves that raced.
- **Accepted as low in this candidate:** in the import, which rows may be card payments and which merchant a bank line
  names are read from words, so either can be missed; a missed one changes nothing (suggestions only, no rule). Leaving
  Planning with "Not saved yet" showing loses the edit. Accessibility (axe, reported, not blocking): `color-contrast` and
  `label-content-name-mismatch` on most pages, all there before.
  Also low: a reopened period's count of changed transactions leaves out one moved to another account or redated (its
  balances still show it); a Spanish date that starts with a weekday ("lun 15 dic 2026") reads as "Can't read the date";
  search and logo lookups cost three small database queries each for their rate limit (logos are cached 30 days); a long
  email is cut short in a member's greyed-out Email field (it shows in full above it); on a phone the help button covers
  one row's arrow on Account (there before). All five accepted by the owner on 2 Dec 2026 and kept here.
- **Designs waiting for a yes:** none.
- **After the release, by hand:** upload one real photo and one renamed file (P1-4), look at one live export (P0-5), open
  Planning and Reconcile with real figures, and a new APK on the phone (P1-7).
- **Waiting on the owner:** what to do with the old zips in Drive (P0-5); P2-2 (Wealth for members) and P2-3 (the
  remaining low findings), which are decisions; P2-4 (checklist and backlog agree), which needs a confirmation.
- **Next actions (roadmap):** the owner's hand checks above; P1-7 once a phone is used; P2-1, P2-6 and P2-7 after
  approval. Deferred to public-launch preparation: P1-6 and P2-5. Everything a public or paid app would need is in
  `PUBLIC-LAUNCH-ROADMAP.md` (R-01 to R-20), none of it authorized.
- **Known bugs:** none open as bugs; open security and reliability findings are the P1 and P2 items, each with its
  evidence. A new bug gets a P-item here with module, steps, expected and actual result, cause, fix and test.
- **Blocked or waiting on the owner:** items with Owner "User" below; deferred and out-of-scope work is in
  `docs/prd.md` and the finance feature matrix (`docs/finance/feature-matrix.md`).
- **Where to start:** [docs/README.md](README.md) maps every document; [CLAUDE.md](../CLAUDE.md) holds the rules.

## A. Deadline or safety

| Item | Status | Due | Last checked | Notes |
|---|---|---|---|---|
| Restore test with the `restore_reader` role (P0-1 below) | done | 2 Dec 2026 | 28 Nov 2026 | Run 46181845193 from `main` (`d889a19`) passed every step. The monthly run on the 2nd uses the same workflow. Evidence under P0-1. |
| Release prerequisites (P0-1 to P0-4 below) | done | before the next release | 28 Nov 2026 | Releases `d3c5206` and `67f2fb6` went to production on 22 Nov at the owner's instruction with these unresolved; deploying didn't satisfy them. All four closed 28 Nov 2026 with evidence. |
| Neon `dev` branch: keep it, compare it later | planned | none | 13 Nov 2026 | Never reset or delete it. The DEV pipeline stopped on 5 Nov, before the two migrations that deleted transactions on production (`20261107000100_purge_sample_transactions`, `20261108000000_purge_seed_transactions`), so `dev` should still hold those rows as they were. Steps below. |
| Reviewed postcss advisories run out (`audit-allowlist.json`) | done | 7 Dec 2026 | 5 Dec 2026 | Live since 2 Dec. `5e34acb` overrides Next's bundled postcss 8.4.31 with 8.5.28 and empties the allowlist, fixing GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp and GHSA-r28c-9q8g-f849. It is in `main` and in every release since `87f7923` (PROD [46815378563](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46815378563)), the live `f40b9cd` included: its lockfile holds one postcss, 8.5.28. Checked 5 Dec: `npm audit --omit=dev` (what `check:deps` reads) finds 0 advisories. No allowlist entry expires, so no separate security patch is needed. The 38 findings in the full `npm audit` are all under the dev-only Vercel CLI (P1-5). |
| The old DEV site answers publicly | done | | 4 Dec 2026 | Since PROD [47435144755](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47435144755) every Preview deployment, the old DEV site's included, is behind Vercel Authentication: `sarvam-maya-core-dev.vercel.app` answers 302 to Vercel's sign-in for every path (checked 4 Dec), and PROD's Release sets it again and fails if the site answers 200. The live site answers 200. DEV stays off for the prototype phase; `dev.yml`, its configuration and the Neon `dev` branch are kept, disabled. |
| Vault: no banking, email or Google passwords | planned | until Vault release 2 is done | 13 Nov 2026 | A rule, in force now. Entries saved before the browser key are still sealed with the server's key until 2a's move runs, and the Vault isn't zero-knowledge until 2b. |

### Comparing `dev` with production

These steps come from the two purge migrations; the earlier report that listed them couldn't be found. Everything here is
read only, and nothing runs against either branch without asking first.

1. On each branch, list the transactions per owner: `SELECT "userId", count(*) FROM expense_transactions GROUP BY 1`, and
   the ids with type, description, merchant, amount, currency and account name.
2. Take the rows that are on `dev` but not on production.
3. Set aside the ones the migrations meant to delete: those tagged `sample`, and those matching one of the 25 seed rows
   listed in `20261108000000_purge_seed_transactions/migration.sql`.
4. Anything left is a real transaction that went missing. List it for the owner; restoring it on production needs their
   approval and a Neon restore point first.

## Release and hardening backlog

### P0: Critical security and recovery

P0-1 to P0-4 are done (28 Nov). PROD's Guard doesn't check them, so they're raised by hand before every PROD run (memory and
CLAUDE.md's section A rule).

#### P0-1 A backup restores, read through the least-privilege role

- **Status:** Done, 28 Nov 2026. **Owner:** Joint. **Due:** 2 Dec 2026.
- **28 Nov:** the owner made `restore_reader` with the SQL in `docs/deploy.md` §5 (password changed once after it showed
  in a screenshot) and set `NEON_RESTORE_READER_URL`. Three bugs in the workflow, never reached before because the
  secret was missing, were fixed: `$PGURL` expanded on the runner instead of in the container, the role check compared
  against `f` where Postgres gives `false`, and Neon's dumps now carry `ALTER COLUMN … SET (pg_attver=N)`, which plain
  Postgres refuses (those lines are dropped outside COPY data; `docs/deploy.md` §5 says so for manual restores). A code
  review then kept the URL out of process arguments and row values out of the log. On `main`: `3558ed0`, `a623a87`,
  `57c4fa3`, `c6e9fd9`, `ca71e55` (cherry-picked from `feat/sarvam-maya-core`, where run
  [46181360791](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46181360791) passed first).
- **Why open:** `restore-test.yml` signs in to Neon as `restore_reader` through `NEON_RESTORE_READER_URL`, and that
  secret isn't in the repository or any environment, so every run since the switch has stopped at "The secrets are set".
  Whether the role already exists is unknown: the Neon connector here needs signing in.
- **Where:** `.github/workflows/restore-test.yml`, `.github/workflows/restore-reminder.yml`, `docs/deploy.md` §5,
  Neon project `crimson-fog-91611445`, the GitHub repository secrets.
- **Next:** 1) In the Neon SQL Editor on production, create the role with the SQL in `docs/deploy.md` §5 (a new random
  password; column grants only). 2) Add its connection string as the repository secret `NEON_RESTORE_READER_URL`.
  3) Run `restore-test.yml` by hand (Actions › Monthly backup restore test › Run workflow). 4) Tick "Restore a backup" in
  `docs/launch-checklist.md` only after P1-6, which is the full drill.
- **Depends on:** nothing. Do it before 2 Dec, when the monthly run fires.
- **Done when:** a `restore-test.yml` run on the current workflow passes every step, including its check that
  `restore_reader` is refused `users.email`, and the run URL is recorded here.
- **Evidence (done):** run [46181845193](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46181845193) from `main` at `d889a19`, 28 Nov,
  passed every step: signed in as `restore_reader`, outside `neon_superuser`, refused `users.email`; downloaded the
  newest backup from the admin's Drive, decrypted and restored it; 63 tables, 2 accounts (1 admin), 75 migrations,
  latest `20261122120000_finance_gate2_tracking`; every sampled sealed value opened (9 columns, 0 failed). "Restore a
  backup" in the launch checklist stays unticked until P1-6, the full drill.
- **Earlier evidence:** run [42413852187](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/42413852187)
  (7 Nov, commit `17d5232`) passed: download, decrypt, restore into a throwaway Postgres, row checks, sealed fields
  opened. It read Neon as the owner role, before security fix 12 moved it to `restore_reader`. Runs
  [42417295209](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/42417295209) (7 Nov) and
  [42693523241](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/42693523241) (9 Nov) failed at
  "The secrets are set". On 22 Nov the secret was still missing, and `restore-reminder.yml` had never run (it opens an
  issue on 25 Nov if the secret is still missing). Daily `backup.yml` passes (last 21 Nov).

#### P0-2 The admin password changed, and Monitor really signs in

- **Status:** Done, 28 Nov 2026. **Owner:** User.
- **Why it was open:** the admin password was exposed earlier (launch checklist) and nothing shows it was changed. Monitor's
  "The admin can sign in" step skips, and still passes, while `MONITOR_ADMIN_EMAIL` and `MONITOR_ADMIN_PASSWORD` are
  unset, and neither is set. An earlier report that Monitor proved the admin sign-in was wrong.
- **Where:** Settings › Security (live site), `.github/workflows/monitor.yml`, the GitHub repository secrets.
- **Next:** 1) Change the password in Settings › Security and save the new one in the Vault. 2) Add
  `MONITOR_ADMIN_EMAIL` and `MONITOR_ADMIN_PASSWORD` with the new login. 3) Wait for the next Monitor run (every
  6 hours) or run it by hand.
- **Depends on:** nothing.
- **Done when:** the owner confirms the change, and a Monitor run's sign-in step runs (no "skipped" line) and passes;
  then tick the launch-checklist item.
- **Evidence:** Monitor run [44967644643](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/44967644643)
  (22 Nov) passed with "Sign-in check skipped (no MONITOR_ADMIN_* secrets)". On 28 Nov the owner changed the
  password and set both secrets (19:23 UTC). Monitor run
  [46181010134](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46181010134) then ran the sign-in step, which
  printed "The admin signed in." and passed (no skipped line). Launch checklist item ticked.

#### P0-3 The Neon owner password reset, with every copy updated

- **Status:** Done, 28 Nov 2026. **Owner:** User (console and secrets), Joint (the redeploy).
- **Why it was open:** the `neondb_owner` password was pasted into a chat (launch checklist), and nothing shows it was reset.
- **Where:** Neon console (Roles › `neondb_owner`), Vercel Production `DATABASE_URL` (pooled) and `DIRECT_URL`, the
  GitHub PROD environment `DATABASE_URL` and `DIRECT_URL`, the repository secret `NEON_DIRECT_URL` (backups).
- **Next:** 1) Reset the password in the Neon console. 2) Straight away, update all five copies above. 3) Redeploy
  through `prod.yml` (the owner starts it, or tells Claude Code to). Expect a short outage between the reset and the
  redeploy.
- **Depends on:** a quiet time for the outage. `restore_reader` (P0-1) is a separate role and isn't affected.
- **Done when:** the owner confirms the reset date, the PROD run passes, the next `backup.yml` passes (it uses
  `NEON_DIRECT_URL`), and Monitor passes after the deploy.
- **Evidence (done):** the owner reset the password on 28 Nov and updated every copy (GitHub PROD `DATABASE_URL` and
  `DIRECT_URL` 19:59 UTC, `NEON_DIRECT_URL` 20:05 UTC; Vercel Production by the owner). The live site lost Neon until
  the redeploy (Monitor [46184635383](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46184635383): `database: unreachable`). Credential redeploy of
  `main` (`9253e06`, same app code as live): PROD [46187530105](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46187530105), attempt 2, passed every
  gate; restore point `prod-pre-migrate-46187530105`; no pending migrations. After it: Monitor
  [46188922169](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46188922169) (database ok, the admin signed in), backup
  [46188924539](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46188924539) (uploaded `sarvix-db-2026-11-28.dump.gpg`), restore test
  [46188979753](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46188979753) from `main` (every step passed), and signed-out requests to Expenses,
  Vault, Files, My IDs, Settings, remittances and cron health all answered 401. Values weren't read.
  Two earlier attempts ([46184693802](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46184693802), [46185773920](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46185773920)) failed at the
  staged build: the new VAPID variables were saved as Sensitive, so `vercel pull` gave the build the text
  `[SENSITIVE]` (see P2-7).

#### P0-4 New VAPID keys

- **Status:** Done, 28 Nov 2026. **Owner:** User (keys on Vercel, device check), Joint (redeploy and check).
- **Why open:** the old private key was in the code as a fallback from `c3a6b56` (26 Oct) until `7cf343b` (30 Oct),
  so it stays in git history. Anyone with that history could send notifications to subscribers if production still uses
  that pair. The live public key can't be read without signing in, so whether it changed is unknown.
- **Where:** Vercel Production `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`;
  `apps/web/src/lib/pushServer.ts`; each device's push subscription.
- **Next:** 1) `npx web-push generate-vapid-keys` on the owner's machine. 2) Set the three variables on Vercel.
  3) Redeploy through `prod.yml`. 4) Turn notifications on again on each device (old subscriptions stop working).
- **Depends on:** nothing; it can share the P0-3 redeploy.
- **Done when:** the signed-in admin's browser shows a public key that doesn't start like the committed one (compare
  the first characters only), and a test notification reaches a device that subscribed again.
- **Evidence:** git history (checked 22 Nov, values not printed); the old public key starts `BDIwlW`. 28 Nov: the owner
  made new keys and set the three variables in Vercel Production (not Sensitive); PROD
  [46187530105](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46187530105) built with them and released. The live key loads only on signed-in
  pages, so it isn't in the public chunks; still to do by the owner: signed in, open `/api/notifications/subscribe` and
  check `vapidPublicKey` doesn't start `BDIwlW`, then turn alerts on again on each device and press **Test Push**
  (Cashflow's Bill & Subscription Alerts card); record that a notification arrived. **Done 28 Nov:** after the release
  (PROD 46203476578) the owner re-subscribed each device, Test Push arrived, and the signed-in `vapidPublicKey` no
  longer starts `BDIwlW` (owner's check, reported 28 Nov).

#### P0-5 The admin's zip export and Drive backup hold every account's records

- **Status:** Live since 2 Dec 2026 (PROD [46815378563](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46815378563)); waiting for the owner to look at one live export. **Owner:** Claude Code, then User.
- **Why open:** on the live site (`56ffcce`) `lib/storage/exportImport.ts` reads every table with no owner filter, so
  Export everything and Back up to Drive (admin only) hold the members' records, activity and error logs, invite
  tokens, push keys and password hashes, and Import gives every record it adds to the admin.
- **Fix:** `lib/storage/exportModels.ts` names the 38 models a zip carries, each filtered to the admin's own rows, and the
  22 left out with the reason. Import takes only rows of the account that made the zip, links them only to that
  account's records, and takes nothing from a left-out model. `check:exports` fails on a new model or a secret-looking
  column in neither list. Two older faults in the same file went with it: an export with files hung when one couldn't be
  read, and budgets came back without their categories. Import still isn't one transaction: if it stops halfway, running
  it again adds the rest. The zip and the Drive backup therefore no longer carry the Vault's tables, help tickets, logs,
  push keys, the calendar feed or anyone else's records; the daily encrypted database backup still covers every table.
- **Next:** Web stages, then the release; then one export on the live site looked at. The owner decides about the zips
  already in Drive (`sarvix-backup-*.zip`): they still hold everything. Nothing deletes them.
- **Depends on:** Release 1.
- **Done when:** a zip made with member records present holds none of them, in CI, and the live export is checked.
- **Evidence:** `check:exports` failed on the old code and passes now; four deliberate breakages each caught. The smoke
  cases (two members' records, planted zips of both versions) haven't run in CI yet.

### P1: Important security and reliability

#### P1-1 Content-Security-Policy enforced

- **Status:** Done, 28 Nov 2026, in the OWASP batch 1 release `fa10370` (together with the CSV and cross-site checks,
  not in a release of its own). `e2e/csp.spec.ts` loads each top-level page and fails CI on any violation: 16 pages
  clean in Web stages 46212593073 (the first run, 46211286032, caught Zod's eval probe, fixed with `lib/zod.ts`).
  Previews, OCR, uploads and maps were checked by reading their code (HEIC previews moved to `heic-to/csp`). After
  PROD 46227040293 the live `/login` sends `Content-Security-Policy` (not Report-Only), a cross-site POST to
  `/api/notes` gets the middleware's 403, and Monitor 46228060423 passed. **Owner:** Joint.
- **Why open:** the policy is sent as `Content-Security-Policy-Report-Only`, so it blocks nothing yet (control 04).
- **Where:** `apps/web/next.config.js` (the `CSP` string and header).
- **Next:** 1) Collect violations from every page: a Playwright pass in CI that records `securitypolicyviolation`
  events on the smoke-test pages, since DEV is dropped. 2) Fix what it reports. 3) Rename the header to
  `Content-Security-Policy` in a release of its own.
- **Depends on:** nothing.
- **Done when:** the live site sends the enforced header, CI's pages show no violations, and Monitor passes after the
  release.
- **Evidence:** `next.config.js` line 100 on 22 Nov; 22 Nov audit, control 04.

#### P1-2 Inline scripts under the policy (security finding 10)

- **Status:** Live since 2 Dec 2026 (PROD [46815378563](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46815378563)). A nonce per page load (`lib/csp.ts`, `src/middleware.ts`);
  every page now renders per request (before, `/login`, `/register`, `/recover` and the not-found page were
  prerendered), the offline page's script has its own file, and the crash page sets its colours after it's drawn.
  `check:csp` passes and catches five deliberate breakages. The browser tests haven't run in CI yet, so whether a page
  breaks isn't known. **Owner:** Claude Code.
- **Why open:** on the live site `script-src` allows `'unsafe-inline'` because Next's inline scripts and the palette boot script carry no
  nonce, so an injected inline script would still run once P1-1 is enforced.
- **Where:** `apps/web/next.config.js`, `apps/web/src/middleware.ts`, the palette boot script in `apps/web/src/app/layout.tsx`.
- **Next:** Web stages with `e2e/csp.spec.ts`, then Release 1. Styles keep `'unsafe-inline'` (Framer Motion).
- **Depends on:** P1-1.
- **Done when:** the enforced policy has no `'unsafe-inline'` in `script-src`, and CI's pages show no violations.
- **Evidence:** `docs/security.md` finding 10.

#### P1-3 Rate limits on search and logo lookups (security finding 17)

- **Status:** Live since 2 Dec 2026 (PROD [46815378563](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46815378563)). Per account, in five minutes / a day: search 200 / 3,000,
  logos 300 / 2,000, brand suggestions 200 / 1,000 (`lib/rateLimitCore.ts`), counted in `login_attempts`. The command
  palette says so on a 429; the merchant field keeps the app's own brand list. Finding 8 is accepted instead (the
  reason is in `docs/security.md`). The smoke cases haven't run in CI yet. **Owner:** Claude Code.
- **Why open:** on the live site a signed-in account can call `/api/search`, `/api/logos` and `/api/logos/search` without limit, using
  up Logo.dev's free 500,000 a month and the keyless sources' fair use. No private data is exposed.
- **Where:** `apps/web/src/app/api/search/route.ts`, `apps/web/src/app/api/logos/route.ts`,
  `apps/web/src/app/api/logos/search/route.ts`; the `loginAttempt` counter that `ownPasswordCheck` in `lib/storage/guard.ts` already uses.
- **Next:** Web stages, then Release 1.
- **Depends on:** nothing.
- **Done when:** repeated calls past the limit answer 429 in a CI check, and ordinary typing in the merchant field and
  Search never hits it.
- **Evidence:** none of the three routes mentions a limit (22 Nov); `docs/security.md` findings 8 and 17.

#### P1-4 Uploaded files checked by content, not only name

- **Status:** Live since 2 Dec 2026 (PROD [46815378563](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46815378563)); waiting for the owner's real upload. A PDF or picture whose first bytes say otherwise is refused
  (415) and deleted from Drive (`lib/fileContent.ts`, both upload routes). The multipart route's smoke cases haven't run
  in CI yet; the read-back from Drive can only be seen on the live site. **Owner:** Claude Code.
- **Why open:** on the live site a file's type comes from its name and the browser's claimed type (control 09). Files are served with
  `nosniff` and previews other than PDF are sandboxed, which limits the harm, but a renamed file is stored as what it
  claims.
- **Where:** `apps/web/src/app/api/files/uploads/` and its `finish` route, `apps/web/src/lib/storage/googleDrive.ts`,
  `apps/web/src/app/api/files/[id]/route.ts`.
- **Next:** Web stages, Release 1, then one real photo and one renamed file uploaded on the live site.
- **Depends on:** nothing.
- **Done when:** a check shows a renamed file is refused or served as a download only, and ordinary uploads still pass
  the storage API checks.
- **Evidence:** 22 Nov audit, control 09; no content check in the upload routes.

#### P1-5 Install scripts and the Vercel CLI in CI (security finding 14)

- **Status:** Done, 4 Dec 2026: PROD [47435144755](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47435144755) on `086ac1c` ran every install with `--ignore-scripts` and generated Prisma's client itself. **Owner:** Joint.
- **Evidence so far:** Web stages [47431117808 (in the OWASP run)](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47431117808) and [46819003411](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46819003411), the APK [46819038061](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46819038061): every install with `--ignore-scripts`, Prisma generated by each job that needs it.
- **Why open:** PROD's jobs run `npm ci` without secrets, but a package's install script could change files in
  `node_modules` that later steps run with secrets. The Vercel CLI's own dependencies carry known advisories.
- **Where:** `.github/workflows/prod.yml` (`npm ci` at lines 127 and 167), `apps/web/package.json` (`vercel`),
  `apps/web/audit-allowlist.json`.
- **Assessment (1 Dec 2026, nothing changed):** six packages have install scripts. `@prisma/engines` downloads the query
  engine and `@prisma/client` generates the client; `prisma generate`, which the build and the checks already run, does
  both. `prisma` only checks the Node version, `tesseract.js` prints a donation line, `esbuild` (dev) verifies a binary
  that npm already installed, and `fsevents` is macOS only. So `npm ci --ignore-scripts` in PROD's two install steps and
  in `stage-web.yml` should need no package allowed by name. Risk: an engine that isn't downloaded fails at `prisma
  generate` or `migrate`, before anything is promoted. Effort: three lines, proved by one Web stages run. It changes
  workflows, so it needs approval; **recommended** for the release after this one, not inside it.
- **Next:** the owner's approval, then the three lines.
- **Depends on:** the owner's approval for the workflow change.
- **Done when:** a PROD run passes with install scripts off or limited to named packages, and `check:deps` has no
  allowlisted Vercel advisory left.
- **Evidence:** `docs/security.md` finding 14; `prod.yml` on 22 Nov.
- **The CLI's own advisories (5 Dec 2026):** 38 in the dev tree, all under `vercel@63.1.2`; no Vercel release clears them (63.1.2: 35, 66.6.0: 37, 68.6.0: 36 in an isolated lockfile audit) and every fix is a new major inside the deploy tool. Assessed by data path in `docs/security.md` finding 14: low, accepted until 5 Jan 2027; upgrade the CLI in its own release once a version clears them.

#### P1-6 A full restore drill into a Neon branch

- **Status:** Deferred to public-launch preparation (owner, 2 Dec 2026; `PUBLIC-LAUNCH-ROADMAP.md`). **Owner:** Joint (a new Neon branch needs the owner's go-ahead).
- **Why open:** the restore test (P0-1) proves a backup restores into a throwaway Postgres. Nobody has restored one into
  a Neon branch and opened the app against it.
- **Where:** `docs/deploy.md` §5, `docs/launch-checklist.md` ("Restore a backup"), Neon (a new branch, never
  `production` or `dev`).
- **Assessment (1 Dec 2026, nothing run):** needs a new Neon branch (free, deleted afterwards), the backup passphrase
  typed by the owner on their own machine, and somewhere to open the app against it: a Vercel preview with that branch's
  URL, which must have Deployment Protection on first, since it would hold real records. Cost: none inside the free
  limits; about an hour of the owner's time. Risk: a copy of real data on a preview site, so the protection comes first
  and both are deleted the same day. **Recommended** once the old DEV site (section A) is closed.
  Since 2 Dec Preview deployments are suspended, so the drill checks the restored branch by queries instead (counts per
  table against production, the newest migration, a few records by id), with no site opened on it.
- **Next:** decrypt the newest dump with `BACKUP_PASSPHRASE`, restore it into a new branch, open the app against it,
  check a few records and files, then delete the branch.
- **Depends on:** P0-1.
- **Done when:** the drill's date and what was checked are written in `deploy.md` §5, and the checklist item is ticked.
- **Evidence:** launch checklist item unticked on 22 Nov.

#### P1-7 The phone app on a real Android device

- **Status:** Blocked, on a device or emulator. **Owner:** User (the phone), Joint (the checklist).
- **Why open:** phases A to F (role and session, secure session storage, live To-Do, My IDs, Files, biometric unlock)
  pass `flutter analyze` and 168 tests, but none has run on Android hardware. This machine has no emulator (Android
  cmdline-tools missing, licences not accepted). APK distribution is on hold until this passes.
- **Where:** `apps/mobile/`, the "Build Android APK" workflow, `docs/test-plan.md` (the Flutter rows).
- **Next:** build the APK from the workflow, install it, and run: the Solar icons and Metropolis 400/500/600 in Look
  around (Settings › Appearance › Icons: each of the six styles and three colour modes, light and dark; ADR 0030);
  sign-in as the admin and as a member (a member sees no To-Do, My IDs or Files); kill and relaunch (the session is restored after the site confirms it); sign out (the store
  is cleared); 5 minutes in the background, then the biometric lock; screenshots blocked on My IDs and Files; a To-Do
  change; opening an ID; downloading and previewing a file; airplane mode (the last figures stay with their time).
- **Depends on:** a phone or an emulator.
- **Done when:** every step above passes on a device and the result is recorded in `docs/test-plan.md`.
- **Evidence:** the 17 Nov Android check covered the earlier APK only (section C); debug APK builds on 22 Nov.

#### P1-8 Dependabot updates to the pinned actions

- **Status:** Done (approved 2 Dec 2026): checkout 7.0.1, setup-node 7.1.0, cache 6.1.0, upload-artifact 7.0.2, setup-java 6.3.0, every use pinned to its commit. Live 4 Dec 2026: PROD [47435144755](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47435144755) passed on them, and Dependabot closed #1, #2, #3, #5 and #6 when `main` had them. **Owner:** Joint.
- **Why open:** five pull requests are waiting: #1 `actions/cache` 4 to 6, #2 `actions/setup-node` 4 to 7,
  #3 `actions/checkout` 4 to 7, #5 `actions/upload-artifact` 4 to 7, #6 `actions/setup-java` 4 to 6.
- **Where:** `.github/workflows/`, `.github/dependabot.yml`.
- **Assessment (1 Dec 2026, nothing merged):** each keeps full commit SHAs in `prod.yml`, `stage-web.yml`, `backup.yml`
  and the others that pin; the unpinned `@v4` uses (`dev.yml`, `android-apk.yml`, `stage-flutter.yml`) move to a new
  major tag, still unpinned. The only check that ran on them is the secret scan, so nothing proves the new majors work
  here. checkout and setup-node 7 are in every job PROD depends on; upload-artifact 7 and cache 6 change artifact and
  cache formats; setup-java 6 is only the APK's. **Recommended order:** setup-java, then cache and upload-artifact, then
  setup-node and checkout, each with a Web stages run, and pinning the `@v` uses at the same time.
- **Next:** the owner's go-ahead for each.
- **Depends on:** nothing.
- **Done when:** no Dependabot pull request is open, and the workflows still pin full SHAs.
- **Evidence:** `gh pr list` on 22 Nov.

### P2: Enhancements, documentation and product decisions

#### P2-1 Bounded list endpoints (control 13)

- **Status:** Partially Implemented. **Owner:** Claude Code (after approval).
- **Why open:** many routes list an account's records with no row limit. With at most 15 accounts this is a growth risk
  (the 4.5 MB response limit, Neon compute), not a current one.
- **Where:** `apps/web/src/app/api/**/route.ts`.
- **Next:** list every route that calls `findMany` with its expected size, then add `take` and a cursor where a list can
  grow (transactions, files, notes, the error log), with a matching change in the web and Flutter clients.
- **Depends on:** nothing; a client change goes with each route.
- **Done when:** each list route has a stated upper bound, recorded in `docs/test-plan.md`, and the contract between the
  routes and both clients is checked (`contract-audit`).
- **Evidence:** on 22 Nov, 24 of the 47 route files that call `findMany` contained no `take` at all (a text search);
  the 22 Nov audit counted 38 of 47 files with an unbounded list. The per-route list will settle the number.

#### P2-2 Wealth for members: web and phone disagree

- **Status:** Pending (a decision). **Owner:** User decides, Claude Code applies it.
- **Why open:** on the web `/wealth` is the admin's (not in `MEMBER_ROUTES`); the phone shows members a Wealth screen
  built from their own Budget accounts. No data crosses accounts.
- **Where:** `apps/web/src/lib/admins.ts` (`MEMBER_ROUTES`), `apps/mobile/lib/shell/app_shell.dart` (`adminOnly`),
  `docs/app-flow.md` (open decisions), `docs/prd.md`.
- **Next:** the owner picks one: members get Wealth on both, or on neither. Then change the one app that differs, and
  update `prd.md` and `app-flow.md`.
- **Depends on:** the owner's decision.
- **Done when:** both apps match, and the open decision is gone from `app-flow.md`.
- **Evidence:** `docs/app-flow.md`, 22 Nov.

#### P2-3 The remaining low and informational security findings

- **Status:** Pending (fix or accept each). **Owner:** User decides, Claude Code fixes.
- **Why open:** findings 5 (`/account?drive=error&reason=` shows any text, escaped), 6 (deleting an account shows the
  raw server error, admin only), 7 (`users.dataOwnerId` still in the schema), 15 (anyone may write into the error log)
  and 16 (the error log's 204 and 429 answers tell a prober whether an error was logged) are open. Finding 14 is P1-5. Findings 19, 20 and 22 are informational, with nothing proposed.
- **Where:** `docs/security.md` (Open findings), and each finding's route.
- **Next:** the owner marks each fix or accept; accepted ones are written as accepted in `security.md`.
- **Depends on:** nothing.
- **Done when:** each of 5, 6, 7, 15 and 16 is fixed, with a check, or recorded as accepted.
- **Evidence:** `docs/security.md`, open findings dated 21 Nov.

#### P2-4 Launch checklist and backlog agree

- **Status:** Pending. **Owner:** User confirms, Claude Code edits.
- **Why open:** "Turn on the daily database backup" is unticked in `docs/launch-checklist.md`, but `backup.yml` passes
  daily (last 21 Nov). The other unticked items (admin password, Neon password, VAPID, restore) are P0-1 to P0-4 and
  P1-6, and are ticked only with their evidence.
- **Where:** `docs/launch-checklist.md`.
- **Next:** the owner confirms the backup reaches their Drive, then the item is ticked with the run as evidence.
- **Depends on:** nothing.
- **Done when:** every ticked item names its evidence, and no item is ticked that this backlog still holds open.
- **Evidence:** `gh run list --workflow backup.yml`, 22 Nov.

#### P2-5 Android release signing key

- **Status:** Deferred to public-launch preparation (owner, 2 Dec 2026; `PUBLIC-LAUNCH-ROADMAP.md`). **Owner:** Joint (the key is the owner's, held as GitHub secrets).
- **Why open:** each APK is signed with a debug key, so a new build won't install over the old one (uninstall first).
- **Where:** `apps/mobile/android/app/build.gradle.kts` (`signingConfigs.getByName("debug")`), the "Build Android APK"
  workflow.
- **Prepared (1 Dec 2026):** the build signs with a release key when `android/key.properties` exists, else with the debug
  key; what changing keys means for a phone is in `docs/deploy.md`.
- **Next:** the owner makes a release key; it goes in as GitHub secrets and the release build signs with it.
- **Depends on:** P1-7 (no distribution before the device test).
- **Done when:** two builds in a row install over each other on one phone.
- **Evidence:** `build.gradle.kts`, 22 Nov.

#### P2-6 `dev.yml` still uses `npx`

- **Status:** Pending. **Owner:** Claude Code (after approval).
- **Why open:** `npx prisma` and `npx --yes vercel@63.1.2` resolve dependencies at run time, outside the lockfile
  (`prod.yml` was fixed in security finding 13). DEV is disabled, so nothing runs it now.
- **Where:** `.github/workflows/dev.yml`.
- **Next:** use the exact devDependencies, as `prod.yml` does, before DEV is turned back on.
- **Depends on:** a decision to bring DEV back.
- **Done when:** `dev.yml` has no `npx` call.
- **Evidence:** `dev.yml`, 13 Nov.

#### P2-7 A push setting can stop the whole build

- **Status:** Pending. **Owner:** Claude Code (after approval).
- **Why open:** `lib/pushServer.ts` calls `webpush.setVapidDetails` when the module loads, which runs during `next build`
  ("Collecting page data"). PROD builds in GitHub with `vercel pull`, which gives Sensitive variables the text
  `[SENSITIVE]`, so a Sensitive or mistyped VAPID variable fails the release (PROD 46184693802, 46185773920,
  46187530105 attempt 1, 28 Nov). For the prototype the three VAPID variables are kept not Sensitive (owner's choice).
- **Where:** `apps/web/src/lib/pushServer.ts`, Vercel Production variables.
- **Next:** pass `vapidDetails` to each `sendNotification` call instead of setting them at load, and log a bad setting
  as "push off" rather than throwing; then `VAPID_PRIVATE_KEY` can be Sensitive again.
- **Depends on:** nothing.
- **Done when:** a build with the VAPID variables Sensitive passes, and Test Push still delivers.
- **Evidence:** the three PROD logs above.

#### P2-8 Quick Command on the phone

- **Status:** Pending (a future capability). **Owner:** Claude Code (after approval).
- **Why open:** Flutter Home showed a "Quick Command" pill that did nothing when tapped; it was hidden on 5 Dec 2026
  (Home redesign). The web's command palette (`components/palette/CommandPalette.tsx`) is React, so only its server
  half can be shared. The phone's drawer (☰) already searches pages.
- **Where:** `apps/mobile/lib/screens/home_screen.dart` (the hidden pill), `apps/mobile/lib/shell/phone_navigation.dart`
  (`ShortcutsDrawer`'s Search), `apps/web/src/app/api/search/route.ts` (record search, signed in only, rate limited).
- **Next:** one phone search for pages and the account's records: `ApiClient.search` calling `GET /api/search`, results
  grouped as the web shows them, opening a record's module; pages from the drawer's list. Then show the pill again,
  opening it. Look around has no records, so it searches pages only there.
- **Depends on:** nothing on the server (the route and its limits exist).
- **Done when:** the Home pill opens a search that finds pages and records, with widget tests and a `contract-audit` of
  `/api/search` against the Flutter client.
- **Evidence:** the 5 Dec 2026 Home review (design-review record, one open low finding about this pill).

#### P2-9 The phone sheet-drag browser test is flaky

- **Status:** Pending (a test, not the app). **Owner:** Claude Code (after approval).
- **Why open:** `e2e/phone.spec.ts` "the Log weight sheet closes when its handle is dragged down" failed its first try
  and passed on retry in Web stages [47615689936](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47615689936)
  (6 Dec 2026, the Solar release); the sheet stayed open after the drag. Playwright counts it flaky; the release gate
  passed because CI allows one retry.
- **Where:** `apps/web/e2e/phone.spec.ts:28`, `apps/web/src/components/ui/Sheet.tsx` (the drag).
- **Next:** read the trace of the failed try; most likely the drag starts before the sheet's entrance has settled, so
  wait for the open state (`data-state`) before dragging rather than raising timeouts.
- **Done when:** the test passes first time in five Web stages runs in a row.

#### P2-10 Glyphs Metropolis doesn't draw

- **Status:** Accepted (low), kept on record. **Owner:** none until it matters.
- **Why open:** Metropolis 11.000 has no rupee sign (₹) and no up and down triangles (▲ ▼), so those draw in the
  device's fallback font, which can look slightly different beside Metropolis text. The middle dot and bullet now draw in
  Metropolis. The app's money arrows are Solar icons, so they aren't affected.
- **Next:** only if it shows: a subset font for ₹ (open licence) or Solar icons in place of typed triangles.

#### P2-11 The web phone tab bar's icons aren't in module colours

- **Status:** Pending (low, the next release). **Owner:** Claude Code (after approval).
- **Why open:** DESIGN.md says places in the app take their module colour (Icon colour › Colorful). The laptop rail, the
  Menu grid and the Flutter tab bar do; the web's phone tab bar draws its icons without `module`, so they stay grey
  (Web stages 47617045174, the phone Vault screenshot).
- **Where:** `apps/web/src/components/Sidebar.tsx:402` (`<AppIcon name={icon} size={24} />`).
- **Next:** pass `module` there and check the selected tab's contrast on its pill, in light and dark.
- **Done when:** the phone tab bar matches the rail in all three colour modes, with a screenshot from Web stages.

### Brand Kit V3.2 logo check (6 Dec 2026)

- **Checked:** every brand image in both apps hashed against the kit zip; 42 already identical. Corrected from the kit's
  own files: the iOS app icons and the Flutter web icons (both were Flutter's default logo), the iPhone launch screens
  of the installed web app (showed the retired stag), the notification badge (a placeholder), and shared-link previews
  (none; then pointed at www.sarvix.com, fixed in a14c848). Retired stag files removed. Evidence:
  https://claude.ai/artifact/F9DWnrwm2WF13F9nMhbs3B
- **Owner to look at:** see "Vercel production domain" in the next section.
- **Exceptions kept:** the desktop `app.ico`/`app.icns` and 3D render aren't used (no desktop app); icons already on a
  home screen keep the old launch image until the app is added again. The native launch screens, the coral sign-in panel
  and the sign-in visual baselines were closed on 6 Dec (next section).

### Startup branding, motion concepts and domain check (6 Dec 2026, ADR 0031)

- **Done:** branded native launch screens on Android (12+ and older) and iOS, a seamless hand-over to Flutter's first
  screen (same mark, same place, measured on the emulator), the phone sign-in panel in Pearl Aurora teal (the web's
  `.sx-auth-hero`), and the sign-in visual test now waits for the rendered form under reduced motion. Previews:
  https://claude.ai/artifact/1czTzMoXKtwofMmZjxySzH and `docs/logo-motion/index.html`; in the app, Appearance › Startup
  motion (debug builds).
- **Found and fixed on the web (25bb823):** with the device's reduce-motion setting on, the sign-in and sign-up forms
  never appeared (the server rendered the entrance at opacity 0 and the browser dropped the animation). The new visual
  test caught it in Web stages 47703039430; the cards now use a MotionConfig like the dashboard's. Live since PROD
  [47711852198](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47711852198) (`15ce5ad`, a feature
  release; the first try, 47711316627, stopped at the Guard because the review record wasn't committed yet). Monitor
  47713482013 got one 503 from Neon waking (`database: unreachable`); the next, 47713589238, was all ok. Evidence page:
  https://claude.ai/artifact/WMTGAHFvANw6dFzp9oZL8j. APK built in 47703043091 (`f194050`, the mobile code released).
- **Brand Kit placement (7 Dec 2026, approved; live since PROD
  [48830076632](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/48830076632), `f47ba7f`, Monitor
  48832864585 ok; live manifest background `#FFFFFF`, live badge identical to the repository's):** the web manifest's
  `background_color` is the kit's `#FFFFFF`; the notification badge is the kit's Android monochrome layer in white
  (cleaner than the trace-derived white variant); the Flutter web build's template name, colours and apple-touch icon
  are SARVIX's; the Flutter licences page shows the mark. The kit files not shown yet (stacked lockups, monochrome and
  flat variants, traced SVG, 3D concept, desktop icons) are kept in `docs/brand/v3.2/` with `INDEX.md` saying what each
  suits; nothing forced in where it would lower quality or redesign a screen.
- **Last stag remnants removed (11 Dec 2026, owner: "fix from all places and push to prod"; live since PROD
  [48852518543](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/48852518543), `1b46459`, Monitor
  48855297725 ok; APK 48852626368 built from `1b46459`):** the public sarvix-app page shows the kit's hidden-S mark
  (pushed as `87fb7f0`, live file SHA1 `06e365f8…` = the kit's `02-png/logo-transparent-512.png`) with updated alt
  text and trademark wording; the web startup dots use `--brand-orange` (no `#ff6a13` in the live CSS); dead stag
  animation rules gone; `SarvixStag` is `SarvixMark`. Checked first: 29 logo images byte-identical to the kit, 28 resizes
  within 1/255 per pixel, the rest generated from the kit mark. Only ADRs and this file's history still say "stag".
- **Owner to decide:** which concept becomes the startup animation (recommended: Precision Assembly, ADR 0031). Until
  then the approved startup is unchanged: the static launch screen on the phone, `AppSplash` on the web.
- **Vercel production domain (owner, report only):** the app's own configuration is right (sign-in callbacks, the Drive
  redirect, Open Graph and Twitter images, the manifest and PROD's promote check all use
  `https://sarvam-maya-core.vercel.app`; no code names another domain). Vercel's project production-domain setting still
  names `www.sarvix.com`: that host resolves to servers outside Vercel (195.35.60.202, 191.101.104.192) and redirects to
  `sarvix.com`, another site. Next.js only used it as the Open Graph fallback, fixed in a14c848. If it is listed under
  the project's Settings › Domains, removing it is the owner's call (no purchase, no other domain).
- **iOS:** the launch screen files (`LaunchScreen.storyboard`, `LaunchImage`, `LaunchBackground`) were written by hand
  and can't be built or seen here (no Mac); check them on the first iPhone build (P1-7).
- **Not seen on hardware:** no physical Android phone or iPhone was available on 6 Dec; emulator only (P1-7).

### Approved icon exceptions and audit findings (6 Dec 2026, ADR 0030)

- **Not interface icons, by design:** logos and wordmarks, the launcher icon and splash, category pictures, charts, the
  progress ring, illustrations and artwork (module tiles, the mascot, the realm map, the wallet and card art), the
  animated Files controls (bin lid, download arrow), emoji and OS or browser controls. The web list, with a reason for
  each file, is `SVG_EXCEPTIONS` in `apps/web/scripts/check-icons.mjs`.
- **Mask fallbacks:** the magnifier in Line duotone draws Solar's Linear one, and QR payment uses Solar's scanner
  (masked SVGs don't draw reliably from a sprite or in flutter_svg); the generator refuses any other masked drawing.
- **Visual baselines:** Membership, Planned and the phone Menu grid baselines predate Solar; the icons change under 1%
  of their pixels, so they pass; refresh them with the next visual change on those pages.
- **Visual review page (6 Dec 2026):** https://claude.ai/artifact/ToYcsweASR9Nhs4cfpCMF6 (phone renders, six styles by three
  colour modes in light and dark, and CI's web screenshots).
- **Production audit (88/100) left open:** the phone app on a device (P1-7) and the flaky sheet test (P2-9). Code
  review: 8 of 10 findings fixed, 2 needed no change (recorded in `.claude/review-log/`). The emulator check is done
  (6 Dec, a debug build installed with `adb install -r`, app data kept): Look around › Settings › Appearance › Icons
  switched through all six styles and three colour modes, then back to Bold duotone and Colorful.

### Done: evidence kept from the 22 Nov audits

- **The five planning documents** (commit `0926144`): product requirements in `docs/prd.md`, with acceptance in
  `docs/test-plan.md`; technical requirements indexed in `docs/README.md` rather than duplicated; application flow
  created as `docs/app-flow.md`; UI and design in `DESIGN.md` and ADR 0024; backend schema in `schema.prisma`, with
  "Schema at a glance" added to `docs/data-storage.md`. The one contradiction found is P2-2.
- **Controls implemented, with evidence:** 02 authentication and authorisation (every API route guarded; the public
  entry points have their own checks), 03 no raw SQL, 05 bcrypt with a dummy comparison, 06 NextAuth's CSRF token and
  SameSite=Lax, 08 data isolation (`support-smoke.mjs`, two users, in CI), 10 a 30-day JWT re-read on every request,
  11 schema (56 models, cascades), 12 indexes (63), 14 a scrubbed and bounded error log, 15 Monitor every 6 hours,
  17 tests (Playwright desktop, phone, a11y and screens; `check:all` 49 checks; Flutter 168 tests), 18 release
  separation (manual PROD Guard, throwaway CI database), 20 a review log enforced in CI. Control 19 is in place apart
  from P1-5 and P1-8. The partial controls are 01 (P0-2 to P0-4), 04 (P1-1, P1-2), 07 (P1-3), 09 (P1-4), 13 (P2-1)
  and 16 (P0-1, P1-6).
- **Security fixes:** findings 1, 2, 3, 4, 9, 11, 12 and 13 (7 Nov), 18 (14 Nov) and 21 (21 Nov), in
  `docs/security.md`.
- **Releases:** PROD runs [44966649513](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/44966649513)
  (`d3c5206`) and [44969630762](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/44969630762)
  (`67f2fb6`) on 22 Nov; the live build is `67f2fb6`. Commits `0926144` and `8f0bddd` are documentation only and
  aren't deployed.

## B. After the UI work

| Item | Status | Last checked | Notes |
|---|---|---|---|
| Vault release 2a, the move | live; move not confirmed | 22 Nov 2026 | Commit 27aa9f7 is on `main` and in the live build `67f2fb6`. Whether the owner has run the move isn't known. Next: run it (checklist below), then 2b. |
| Vault release 2b | planned | 13 Nov 2026 | Imports sealed in the browser, the server refusing format 1, the zero-knowledge wording in the docs, then delete the plaintext export kept for the move. |
| Reminders: Web Push only, or a Telegram bot too | not started | 13 Nov 2026 | A decision. Not WhatsApp or OpenWA. |
| Retire the Flutter app | dropped | 17 Nov 2026 | Not retiring: the owner's choice on 17 Nov is the Flutter app for Android and the installed web app (PWA) for iPhone. `/api/storage/drive/ticket` stays for it. |
| Android app: next improvements | mostly done | 22 Nov 2026 | Of the four proposed on 17 Nov: staying signed in (phase B, `flutter_secure_storage`), the 401 handling (phase A) and five tabs plus More are built; the release signing key is P2-5. None is device-tested yet (P1-7). |
| Category icon packs | live: Classic plus six open-licence packs | 28 Nov 2026 | Released in `cf8cefe` (PROD 46208740564). 146 of 277 categories have emoji in each open pack; the rest keep Classic. The five Flaticon packs wait for the owner's download (`docs/category-icon-packs.md`). |
| Mobile PWA blur | resolved | 28 Nov 2026 | After release `cb6c8bb` (PROD 46203476578), which carried the top-edge clearance (`--sx-safe-top`, `docs/ios-top-edge.md`), the owner checked the installed app on iPhone and found the title row sharp and no blur (reported 28 Nov). |
| Freepik pictures | in use as the fallback | 28 Nov 2026 | Sarvix's category pictures (`apps/mobile/README.md`), replaced pack by pack as packs are installed (row above). |
| Architecture pass (optional) | not started | 13 Nov 2026 | An improve-codebase-architecture review. |

### Running the move (2a), once it's live

1. Use a laptop on a steady connection, signed in as the admin, with one vault tab. Don't run key rotation at the same time.
2. Open the Vault and unlock it. The card "Move N entries to your browser's key" shows only while older entries remain;
   note N, and two or three of those entries to check afterwards.
3. Export first: **Export a backup**, **Encrypted backup**, a passphrase, download. Check the file isn't empty and keep
   the passphrase apart from it.
4. Tick that the backup is done, enter the master password and press **Move N entries**. Keep the tab open until it
   finishes. Five wrong master passwords lock the vault for 5 minutes.
5. The result: "each one opens to the same secret" means done. "Changed during the move": run it again. "Couldn't be
   opened with the server's key": those entries are untouched; report them and don't delete them. "Didn't check out":
   stop, don't edit those entries, restore them from the export. "The move stopped": what was moved is safe; run it again.
6. Reload: the card is gone. Show and copy the passwords of the entries noted in step 2, check their notes and address,
   lock, unlock and check again, on the phone too.
7. Keep the export until 2b is done, then delete it.

## C. Part of the UI work

These move into the UI plan.

| Item | Status | Last checked | Notes |
|---|---|---|---|
| Phone test checklist on iPhone and Android | Android done | 17 Nov 2026 | Android (the Flutter APK from run 44141937759, on the owner's phone, 17 Nov): the Sarvix icon and name, a wrong password stays on sign-in with its reason, the real sign-in shows live data, back goes to Home then leaves, Sign out under Appearance, sample data. iPhone (the installed web app) still to do, including the update prompt and alerts after Add to Home Screen. The phases built since are P1-7. |
| The remaining ~25 dialogs as phone sheets | not started | 13 Nov 2026 | `components/ui/Sheet.tsx` is the pattern. |
| The remaining phone and money-display Lows | not started | 13 Nov 2026 | |
| Space backgrounds and the dashboard intro | not started | 13 Nov 2026 | Canvas 2D. |
