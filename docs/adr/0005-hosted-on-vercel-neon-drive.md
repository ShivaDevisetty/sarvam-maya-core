# 0005. Hosted on Vercel, Neon and Google Drive instead of a home server

- Status: accepted; files changed by [0011](0011-each-account-its-own-drive.md) (each account's own Drive), passwords by [0012](0012-native-vault-and-own-storage.md) (native Vault), and the two crons became one runner on 2026-11-07
- Date: 2026-10-23

## Context

The app was built to run on a sarvam-maya-core server at home (Docker Compose, Caddy, Postgres, local disks, Vaultwarden, ntfy). That server isn't ready, and the owner wants to use the app now from any country on a laptop or phone, at no cost. All existing data is test data, so nothing has to be migrated.

## Decision

Run it on free hosted services, under the name sarvam-maya-core:

- **App:** Vercel Hobby (Next.js as it is; personal, non-commercial use only).
- **Database:** Neon free Postgres, same Prisma schema (pooled `DATABASE_URL`, direct `DIRECT_URL` for migrations).
- **Files:** one Google Drive, through the app's own OAuth client with the `drive.file` scope. Uploads go from the browser straight to Drive (Vercel takes at most 4.5 MB per request); downloads stream back through the app with Range support.
- **Passwords:** Native Vault module (`/vault`, `VaultItem` model, AES-256-GCM encryption, in-browser password generation, and encrypted backup export/import; updated 2026-10-27 to replace external Bitwarden dependency).
- **Timed work:** a daily Vercel cron (`/api/cron/daily`, guarded by `CRON_SECRET`) empties the trash. A weekly GitHub Actions job backs the database up (pg_dump, encrypted with a passphrase) to Drive. (2026-10-24: that job was removed until the app is finished; see `docs/launch-checklist.md`.)
- **Removed:** the Vault cockpit and `bw serve`, Caddy, Vaultwarden, ntfy (nothing used it), drive and host-stats monitoring, restic backups, the background job queue and in-process scheduler. Docker Compose stayed for local development (removed 2026-10-30: nothing runs locally).

## Alternatives considered

- Keep self-hosting on the laptop and reach it with Tailscale: not chosen; it needs the laptop switched on.
- Vercel Blob for files: one more account and store, while the owner already has Google Drive.
- Vaultwarden on a cloud VM: no free host for it, and it would need its own backups.

## Consequences

- The site is on the public internet: login is rate-limited (`login_attempts`), seeding a non-local database refuses placeholder passwords, cookies are Secure on https. Default passwords must never reach production.
- Personal records (banking, identity, health) now sit with Neon (US East) and Google. Locked banking fields stay AES-encrypted with `FIELD_ENCRYPTION_KEY`; Drive files are not encrypted by the app.
- Free-tier limits apply: Vercel functions run at most 300 s, the cron at most daily, Neon pauses when idle (a slow first request) and has a monthly compute allowance.
- `FIELD_ENCRYPTION_KEY` now also opens the Drive connection. It lives in Vercel's and GitHub's secrets and must be backed up outside both.
- The storage layer (`lib/storage/backends.ts`) keeps a LOCAL path, used only by the pipeline's test stage.
- **Update 2026-10-27:** passwords live in the app's native Vault, encrypted on the server with `FIELD_ENCRYPTION_KEY`, which replaces Bitwarden. `FIELD_ENCRYPTION_KEY` now protects them too. Cloudflare R2 was added as optional free storage for receipts and health files.
