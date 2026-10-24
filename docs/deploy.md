# Deploying sarvam-maya-core

Production is **Vercel Hobby** (the app) + **Neon** (Postgres) + **Google Drive** (files) + **Bitwarden** (passwords). All free for personal, non-commercial use, no card needed. Why: [ADR 0005](adr/0005-hosted-on-vercel-neon-drive.md). Keep this file in step with any change to services, env vars, data locations or limits.

Docker Compose is for local development only (see the end).

## 1. Neon (database)

1. Create a project at neon.com: **Postgres 16** (the backup workflow's tools are version 16), region **AWS US East (N. Virginia)**, the same place as Vercel's `iad1` (set in `app/vercel.json`).
2. From **Connect**, copy two strings:
   - **Pooled** (host contains `-pooler`): add `&pgbouncer=true&connect_timeout=15` → `DATABASE_URL`
   - **Direct** (unpooled) → `DIRECT_URL`
3. Build the schema and the two accounts from the laptop (PowerShell, in `app/`):
   ```powershell
   $env:DATABASE_URL = "<pooled>"; $env:DIRECT_URL = "<direct>"
   npx prisma migrate deploy
   $env:SEED_ADMIN_PASSWORD = "<12+ chars>"; $env:SEED_BACKUP_PASSWORD = "<12+ chars>"
   npx prisma db seed
   ```
   The seed refuses to put the `changeme-*` placeholders into a database that isn't local. Later schema changes: run `npx prisma migrate deploy` the same way before the deploy that needs them. Migrations never run from Vercel builds, so a preview branch can't change the production database.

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
2. **Root Directory: `app`**. Framework: Next.js (detected). Build command stays `npm run build` (it runs `prisma generate` first, since Vercel caches `node_modules`).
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
   | `BITWARDEN_URL` | optional; default `https://vault.bitwarden.com` |

4. Deploy. Every push to the production branch redeploys.
5. The daily cron (`app/vercel.json`, 09:00 UTC, give or take an hour on Hobby) calls `/api/cron/daily` with `Authorization: Bearer <CRON_SECRET>`: it empties files trashed longer than the Trash setting and drops old failed-login rows. Without `CRON_SECRET` the route refuses everyone.

## 4. Bitwarden (passwords)

Make a free account at bitwarden.com and keep passwords there. The app's Vault page only links to it; no password data enters this app. Old Vaultwarden data was test data and was not moved.

## 5. Weekly database backup (GitHub Actions)

`.github/workflows/backup.yml` runs Sundays 07:00 UTC (or by hand from the Actions tab): `pg_dump` of Neon → encrypted with `gpg` (AES-256, your passphrase) → uploaded to `sarvam-maya-core/Backups` in Drive, newest 8 kept. Repository secrets (**Settings → Secrets and variables → Actions**):

| Secret | Value |
|---|---|
| `NEON_DIRECT_URL` | Neon's direct string |
| `BACKUP_PASSPHRASE` | a long random passphrase; keep it in Bitwarden. Lose it and the backups can't be opened |
| `FIELD_ENCRYPTION_KEY` | the same value as on Vercel (opens the Drive connection stored in the database) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | the same as on Vercel |

Drive must be connected in the app before the first run. Files themselves are already in Drive and aren't in this backup.

### Restore a backup

Try it on a Neon **branch** first (Neon → Branches → create; use that branch's direct string):

```powershell
gpg -d -o db.dump database-YYYY-MM-DD.dump.gpg
docker run --rm -v ${PWD}:/b postgres:16-alpine pg_restore --clean --if-exists --no-owner --no-privileges -d "<direct string>" /b/db.dump
```

## 6. What lives outside git

`git clone` gets only the code. Each of these is kept and backed up on its own:

| State | Where | Backed up by |
|---|---|---|
| Database | Neon | Weekly encrypted dump in Drive; Neon's own history |
| Files | Google Drive, `sarvam-maya-core/` | Google; Settings → Export with files |
| Passwords | Bitwarden | Bitwarden's own export |
| Secrets | Vercel env vars, GitHub secrets | Keep `FIELD_ENCRYPTION_KEY` and `BACKUP_PASSPHRASE` in Bitwarden too |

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
