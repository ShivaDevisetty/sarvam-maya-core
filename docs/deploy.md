# Deploying sarvam-maya-core

Production is **Vercel Hobby** (the app) + **Neon** (Postgres) + **Google Drive** (files) + **Native Vault** (passwords). All free for personal, non-commercial use, no card needed. Why: [ADR 0005](adr/0005-hosted-on-vercel-neon-drive.md). Keep this file in step with any change to services, env vars, data locations or limits.

Docker Compose is for local development only (see the end).

## 1. Neon (database)

1. Create a project at neon.com: **Postgres 16** (the planned backup uses version 16 tools), region **AWS US East (N. Virginia)**, the same place as Vercel's `iad1` (set in `apps/web/vercel.json`).
2. From **Connect**, copy two strings:
   - **Pooled** (host contains `-pooler`): add `&pgbouncer=true&connect_timeout=15` → `DATABASE_URL`
   - **Direct** (unpooled) → `DIRECT_URL`
3. Build the schema and the two accounts from the laptop (PowerShell, in `apps/web/`):
   ```powershell
   $env:DATABASE_URL = "<pooled>"; $env:DIRECT_URL = "<direct>"
   npx prisma migrate deploy
   $env:SEED_ADMIN_PASSWORD = "<12+ chars>"; $env:SEED_BACKUP_PASSWORD = "<12+ chars>"
   npx prisma db seed
   ```
   The seed refuses to put the `changeme-*` placeholders into a database that isn't local. Later schema changes: run `npx prisma migrate deploy` the same way before the deploy that needs them. Migrations never run from Vercel builds, so a preview branch can't change the production database. `20261025150000_item_looks` (the pictures and emojis on module items) is safe to deploy before it is applied: until then the badges show their default pictures and saving says the database needs its update.

Neon's free plan pauses the database when idle: the first request after a quiet spell takes a moment longer. Check neon.com/pricing for the current storage and compute allowances.

## 2. Google Drive (files)

1. console.cloud.google.com → new project → **APIs & Services → Library** → enable **Google Drive API**.
2. **OAuth consent screen**: External, your app name and email; add the scope `.../auth/drive.file`. Then set **Publishing status: In production**. Left in *Testing*, Google expires the refresh token after 7 days and Drive silently stops working. `drive.file` is not a sensitive scope, so no review should be needed; Google may still show an "unverified app" warning on first consent.
3. **Credentials → Create OAuth client ID → Web application**. Authorized redirect URIs:
   - `https://<project>.vercel.app/api/storage/drive/callback`
   - `http://localhost:3000/api/storage/drive/callback` (local development, optional)
4. Copy the client ID and secret → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

After the first deploy, sign in and open **Settings → Data & Storage → Connect Google Drive**. The app makes a `sarvam-maya-core` folder with `Files` and `Banking` (Net Worth documents) inside, and only ever sees what it created there. Until Drive is connected, uploads on Vercel are refused (there is no disk).

## 3. Vercel (the app)

1. vercel.com → **Add New → Project** → import `ShivaDevisetty/sarvam-maya-core` (a personal-account repo; Hobby can't deploy repos owned by an organization). If Vercel says to "add a Login Connection" first, connect GitHub under **Account Settings → Authentication**; until then pushes don't redeploy.
2. **Root Directory: `apps/web`**. Framework: Next.js (detected). Build command stays `npm run build` (it runs `prisma generate` first, since Vercel caches `node_modules`).
3. **Environment Variables** (Production; Preview only if you use previews, with its own database):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL`, `DIRECT_URL` | from Neon (step 1) |
   | `NEXTAUTH_URL` | `https://<project>.vercel.app` |
   | `NEXTAUTH_SECRET` | `openssl rand -base64 32` |
   | `FIELD_ENCRYPTION_KEY` | `openssl rand -base64 32`; keep a copy outside Vercel and the database |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from step 2 |
   | `CRON_SECRET` | `openssl rand -hex 32` |
   | `NOMINATIM_USER_AGENT` | `sarvam-maya-core (you@example.com)` |

4. Deploy the first time from Vercel. After that the live site changes only through the PROD pipeline (section 3a): `apps/web/vercel.json` stops Vercel deploying `main` by itself.
5. The daily cron (`apps/web/vercel.json`, 09:00 UTC, give or take an hour on Hobby) calls `/api/cron/daily` with `Authorization: Bearer <CRON_SECRET>`: it empties files trashed longer than the Trash setting and drops old failed-login rows. Without `CRON_SECRET` the route refuses everyone.

## 3a. DEV and PROD (ADR 0009)

| | DEV | PROD |
|---|---|---|
| Where | localhost (`docker compose up -d`) and Vercel's preview of `feat/sarvam-maya-core`: https://sarvam-maya-core-git-feat-sarvam-maya-core-sarvam-maya-core.vercel.app | the live site, https://sarvam-maya-core.vercel.app |
| Database | local Postgres; previews use the Neon branch `dev` | Neon branch `production` |
| Pipeline | **DEV pipeline** (`.github/workflows/dev.yml`): on every push to the branch and on pull requests | **PROD pipeline** (`.github/workflows/prod.yml`): by hand only, from `main`. Created **stopped** (disabled) |
| Stages | Changes → Web: Checks → Build & test → Flutter (when `apps/mobile/` changes) → DEV | Guard (main, typed "deploy") → Web: Checks → Build & test → Migrate Neon → Deploy to Vercel production |
| GitHub environment | DEV | PROD (accepts only `main`) |

**Set up DEV previews** (once): in Neon, **Branches → New branch** `dev` from `production`, and copy its pooled and direct
strings. In Vercel → Settings → Environment Variables, add for **Preview** only: `DATABASE_URL`, `DIRECT_URL` (the
`dev` branch), `NEXTAUTH_URL` (the preview address above), and the same kind of `NEXTAUTH_SECRET`,
`FIELD_ENCRYPTION_KEY` and `CRON_SECRET` as Production (new values are fine for DEV). Then from `apps/web/` run
`npx prisma migrate deploy` with the `dev` strings, and `npx prisma db seed` with `SEED_ADMIN_PASSWORD` and
`SEED_BACKUP_PASSWORD` set.

**Start PROD** (when you want to go live): GitHub → Settings → Environments → **PROD** → add secrets `DATABASE_URL`,
`DIRECT_URL` (Neon `production`) and `VERCEL_TOKEN` (Vercel → Account Settings → Tokens). Then Actions → **PROD pipeline** →
**Enable workflow**, and **Run workflow** on `main`, typing `deploy`. `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are already
set as PROD variables.

**Ship a change:** push to `feat/sarvam-maya-core` → the DEV pipeline passes and the preview updates → check it →
move `main` to the same commit → run the PROD pipeline.

## 4. Native Vault (passwords)

All credentials and passwords are encrypted and managed directly in the native Vault module (`/vault`) using in-browser password/passphrase generation (`crypto.getRandomValues`), zero-knowledge AES-256-GCM encryption in Prisma (`VaultItem`), and 1-click encrypted JSON backup export and import (`.enc.json`). No external password manager dependency is required.

## 5. Database backup (removed for now)

The weekly GitHub Actions backup (an encrypted `pg_dump` of Neon uploaded to Drive) was removed on 2026-10-24, to be rebuilt once the app is finished ([launch checklist](launch-checklist.md)). The last version, with its secrets list and restore steps, is in git: `git checkout b66928c -- .github/workflows/backup.yml` and `git show b66928c:app/scripts/backup-to-drive.mjs > apps/web/scripts/backup-to-drive.mjs` (that commit predates the move to `apps/web`, so change `app/` to `apps/web/` in the workflow), and this section at `git show b66928c:docs/deploy.md`.

Until then: **Settings → Data & Storage → Export** (with files) for a copy you keep, and Neon's own restore history.

## 6. What lives outside git

`git clone` gets only the code. Each of these is kept and backed up on its own:

| State | Where | Backed up by |
|---|---|---|
| Database | Neon | Neon's own history; Settings → Export (no automatic backup yet, see section 5) |
| Files | Google Drive, `sarvam-maya-core/` | Google; Settings → Export with files |
| Passwords | Native Vault (`/vault`) | 1-click AES-256-GCM encrypted backup (`.enc.json`) |
| Secrets | Vercel env vars | Store master keys safely offline or in your encrypted vault export |

## 7. Limits to design around (Vercel Hobby, checked 2026-10-23)

- A function request or response body is at most **4.5 MB**. Uploads therefore go from the browser straight to Drive (`/api/files/uploads`); downloads are streamed, which the limit doesn't cover. Settings → Import takes a zip of up to 4.5 MB (an export without files).
- A function runs at most **300 s** (export with files, duplicate scan).
- Cron jobs run at most **once a day**, within the hour.
- Hobby is for personal, non-commercial use.

## 8. Security before sharing the link

- [ ] Both admin passwords are long and unique (seeded from `SEED_*`, or changed in Settings → Security).
- [ ] `NEXTAUTH_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET` are random and only in Vercel/GitHub secrets.
- [ ] Google OAuth app is *In production*; the redirect URI is the exact Vercel address.
- [ ] Sign-in is rate-limited (5 failures per email or 20 per address in 15 minutes); session cookies are Secure on https.

## Local development

```powershell
cp .env.example .env      # fill in at least NEXTAUTH_SECRET and FIELD_ENCRYPTION_KEY
docker compose up -d      # Postgres + the app on http://localhost:3000 (this machine only)
docker exec sarvam-maya-core-app npx prisma migrate deploy
docker exec sarvam-maya-core-app npx prisma db seed   # local placeholders: admin@dashboard.local / changeme-admin
```

Without `GOOGLE_CLIENT_ID`, uploads are saved in `./storage`. With it (and the localhost redirect URI), Drive can be connected locally too.
