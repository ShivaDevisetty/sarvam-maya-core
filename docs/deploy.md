# Deploying sarvam-maya-core

Production is **Vercel Hobby** (the app) + **Neon** (Postgres) + **Google Drive** (files) + **Native Vault** (passwords). All free for personal, non-commercial use, no card needed. Why: [ADR 0005](adr/0005-hosted-on-vercel-neon-drive.md). Keep this file in step with any change to services, env vars, data locations or limits.

Nothing runs locally: DEV and PROD are both on Vercel and Neon (section 3a).

## 1. Neon (database)

1. Create a project at neon.com: **Postgres 16** (the planned backup uses version 16 tools), region **AWS US East (N. Virginia)**, the same place as Vercel's `iad1` (set in `apps/web/vercel.json`).
2. From **Connect**, copy two strings:
   - **Pooled** (host contains `-pooler`): add `&pgbouncer=true&connect_timeout=15` → `DATABASE_URL`
   - **Direct** (unpooled) → `DIRECT_URL`
3. First setup only: build the schema and the admin account (PowerShell, in `apps/web/`):
   ```powershell
   $env:DATABASE_URL = "<pooled>"; $env:DIRECT_URL = "<direct>"
   npx prisma migrate deploy
   $env:SEED_ADMIN_PASSWORD = "<12+ chars>"
   npx prisma db seed
   ```
   The seed refuses to put the `changeme-*` placeholders into a database that isn't local. After that, the pipelines apply schema changes.

Neon's free plan pauses the database after 5 minutes idle, so the first request after a quiet spell takes a moment longer. Its allowances (neon.com/docs/introduction/plans, checked 10 November 2026): 1 GB of storage per project, 100 compute-hours a month, 6 hours of restore history and 10 branches. Settings › System Telemetry shows how much of the 1 GB the database uses.

## 2. Google Drive (files)

1. console.cloud.google.com → new project → **APIs & Services → Library** → enable **Google Drive API**.
2. **OAuth consent screen**: External, your app name and email; add the scope `.../auth/drive.file`. Then set **Publishing status: In production**. Left in *Testing*, Google expires the refresh token after 7 days and Drive silently stops working. `drive.file` is not a sensitive scope, so no review should be needed; Google may still show an "unverified app" warning on first consent.
3. **Credentials → Create OAuth client ID → Web application**. Authorized redirect URIs:
   - `https://<project>.vercel.app/api/storage/drive/callback`
   - `https://sarvam-maya-core-dev.vercel.app/api/storage/drive/callback` (DEV site, optional)
4. Copy the client ID and secret → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

This one OAuth client serves every account, so keep the consent screen **In production**. Each account then connects its **own** Google Drive ([ADR 0011](adr/0011-each-account-its-own-drive.md)):
- **The admin:** Settings → Data & Storage → Connect Google Drive.
- **A member:** Account → Your Google Drive.
- **The phone app:** Appearance → Personal Cloud Storage. It opens the browser and comes back through `sarvixcore://oauth/callback`; that link isn't a redirect URI, so it isn't listed in Google's settings.

The app makes a `sarvam-maya-core` folder with `Files` and `Banking` (Net Worth documents) inside that account's Drive, and only ever sees what it created there. The admin's **Back up to Drive** (the last card on the laptop rail, `/api/storage/backup`) saves Export everything's zip, without files and with the admin's own records only, as `sarvix-backup-<date>.zip` straight in that folder; nothing deletes old ones, so remove them in Drive when they pile up. Until an account connects its Drive, its uploads on Vercel are refused with `STORAGE_NOT_CONFIGURED` (there is no disk, and the host stores no one's files).

## 3. Vercel (the app)

1. vercel.com → **Add New → Project** → import `ShivaDevisetty/sarvam-maya-core` (a personal-account repo; Hobby can't deploy repos owned by an organization). If Vercel says to "add a Login Connection" first, connect GitHub under **Account Settings → Authentication**; until then pushes don't redeploy.
2. **Root Directory: `apps/web`**. Framework: Next.js (detected). Build command stays `npm run build` (it runs `prisma generate` first, since Vercel caches `node_modules`).
3. **Environment Variables** (Production; Preview for the DEV site, section 3a):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL`, `DIRECT_URL` | from Neon (step 1) |
   | `NEXTAUTH_URL` | `https://<project>.vercel.app` |
   | `NEXTAUTH_SECRET` | `openssl rand -base64 32` |
   | `FIELD_ENCRYPTION_KEY` | `openssl rand -base64 32` (production refuses anything else: the health check fails and Drive can't be connected); keep a copy outside Vercel and the database. To change it, see section 3c |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from step 2 |
   | `CRON_SECRET` | `openssl rand -hex 32` |
   | `NOMINATIM_USER_AGENT` | `sarvam-maya-core (you@example.com)` |
   | `LOGO_DEV_SECRET_KEY` | optional: Logo.dev's secret key (`sk_…`), for brand suggestions while typing (`/api/logos/search`, ADR 0016); server-only. Without it, suggestions come from the app's brand list and Clearbit |
   | `NEXT_LOGO_DEV_TOKEN` | optional: a free key from logo.dev (500,000 logos a month), for brand logos (ADR 0016); server-only, so never `NEXT_PUBLIC_`. Without it, logos come from the four keyless sources that follow Logo.dev |

4. Deploy the first time from Vercel. After that the live site changes only through the PROD pipeline (section 3a): `apps/web/vercel.json` turns off Vercel's automatic deploys for every branch.
5. The one daily cron (`apps/web/vercel.json`, 08:00 UTC, give or take an hour on Hobby) calls `/api/cron/daily-runner` with `Authorization: Bearer <CRON_SECRET>`. It runs four jobs in order (`lib/cron.ts`): renewal push notices, Auto Pay (Settings › Modules › Cashflow: for accounts that turned it on, records due scheduled bills and subscriptions as Cashflow expenses and moves them on; each item once, audit row `cron.autopay`), My IDs expiry alerts (Settings › Notifications: for admins who turned them on, one push alert per document a week before its expiry date, once per expiry date via `identity_records.expiryAlertedFor`; audit row `cron.idexpiry`), then the cleanup that empties files trashed longer than the Trash setting (each from its owner's own Drive) drops old failed-login rows and deletes error-log rows not seen for 30 days (`lib/errorLog.ts`). Without `CRON_SECRET` the route refuses everyone. Each job leaves an audit row on every run, and Settings › System Telemetry shows when each last ran (in red after 36 hours; Vercel runs crons on production only, so DEV always shows "Hasn't run yet").
6. **Monitor** (`.github/workflows/monitor.yml`, every 6 hours from `main`): loads `/login`, then `/api/cron/health` with the same bearer secret, which answers 503 if Neon doesn't, either cron job hasn't run in 36 hours, `ADMIN_RECOVERY_KEY` is missing, or `FIELD_ENCRYPTION_KEY` is missing (its `encryptionKey` field also says `derived` when the key is set but isn't 32 bytes of base64; that still passes). The run fails with a named reason for each. A failed run is the alert: GitHub emails whoever last changed the workflow's schedule. Add the repository secret `CRON_SECRET` (GitHub → Settings → Secrets and variables → Actions), the same value as Vercel's Production `CRON_SECRET`; without it, the run fails and says so. Costs about 120 of the 2,000 free private-repo minutes a month and four Neon wake-ups a day.
7. **Cashflow reminders** (`.github/workflows/reminders.yml`, every hour from 17:00 to 23:00 India time, from `main`): calls `/api/cron/reminders` with the same bearer `CRON_SECRET`, which sends the transaction reminder (Settings › Notifications › Cashflow; `lib/txReminder.ts`) to accounts whose chosen hour (India time) has come, once a day each, to the browsers they registered for push, and To-Do reminders (Settings › Notifications › Other modules): each open task whose reminder time passed in the last two hours, once per reminder time (`tasks.reminderPushedAt`). Vercel Hobby runs its own cron once a day, so the hourly evening runs are on GitHub. GitHub may start a run 5-30 minutes late; a late run still sends that evening's reminder. Each run leaves a `cron.reminders` audit row. Costs about 210 of the 2,000 free private-repo minutes a month and up to seven Neon wake-ups an evening. Without the GitHub secret the run fails and says so.
8. **Secret scan** (`.github/workflows/secrets.yml`, on every push, and by hand for the whole history): Gitleaks 8.30.1, pinned and checked against its SHA-256, scans the pushed commits; a new secret fails the run (redacted in the log, no report uploaded). Reviewed matches that aren't this app's secrets are listed by fingerprint in `.gitleaksignore`. Free, under a minute a run.

## 3a. DEV and PROD (ADR 0009)

| | DEV | PROD |
|---|---|---|
| Where | https://sarvam-maya-core-dev.vercel.app (a Vercel preview). Vercel's automatic deploys are off (`git.deploymentEnabled: false` in `apps/web/vercel.json`, because each preview uses up free function storage), so the DEV pipeline deploys it and keeps the newest three | https://sarvam-maya-core.vercel.app |
| Database | Neon branch `dev` | Neon branch `production` |
| Pipeline | **DEV pipeline** (`.github/workflows/dev.yml`): on every push to the branch and on pull requests | **PROD pipeline** (`.github/workflows/prod.yml`): by hand only, from `main`. Created **stopped** (disabled) |
| Stages | Changes → Web: Checks → Build & test → Flutter (when `apps/mobile/` changes) → DEV: migrate the Neon `dev` branch, deploy | Guard (main, typed "deploy", every change reviewed, no unapproved data-losing migration) → Web: Checks → Build & test → the production deployment built and uploaded staged (not on the domain) → Release: a read-only check that no account has `dataOwnerId` set (`apps/web/scripts/check-no-shared-data.sql`), a Neon restore point (`prod-pre-migrate-<run id>`), migrate Neon, promote it (no rebuild). Each step waits for the one before; if one fails, the staged deployment is deleted and Neon is untouched. About 8 minutes |
| GitHub environment | DEV | PROD (accepts only `main`) |

**Set up DEV** (once):

1. **Neon:** Branches → New branch `dev` from `production`, Auto-delete **Never**, **Branch schema only**, so no live data is copied. On that branch, Databases → New database `sarvam_dev`: the copied schema has tables but no migration history, so `prisma migrate deploy` would fail on it, while an empty database migrates from the start. Copy that database's pooled and direct strings. Neon's free plan allows this branch, and it shares the project's monthly compute with production.
2. **Vercel:** Settings → Environment Variables, for **Preview** only: `DATABASE_URL`, `DIRECT_URL` (the `dev` branch), `NEXTAUTH_URL` = `https://sarvam-maya-core-dev.vercel.app`, and new values for `NEXTAUTH_SECRET`, `FIELD_ENCRYPTION_KEY` and `CRON_SECRET`. Turn **Sensitive** off for the first three: the pipeline gets only a placeholder for a Sensitive value, and Vercel can't change it afterwards, so a wrong one has to be removed and added again.
3. **GitHub:** Settings → Secrets and variables → Actions → Variables → add `PROD_DB_ENDPOINT`: the `ep-...` part of production's Neon host, which lets `dev-db-guard.mjs` refuse it. Then Settings → Environments → **DEV** → add secrets `DATABASE_URL`, `DIRECT_URL` (the `dev` branch), `VERCEL_TOKEN`, and `SEED_ADMIN_PASSWORD` (12+ characters, only for DEV: the test login, never the live one). `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are already set as DEV variables.
4. **Vercel:** Settings → Deployment Protection → turn off Vercel Authentication. The pipeline's last step loads the DEV site, and it can't get past that sign-in.
5. **First run:** Actions → **DEV pipeline** → **Run workflow** on `feat/sarvam-maya-core`. A run by hand also seeds the admin; pushes only migrate and deploy.

Until these are done, the DEV pipeline still runs its checks and says DEV isn't set up.

**Start PROD** (when you want to go live): GitHub → Settings → Environments → **PROD** → add secrets `DATABASE_URL`,
`DIRECT_URL` (Neon `production`) and `VERCEL_TOKEN` (Vercel → Account Settings → Tokens). Then Actions → **PROD pipeline** →
**Enable workflow**, and **Run workflow** on `main`, typing `deploy`. `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are already
set as PROD variables.

**Ship a change:** push to `feat/sarvam-maya-core` → the DEV pipeline passes and deploys the DEV site → check it there →
move `main` to the same commit → run the PROD pipeline. PROD refuses a commit with no passing DEV run.

**DEV and Preview suspended for the prototype phase** (owner, 2 Dec 2026; PROD only since 2026-11-07): there is no DEV
site and no Preview deployment. The DEV pipeline stays disabled, Vercel's Git deployments stay off, and the old Preview
URLs stay behind Vercel Authentication (Vercel → Settings → Deployment Protection → Vercel Authentication, Standard
Protection). PROD doesn't need any of them: its staged build is a production deployment reached only through Vercel's
API, and every release runs through PROD's own gates. Kept for later, unchanged: `dev.yml`, its GitHub environment and
secrets, Vercel's Preview variables and the Neon `dev` branch. The isolated CI runs keep going on throwaway databases (Web
stages, Flutter stage, Secret scan, OWASP scan). DEV comes back only when public-product development begins, with the
owner's approval: remove the Release job's "Keep Preview deployments behind Vercel Authentication" step from `prod.yml`
(it turns the protection back on at every release and fails when the old DEV site answers), turn Vercel Authentication
off (Set up DEV, step 4), then enable the workflow.

**Releasing:** Actions → **PROD pipeline** → Run workflow on `main`, type `deploy`. Leave **approve_destructive** empty unless
a new migration deletes data on purpose (DELETE, TRUNCATE, DROP TABLE, dropping a column); then enter its folder name, and
the Guard lets that one through and lists it on the run's summary. The Release job needs the GitHub secret
**`NEON_API_KEY`** (Neon console → Account settings → API keys; in the PROD environment or the repository) to make the
restore point; without it nothing is migrated. `NEON_PROJECT_ID` is a variable you can override, and defaults to the
project in `.mcp.json`.

**Pause DEV** (paused since 2026-11-05): Actions → DEV pipeline → ⋯ → Disable workflow (`gh workflow disable dev.yml`). Pushes then
run nothing, and PROD's own Checks and Build & test are the only gate. Enable it again to resume, which brings back the
DEV-run requirement.

**What keeps them apart:** Vercel's Preview variables and GitHub's DEV secrets hold only the `dev` branch's strings; keep them
scoped to Preview, not All Environments, and don't mark them Sensitive, or the guard can't read what `vercel pull` returns.
`dev-db-guard.mjs` stops the run if either place points at production. A pull request runs every check but isn't deployed: there
is one DEV site and one `dev` branch, and each deployment uses up Vercel's free function storage.

**Security audit, by hand (`.github/workflows/security-audit.yml`, "OWASP compliance scan").** GitHub > Actions >
OWASP compliance scan > Run workflow > choose the branch and the depth. *Quick* (about 5 minutes): npm advisories, every
logic check and a Flutter dependency report. *Full* (about 25 minutes): Quick plus Web stages on a throwaway Postgres,
with the cross-account, cross-site and Content-Security-Policy checks. It deploys nothing and uses no production
secret, and PROD never calls it. Before a release that changes the Vault, My IDs, sign-in or access control, run
*Full* on the exact commit to be released: fast-forward `main` to it first (pushing `main` changes nothing live), run
the audit on `main`, then PROD. GitHub only offers the workflow once it is on `main`. What it maps to:
[security.md › OWASP coverage](security.md#owasp-coverage-chapter-level-28-nov-2026).

**Middleware on the API (since 28 Nov 2026).** `middleware.ts` now runs on `/api` requests too, to refuse cross-site
changes (`lib/originGuard.ts`): one small Edge Middleware invocation per API call, the app's polling included. That
counts against Vercel Hobby's monthly Edge Middleware allowance; at this app's size (one admin, at most 14 members)
it stays far inside it. If the allowance ever matters, narrow the matcher in `middleware.ts`.

## 3a-1. Home-screen app

`app/manifest.ts` and `public/sw.js` make the site installable (ADR 0015): from Chrome on Android (an install banner, and a card on Account) and from Safari on iPhone (Share, then Add to Home Screen; a one-time hint explains it). The service worker stores only `offline.html`, the manifest and icons, the list in `SHELL_ASSETS` (`src/lib/pwa.ts`; `check:pwa` keeps `sw.js` to it). It never stores pages or API data, and signing out empties its cache.

- **Releases reach installed apps by themselves.** Each build registers `/sw.js?v=<commit>` (`NEXT_PUBLIC_BUILD_ID`, set in `next.config.js` from Vercel's or GitHub's commit). An open app shows "New version available, tap to refresh" the next time it comes to the front. `/sw.js` is served `no-store` (`next.config.js` headers), so nothing extra is needed in Vercel.
- **iPhone launch screens** are static files in `public/splash/`. A new screen size: add it to `src/data/splash-devices.json` and run `node scripts/make-splash.mjs` in `apps/web`, then commit the images.
- **Alerts on iPhone** work only once the app is installed (iOS 16.4 or later); on Android they also work in the browser.

**The Android app (Flutter, `apps/mobile`)** isn't released by PROD: you install it on a phone yourself. GitHub builds it: **Actions › Build Android APK › Run workflow** (`.github/workflows/android-apk.yml`; manual only, about 10 minutes, free Actions minutes). Then, on the phone, signed in to GitHub in the browser: open the run, download **sarvix-apk** (a zip, kept 14 days), open it in Files, tap `app-release.apk`, allow installs from Files once, and choose **Install anyway** if Play Protect asks. Each run signs with its own debug key, so uninstall the old app before installing one from another run.

**A release signing key for the Android app (prepared, not in use; P2-5).** `android/app/build.gradle.kts` signs with a release key when `apps/mobile/android/key.properties` exists (git ignores it and any `.jks`), and with the debug key otherwise. The owner makes the key (`keytool -genkey -v -keystore sarvix.jks -keyalg RSA -keysize 4096 -validity 10000 -alias sarvix`) and keeps the file and its passwords: nobody else can make updates without it, and a lost key can't be replaced. Using it in the workflow needs the owner's approval: the keystore as a base64 GitHub secret with its three passwords, written to a file only for the build step. **Changing keys means uninstalling once:** Android refuses an update signed by another key. Uninstalling removes what's only on that phone: the kept sign-in, the app's colours and sidebar order, and the unlock setting. Records, files and categories are on the site and come back after signing in. After that, every build installs over the last.

**Kill switch: turning the service worker off.** Use it when installed apps or browsers are stuck because of the service worker itself: a page that keeps showing the offline screen while the site is up, an update that never arrives even after "Tap to refresh", or a worker serving something it shouldn't. It isn't for ordinary bugs in pages, which a normal release fixes, since pages always come from the network.

1. In `apps/web`: `cp scripts/sw-kill.js public/sw.js`, and in `src/lib/pwa.ts` set `SW_ENABLED = false`. `npm run check:pwa` passes only when both are done.
2. Record a review, commit, push `main` and run PROD as usual.
3. Each browser fetches `/sw.js` on its own (it's served `no-store`), even if the app's pages are broken. The kill version deletes every cache the site made and unregisters itself, and pages stop registering a worker. Nothing reloads; the next page load runs without one. Allow a day or so for phones that are rarely opened.
4. Once the cause is fixed, bring the worker back in a later release: restore `public/sw.js` from git (`git checkout <last good commit> -- apps/web/public/sw.js`), set `SW_ENABLED = true`, and release. Installed apps keep working throughout; only the offline page and the update prompt are missing while it's off.

## 3b. Optional services

Both are free, and the app works without them.

**Cloudflare R2 (read-only, older files).** Nothing is uploaded to R2 any more ([ADR 0012](adr/0012-native-vault-and-own-storage.md)):
- Every account's files, Fitness reports included, go to its own Google Drive.
- Receipt scans are read in the browser and never stored.

Keep `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET_NAME` on Vercel only while you want two things:
- Fitness documents uploaded before 2026-11-06 to stay readable (`/api/fitness/documents/[id]` signs a short-lived download link for the owner).
- Deleting an account to also remove its old R2 files.

**Web push (bill alerts).** Run `npx web-push generate-vapid-keys`, then set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (`mailto:you@example.com`) on Vercel. Without them push stays off. `/api/cron/recurring` sends alerts once a day, and the in-app bell works either way. The bell checks every 15 minutes, only while its tab is visible, so Neon can sleep.

## 3c. Roll back, and change the encryption key

**Rolling back past ADR 0027** (`account_reconciliation_events`): nothing to undo first. Older code ignores the table;
a period reopened while it runs is deleted as before and isn't in the history. Only undoing the migration itself loses
anything (`DROP TABLE account_reconciliation_events`: the events, nothing else), and it needs the owner's approval.
If the migration itself fails in a PROD run (its 5-second lock bound runs out, say), it was one transaction, so none of
it stays, and the Release job stops before promoting. Prisma records it as failed; with the owner's approval run
`npx prisma migrate resolve --rolled-back 20261201220000_reconciliation_history` against production, then run PROD again.

**Before rolling back past ADR 0026** (releases before December 2026): code from before it can't read an account or
transaction kept in CAD, GBP, AUD or MXN, so Cashflow fails for whoever has one. Check first, read-only, on Neon:
`SELECT currency, count(*) FROM expense_accounts GROUP BY 1;`. If any row uses one of the four, fix forward instead.
Restoring the database to the release's restore point also works, but loses everything saved since.

**Roll back the app** (a bad release, no database change): Vercel → the project → Production Deployment → **Instant
Rollback** → pick the previous deployment → Confirm. It takes seconds and keeps the environment variables of that
deployment. On Hobby only the deployment just before the current one can be chosen. Afterwards Vercel stops pointing
the domain at new deployments until you undo it: the next PROD run's promote does that, or Vercel → **Undo Rollback**.

**Roll back the database** (a migration went wrong): every release makes the Neon branch `prod-pre-migrate-<run id>`
right before migrating, and keeps the newest three.

1. Roll the app back first (above), so nothing writes to the database while it's restored.
2. Neon console → Branches → `production` → **Restore** → **From another branch** → choose `prod-pre-migrate-<run id>` of the
   run that went wrong (its run id is in the PROD run's URL) → keep **latest data (head)** → Restore. The connection string
   doesn't change, so Vercel needs nothing new. Neon keeps the replaced data as `production_old_<time>`, which can't be
   deleted and uses one of the Free plan's 10 branches: delete older `prod-pre-migrate-*` branches if you run short.
3. Anything written between that release and the restore is in `production_old_<time>`, not in production.
4. Fix the migration, then release again through PROD.

Restoring overwrites production completely; it doesn't merge. If only a few rows went wrong, copy them back from the
restore point with the SQL Editor instead. Within the last 6 hours (the Free plan's history), Restore → **From this
branch's history** at a time just before the release works too.

**Change the encryption key** (needed if the health check says `encryptionKey` is `derived`, or the key ever leaks).
`FIELD_ENCRYPTION_KEY` seals Drive connections, the locked Banking numbers and Vault passwords; all of them are re-sealed,
none is lost:

1. Make a new key: `openssl rand -base64 32`. Save the new and the old one in your password manager; backups and exports
   made before the change need the old key.
2. Vercel Production and GitHub secrets: `FIELD_ENCRYPTION_KEY_PREVIOUS` = the old value, `FIELD_ENCRYPTION_KEY` = the new one.
3. Run the PROD pipeline, so the live app reads both keys (new values are sealed with the new key from then on).
4. Actions → **Change the encryption key** → Run workflow, mode **dry-run**: it counts, per column, the values that open with
   the new key, the old one, or neither. "Neither" must be 0.
5. Run it again with mode **apply** and type `rotate`: a restore point (`prod-pre-rotate-<run id>`), then every old value is
   re-sealed in one transaction and checked.
6. Delete `FIELD_ENCRYPTION_KEY_PREVIOUS` from Vercel and GitHub, and run PROD once more. The health check then says `ok`.

## 4. Native Vault (passwords)

Passwords live in the Vault module (`/vault`). New entries are sealed in the browser with a key only the master password, the recovery key or a passkey opens (ADR 0014); older ones are still encrypted on the server with `FIELD_ENCRYPTION_KEY` until they're moved (keep that key secret). Keep the Vault's recovery key offline: without it, a forgotten master password loses the browser-sealed entries. No external password manager is used. Encrypted backups (`.enc.json`) are made in the browser with your own passphrase; make one after adding passwords, because a lost `FIELD_ENCRYPTION_KEY` makes the database copies unreadable.

## 5. Database backup

`.github/workflows/backup.yml` runs every day at 04:00 UTC, or by hand (Actions → Daily database backup → Run workflow). Each run:
1. Makes a `pg_dump` of Neon (schema and data, custom format), streamed straight to a file.
2. Encrypts it with GPG (AES-256, SHA-512 key stretching) using `BACKUP_PASSPHRASE`, then shreds the plain dump.
3. Streams the encrypted file to the admin's own Google Drive, in `sarvam-maya-core/Backups`, as `sarvix-db-YYYY-MM-DD.dump.gpg`. The newest 14 are kept.
4. Deletes every local copy, even when a step fails.

The admin's Drive connection is read from `storage_connections` (ADR 0011) and opened with `FIELD_ENCRYPTION_KEY` by `apps/web/scripts/backup-to-drive.mjs`, which matches `lib/fieldCrypto.ts` (`npm run check:backup` checks that). Secrets and the Drive tokens are masked in the logs. It costs about 2 Actions minutes and one Neon wake-up a day.

Without a backup, you still have **Settings → Data & Storage → Export** (with files) for a copy you keep, and Neon's own restore window (6 hours on the free plan).

**Before the first run:**

1. **Add these repository secrets** (GitHub → Settings → Secrets and variables → Actions). A missing one stops the run and names it.

   | Secret | What it is |
   |---|---|
   | `NEON_DIRECT_URL` | Neon's **direct** (unpooled) connection string for production. `pg_dump` needs the direct one. |
   | `BACKUP_PASSPHRASE` | A long random passphrase that encrypts each dump. Keep a copy outside GitHub: without it a backup can't be opened. |
   | `FIELD_ENCRYPTION_KEY` | The app's key (the same value as Vercel's). It opens the admin's saved Drive connection. |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The app's Google OAuth client (the same values as Vercel's). |

2. **Set up Google Drive in production** (section 2): `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel Production, then a release.
3. **Connect the admin's own Drive** in Settings → Data & Storage. The backup goes there; with no connection the run stops and says so.
4. **Run it once by hand** (Actions → Daily database backup → Run workflow), check the file arrived in Drive, then test a restore (below).

**Restore test, monthly.** `.github/workflows/restore-test.yml` runs on the 2nd of each month (or by hand): it downloads the newest backup from the admin's Drive (`apps/web/scripts/backup-download.mjs`), decrypts it with `BACKUP_PASSPHRASE`, restores it into a throwaway Postgres inside the job and checks the tables, the single admin, the account count and the latest migration, and that up to 20 values from every column sealed with `FIELD_ENCRYPTION_KEY` (Drive connections, Net Worth numbers, server-sealed Vault entries; `apps/web/scripts/backup-fields.mjs`) open with it. Browser-sealed Vault entries are skipped, since no server key opens them. It prints counts only, never writes to Neon, and warns if the newest backup is more than 3 days old. A failure there means the backups can't be trusted: fix it before anything else.

Until `NEON_RESTORE_READER_URL` is set, `.github/workflows/restore-reminder.yml` opens an issue on 25 November saying so (it checks only whether the secret exists; `docs/pending.md`, section A).

Its one Neon read (the admin's Drive connection) signs in as `restore_reader`, a role that can read only the four columns that lookup needs, through the repository secret `NEON_RESTORE_READER_URL`: `postgresql://restore_reader:<password>@<the host in NEON_DIRECT_URL, without -pooler>/neondb?sslmode=require`. The run stops if the secret is missing (it never falls back to the owner's `NEON_DIRECT_URL`), if the login isn't `restore_reader` or is in `neon_superuser`, or if it can read `users.email`. The role was made once, in the Neon Console's SQL Editor on the production branch, as `neondb_owner`. A role made with SQL isn't in `neon_superuser`; one made in the Console, API or CLI is. The password came from `openssl rand -hex 24`:

```sql
CREATE ROLE restore_reader WITH LOGIN PASSWORD '<48 hex characters>' CONNECTION LIMIT 2;
ALTER ROLE restore_reader SET default_transaction_read_only = on;
ALTER ROLE restore_reader SET statement_timeout = '15s';
ALTER ROLE restore_reader SET idle_in_transaction_session_timeout = '15s';
GRANT CONNECT ON DATABASE neondb TO restore_reader;
GRANT USAGE ON SCHEMA public TO restore_reader;
GRANT SELECT ("userId", "configEnc") ON storage_connections TO restore_reader;
GRANT SELECT (id, role) ON users TO restore_reader;
```

A migration that recreates `storage_connections` or `users` drops these grants; the restore test then fails with "permission denied", and running the two `GRANT SELECT` lines again fixes it. To change the password: `ALTER ROLE restore_reader WITH PASSWORD '…'`, then update the secret. To remove the role: `DROP OWNED BY restore_reader; DROP ROLE restore_reader;`.

**Restore a backup.** Try it on a new Neon branch first, never straight onto production.
1. Download the `.dump.gpg` file from `sarvam-maya-core/Backups` in the admin's Drive.
2. Decrypt it: `gpg --decrypt -o db.dump sarvix-db-YYYY-MM-DD.dump.gpg`, and enter `BACKUP_PASSPHRASE`.
3. Restore it with Postgres 17's tools (the dump is made by `pg_dump` 17): `pg_restore --no-owner --no-privileges --clean --if-exists -d "<the branch's direct connection string>" db.dump`. Docker works too: `docker run --rm -v "$PWD:/w" postgres:17-alpine pg_restore --no-owner --no-privileges --clean --if-exists -d "<url>" /w/db.dump`. Into plain Postgres (not Neon), the dump's Neon-only `ALTER COLUMN … SET (pg_attver=N);` lines fail with "unrecognized parameter": convert it with `pg_restore … -f -`, drop those lines and load the rest with `psql`, as `restore-test.yml` does.
4. Delete `db.dump` when you're done: it isn't encrypted.

## 6. What lives outside git

`git clone` gets only the code. Each of these is kept and backed up on its own:

| State | Where | Backed up by |
|---|---|---|
| Database | Neon | Daily encrypted backup to the admin's Drive (section 5), Neon's own history, Settings → Export |
| Files | Each account's own Google Drive, `sarvam-maya-core/` (ADR 0011) | Google; Settings → Export with files |
| Fitness files from before 2026-11-06 | Cloudflare R2 bucket (read-only) | Not backed up by the app |
| Passwords | Native Vault (`/vault`) | 1-click AES-256-GCM encrypted backup (`.enc.json`) |
| Secrets | Vercel env vars | Store master keys safely offline or in your encrypted vault export |

## 7. Limits to design around (Vercel Hobby, checked 2026-10-23)

- A function request or response body is at most **4.5 MB**. Uploads therefore go from the browser straight to Drive (`/api/files/uploads`); downloads are streamed, which the limit doesn't cover. Settings → Import takes a zip of up to 4.5 MB (an export without files).
- A function runs at most **300 s** (export with files, duplicate scan).
- Cron jobs run at most **once a day**, within the hour.
- Hobby is for personal, non-commercial use.
- The app holds **15 accounts** at most, one admin and 14 members (ADR 0010, `MAX_USERS` in `lib/invitesCore.ts`), which keeps normal use inside Vercel's and Neon's free allowances.

## 8. Security before sharing the link

- [ ] The admin password is long and unique (seeded from `SEED_ADMIN_PASSWORD`, or changed in Settings → Security).
- [ ] `NEXTAUTH_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET` are random and only in Vercel/GitHub secrets.
- [ ] **Vercel Production** has `CRON_SECRET` and `ADMIN_RECOVERY_KEY` (32+ characters):
  - Without `CRON_SECRET`, the daily cron (`/api/cron/daily-runner`) is refused, so the Trash is never emptied and no renewal alerts go out.
  - Without `ADMIN_RECOVERY_KEY`, `/api/recover` answers 503 and `/recover` can't let you back in.
  - A new value takes effect after the next PROD release.
- [ ] **GitHub repository secret** `CRON_SECRET` has the same value as Vercel's. The live-site monitor (`monitor.yml`, every 6 hours) then fails with a named reason when either secret is missing, when the two `CRON_SECRET` values differ, or when a cron job is late. Without the GitHub secret, the monitor fails and says so. `MONITOR_ADMIN_EMAIL` and `MONITOR_ADMIN_PASSWORD` are optional; with them it also signs in as the admin.
- [ ] Google OAuth app is *In production*; the redirect URI is the exact Vercel address.
- [ ] Sign-in is rate-limited (5 failures per email or 20 per address in 15 minutes); session cookies are Secure on https.

## 8a. Locked out of the admin account

**Quickest: the recovery page.** Open `/recover` (sign-in → Forgot password?), enter the recovery key and a new password.
The key is the Vercel Production variable `ADMIN_RECOVERY_KEY` (32+ random characters, e.g. `openssl rand -base64 32`;
keep a copy in your password manager). Without it the page refuses everyone. The right key always works; wrong keys are limited to 20 per IP address in 15 minutes.
Adding or changing the variable takes effect after the next PROD release.

**Without a recovery key:** there is one admin and no second account to reset it from (ADR 0010), so use the Neon console.

1. Make a hash of a new password, on your own computer, in `apps/web/`:
   ```powershell
   node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 12))" "<new password>"
   ```
2. In the Neon console, open the SQL Editor on the `production` branch and run, with the hash in place of `<hash>`:
   ```sql
   UPDATE "users" SET "passwordHash" = '<hash>', "isActive" = true, "sessionVersion" = "sessionVersion" + 1 WHERE "role" = 'ADMIN';
   DELETE FROM "login_attempts" WHERE "email" = 'admin@dashboard.local';
   ```
3. Sign in, then change the password again in Settings → Security, because the first one is in your shell history.

The Vault's master password is separate, and this doesn't change it.

## 9. The public sarvix-app repository

`https://github.com/ShivaDevisetty/sarvix-app` is public and holds **no code**: a README for members, a user guide, a view-only LICENSE (all rights reserved) and, later, screenshots and app downloads.

- **What can be published:** its contents live here in `publish/sarvix-app/`, and only that folder is ever copied.
- **The tool:** `scripts/sync-public-app.mjs`.
  - It refuses any file that isn't a document or an image, any image whose path and SHA-256 aren't in its allowlist (`IMAGES`), and any text that holds a secret, a deployment address, a seeded account, a private workflow or an admin-only page.
  - It writes into a separate folder (default `../sarvix-app`): its own git repository, its own history and one remote, `public`.
  - This repository never gets a `public` remote, so its history can't be pushed there by mistake.

To publish an update, from the repo root:

```bash
# 1. Edit publish/sarvix-app/ (README.md, docs/, LICENSE, images), then commit it here as usual.
# 2. Check and copy it into the export repository (created on the first run), and commit there:
node scripts/sync-public-app.mjs              # or: node scripts/sync-public-app.mjs <export folder>
# 3. Read what will go public, then push it:
git -C ../sarvix-app show --stat HEAD
git -C ../sarvix-app push public main
```

**Before adding screenshots,** take them signed in as a **member**: an admin's sidebar shows the private modules and the admin's name. Use sample data only. Never push the export repository with `--force`, and never add a `public` remote to this repository.
