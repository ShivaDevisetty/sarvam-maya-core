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

Neon's free plan pauses the database when idle: the first request after a quiet spell takes a moment longer. Check neon.com/pricing for the current storage and compute allowances.

## 2. Google Drive (files)

1. console.cloud.google.com → new project → **APIs & Services → Library** → enable **Google Drive API**.
2. **OAuth consent screen**: External, your app name and email; add the scope `.../auth/drive.file`. Then set **Publishing status: In production**. Left in *Testing*, Google expires the refresh token after 7 days and Drive silently stops working. `drive.file` is not a sensitive scope, so no review should be needed; Google may still show an "unverified app" warning on first consent.
3. **Credentials → Create OAuth client ID → Web application**. Authorized redirect URIs:
   - `https://<project>.vercel.app/api/storage/drive/callback`
   - `https://sarvam-maya-core-dev.vercel.app/api/storage/drive/callback` (DEV site, optional)
4. Copy the client ID and secret → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

This one OAuth client serves every account, so keep the consent screen **In production**. Each account then connects its **own** Google Drive ([ADR 0011](adr/0011-each-account-its-own-drive.md)):
- **The admin:** Settings → Data & Storage → Connect Google Drive.
- **A member:** Account → Personal Cloud Storage.
- **The phone app:** Appearance → Personal Cloud Storage. It opens the browser and comes back through `sarvixcore://oauth/callback`; that link isn't a redirect URI, so it isn't listed in Google's settings.

The app makes a `sarvam-maya-core` folder with `Files` and `Banking` (Net Worth documents) inside that account's Drive, and only ever sees what it created there. Until an account connects its Drive, its uploads on Vercel are refused with `STORAGE_NOT_CONFIGURED` (there is no disk, and the host stores no one's files).

## 3. Vercel (the app)

1. vercel.com → **Add New → Project** → import `ShivaDevisetty/sarvam-maya-core` (a personal-account repo; Hobby can't deploy repos owned by an organization). If Vercel says to "add a Login Connection" first, connect GitHub under **Account Settings → Authentication**; until then pushes don't redeploy.
2. **Root Directory: `apps/web`**. Framework: Next.js (detected). Build command stays `npm run build` (it runs `prisma generate` first, since Vercel caches `node_modules`).
3. **Environment Variables** (Production; Preview for the DEV site, section 3a):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL`, `DIRECT_URL` | from Neon (step 1) |
   | `NEXTAUTH_URL` | `https://<project>.vercel.app` |
   | `NEXTAUTH_SECRET` | `openssl rand -base64 32` |
   | `FIELD_ENCRYPTION_KEY` | `openssl rand -base64 32`; keep a copy outside Vercel and the database |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from step 2 |
   | `CRON_SECRET` | `openssl rand -hex 32` |
   | `NOMINATIM_USER_AGENT` | `sarvam-maya-core (you@example.com)` |

4. Deploy the first time from Vercel. After that the live site changes only through the PROD pipeline (section 3a): `apps/web/vercel.json` turns off Vercel's automatic deploys for every branch.
5. The one daily cron (`apps/web/vercel.json`, 08:00 UTC, give or take an hour on Hobby) calls `/api/cron/daily-runner` with `Authorization: Bearer <CRON_SECRET>`. It runs two jobs in order (`lib/cron.ts`): renewal push notices, then the cleanup that empties files trashed longer than the Trash setting (each from its owner's own Drive) and drops old failed-login rows. Without `CRON_SECRET` the route refuses everyone. Both jobs leave an audit row on every run, and Settings › System Telemetry shows when each last ran (in red after 36 hours; Vercel runs crons on production only, so DEV always shows "Hasn't run yet").
6. **Monitor** (`.github/workflows/monitor.yml`, every 6 hours from `main`): loads `/login`, then `/api/cron/health` with the same bearer secret, which answers 503 if Neon doesn't, either cron job hasn't run in 36 hours, or `ADMIN_RECOVERY_KEY` is missing. The run fails with a named reason for each. A failed run is the alert: GitHub emails whoever last changed the workflow's schedule. Add the repository secret `CRON_SECRET` (GitHub → Settings → Secrets and variables → Actions), the same value as Vercel's Production `CRON_SECRET`; without it, the run fails and says so. Costs about 120 of the 2,000 free private-repo minutes a month and four Neon wake-ups a day.

## 3a. DEV and PROD (ADR 0009)

| | DEV | PROD |
|---|---|---|
| Where | https://sarvam-maya-core-dev.vercel.app (a Vercel preview). Vercel's automatic deploys are off (`git.deploymentEnabled: false` in `apps/web/vercel.json`, because each preview uses up free function storage), so the DEV pipeline deploys it and keeps the newest three | https://sarvam-maya-core.vercel.app |
| Database | Neon branch `dev` | Neon branch `production` |
| Pipeline | **DEV pipeline** (`.github/workflows/dev.yml`): on every push to the branch and on pull requests | **PROD pipeline** (`.github/workflows/prod.yml`): by hand only, from `main`. Created **stopped** (disabled) |
| Stages | Changes → Web: Checks → Build & test → Flutter (when `apps/mobile/` changes) → DEV: migrate the Neon `dev` branch, deploy | Guard (main, typed "deploy") → Web: Checks and Build & test, side by side, while the production deployment is built and uploaded staged (not on the domain) → Release, once all three pass: migrate Neon, promote it (no rebuild). If a check fails, the staged deployment is deleted. About 4 minutes |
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

**Pause DEV** (paused since 2026-11-05): Actions → DEV pipeline → ⋯ → Disable workflow (`gh workflow disable dev.yml`). Pushes then
run nothing, and PROD's own Checks and Build & test are the only gate. Enable it again to resume, which brings back the
DEV-run requirement.

**What keeps them apart:** Vercel's Preview variables and GitHub's DEV secrets hold only the `dev` branch's strings; keep them
scoped to Preview, not All Environments, and don't mark them Sensitive, or the guard can't read what `vercel pull` returns.
`dev-db-guard.mjs` stops the run if either place points at production. A pull request runs every check but isn't deployed: there
is one DEV site and one `dev` branch, and each deployment uses up Vercel's free function storage.

## 3a-1. Home-screen app

`app/manifest.ts` and `public/sw.js` make the site installable. The service worker stores only `offline.html`, the manifest and icons. It never stores pages or API data, because they hold private records, and it leaves `/api`, the Vault and Budget alone. If you change the stored list, bump `SHELL` in `sw.js` so old copies are removed.

## 3b. Optional services

Both are free, and the app works without them.

**Cloudflare R2 (read-only, older files).** Nothing is uploaded to R2 any more ([ADR 0012](adr/0012-native-vault-and-own-storage.md)):
- Every account's files, Fitness reports included, go to its own Google Drive.
- Receipt scans are read in the browser and never stored.

Keep `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET_NAME` on Vercel only while you want two things:
- Fitness documents uploaded before 2026-11-06 to stay readable (`/api/storage/presigned` signs a short-lived download link for the owner).
- Deleting an account to also remove its old R2 files.

**Web push (bill alerts).** Run `npx web-push generate-vapid-keys`, then set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (`mailto:you@example.com`) on Vercel. Without them push stays off. `/api/cron/recurring` sends alerts once a day, and the in-app bell works either way. The bell checks every 15 minutes, only while its tab is visible, so Neon can sleep.

## 4. Native Vault (passwords)

Passwords live in the Vault module (`/vault`), encrypted on the server with AES-256-GCM using `FIELD_ENCRYPTION_KEY` (not zero-knowledge: keep that key secret). No external password manager is used. Encrypted backups (`.enc.json`) are made in the browser with your own passphrase; make one after adding passwords, because a lost `FIELD_ENCRYPTION_KEY` makes the database copies unreadable.

## 5. Database backup (removed for now)

The weekly GitHub Actions backup (an encrypted `pg_dump` of Neon uploaded to Drive) was removed on 2026-10-24, to be rebuilt once the app is finished ([launch checklist](launch-checklist.md)). The last version, with its secrets list and restore steps, is in git: `git checkout b66928c -- .github/workflows/backup.yml` and `git show b66928c:app/scripts/backup-to-drive.mjs > apps/web/scripts/backup-to-drive.mjs` (that commit predates the move to `apps/web`, so change `app/` to `apps/web/` in the workflow), and this section at `git show b66928c:docs/deploy.md`.

Until then: **Settings → Data & Storage → Export** (with files) for a copy you keep, and Neon's own restore history.

**Before turning it back on (checklist).** A copy of the workflow sits untracked at `.github/workflows/backup.yml`, paused until the platform work is finished. It runs Sundays at 07:00 UTC: it makes a `pg_dump` of Neon, encrypts it with GPG (AES-256), and uploads it to the admin's Google Drive (`sarvam-maya-core/Backups`, newest 8 kept).

1. **Add these repository secrets** (GitHub → Settings → Secrets and variables → Actions). None are set today.

   | Secret | What it is |
   |---|---|
   | `NEON_DIRECT_URL` | Neon's **direct** (unpooled) connection string for production. `pg_dump` needs the direct one. |
   | `BACKUP_PASSPHRASE` | A long random passphrase that encrypts each dump. Keep a copy outside GitHub: without it a backup can't be opened. |
   | `FIELD_ENCRYPTION_KEY` | The app's key (the same value as Vercel's). It opens the admin's saved Drive connection. |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The app's Google OAuth client (the same values as Vercel's). |

2. **Fix the two things the paused copy gets wrong after later changes:**
   - **The Drive connection's location.** It reads the Drive connection from `storage_settings.driveConfigEnc`. Since ADR 0011, that lives in the admin's row of `storage_connections` (`configEnc`), so the query becomes `SELECT c."configEnc" FROM storage_connections c JOIN users u ON u.id = c."userId" WHERE u.role = 'ADMIN'`.
   - **The upload script's path.** It runs `app/scripts/backup-to-drive.mjs`, which is no longer in the repo. Restore it with `git show b66928c:app/scripts/backup-to-drive.mjs > apps/web/scripts/backup-to-drive.mjs` and change the path in the workflow to `apps/web/scripts/`.
3. **Connect the admin's own Drive** in Settings → Data & Storage. The backup goes there, and with no connection it fails.
4. **Run it once by hand** (Actions → Weekly database backup → Run workflow), then check a restore. The steps are in `git show b66928c:docs/deploy.md`.

The task notes also listed R2 secrets (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`) and a `BACKUP_ENCRYPTION_KEY`. Those belong to a different design, a backup sent to R2, which this workflow doesn't use. Add them only if the workflow is rewritten to upload to R2.

## 6. What lives outside git

`git clone` gets only the code. Each of these is kept and backed up on its own:

| State | Where | Backed up by |
|---|---|---|
| Database | Neon | Neon's own history; Settings → Export (no automatic backup yet, see section 5) |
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
keep a copy in your password manager). Without it the page refuses everyone; wrong keys are rate limited like sign-in.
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
  - It refuses any file that isn't a document or an image, and any text that holds a secret, a deployment address, a seeded account, a private workflow or an admin-only page.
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
