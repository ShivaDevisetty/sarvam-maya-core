# Data & Storage

Settings › Data & Storage (`components/storage/*`, API `api/storage/*`). The admin sees and changes everything; members can't open it. Every
change is written to the audit log. Hosting and setup: `docs/deploy.md`.

## Where data lives

| Data | Where |
|---|---|
| Every module's records | Neon Postgres: branch `production` for the live site, `dev` for the DEV site |
| Drive backups | The admin's **Back up to Drive** (laptop rail, `POST /api/storage/backup`): Export everything's zip without files (the admin's own records only), built in the function's memory (up to 200 MB) and saved as `sarvix-backup-<date>.zip` in the `sarvam-maya-core` folder, tagged `sarvixBackup`; the newest is found by that tag, so there's no table for it. The files clean-up never looks there (it lists `Files` and `Banking` only). |
| Uploaded files | Google Drive, in the app's `sarvam-maya-core` folder (`Files`, and `Banking` for Net Worth documents). The pipeline's test stage uses a temporary folder instead (`STORAGE_LOCAL_PATH`) |
| Fitness files from before 2026-11-06 | Cloudflare R2, read-only (`lib/storage.ts`, `docs/deploy.md` §3b), under `uploads/<userId>/`. Nothing new goes there; receipt scans are never stored |
| Photo thumbnails | `file_thumbs` (small JPEGs, made the first time a photo is shown) |
| Help tickets and messages | Neon (`support_tickets`, `support_messages`). They aren't in the Export zip (`exportModels.ts`) |
| Calendar's feed link | Neon (`calendar_feeds`): the link's token as its SHA-256 and sealed with `FIELD_ENCRYPTION_KEY` (key rotation re-seals it), the calendars it includes and its time zone (ADR 0022). Deleted with its account |
| The old embedded budget app's data in a browser (Settings ran it until 2026-11-19, ADR 0019) | Whatever it kept in a browser (IndexedDB, localStorage `flutter.*`) stays there until that browser signs out, which clears it. Nothing reads it any more. |
| Auto Pay's settings | `users.autoPay*` (Settings › Modules › Cashflow): on or off, which bills, Paid Date and the Pay from account. The daily job's expenses are ordinary Cashflow transactions, noted "Paid by Auto Pay". |
| Passwords | Native Vault (`/vault`): sealed in the browser with the vault key (ADR 0014); entries from before that stay AES-256-GCM on the server (`FIELD_ENCRYPTION_KEY`) until the owner runs the move (release 2a) |

`FileRecord.provider` says where a file's bytes are (`GOOGLE_DRIVE` or `LOCAL`) and `providerPath` is the Drive file
id or the local path. All reads and writes go through `lib/storage/backends.ts`; Drive itself is `lib/storage/googleDrive.ts`
(REST API, `drive.file` scope, no SDK).

## Schema at a glance

`apps/web/prisma/schema.prisma` is the source; this is its shape as of 22 Nov 2026 (74 migrations, the latest `20261121064230_vault_pin_devices`).

- 56 models. 43 carry a `userId` and belong to one account; queries scope them to `dataOwnerOf(session user id)` (CLAUDE.md, Security). The other 13 are the account itself (`User`), sign-in and invite records (`LoginAttempt`, `InviteToken`), logs (`AuditLog`, `ErrorLog`), shared caches (`Geocache`, `FxRate`, `FileThumb`), settings (`StorageSettings`, `VaultMeta`), support threads (`SupportMessage`) and payments reached through their parent (`CashflowPayment`, `LoanPayment`).
- Deleting an account deletes what it owns: 56 relations are `onDelete: Cascade`, 8 are `SetNull` (links that may outlive their target, such as a file a record pointed at).
- 18 unique constraints and 63 indexes; 43 of the indexes lead with `userId`, which every list query filters on.
- 7 columns hold sealed values (`fieldCrypto.ts` or the Vault's own sealing): `accountNumberEnc`, `routingNumberEnc`, `loanNumberEnc`, `merchantEnc`, `configEnc`, `tokenEnc` and `shareEnc`. `npm run check:rotate` fails when a sealed column is missing from `scripts/reencrypt-fields.mjs`.
- Migrations reach Neon only through PROD's migrate step, after a restore point; one that deletes data needs `approve_destructive` with its folder name ([deploy.md §3a](deploy.md#3a-dev-and-prod-adr-0009)).

## Uploads

The browser asks `/api/files/uploads` where to send the bytes (`lib/uploadClient.ts` does this for every page):

1. The server checks names, sizes and types first (the Uploads settings below, the shelf, the folder).
2. With the uploader's own Drive connected it opens one resumable upload per file in that Drive, tagged with the owner,
   folder and shelf; the browser PUTs the file straight to Google (a Vercel function takes at most 4.5 MB), then
   `/api/files/uploads/finish` records it using Drive's own name, size and type.
3. On Vercel, an account's uploads are refused (400 `STORAGE_NOT_CONFIGURED`) until it connects its own Drive.
   Members may upload too, for Fitness and Budget, each into their own Drive.

Module documents (My IDs proofs, Fitness reports, Net Worth statements, Budget account logos (in the Drive folder still named "Spending"), Budget › Loans payment proof and loan documents (folder "Loans", linked by `loan_attachments`, ADR 0020), My Journey certificates) are uploaded into their
Records folder the same way; the module then links the file by id. A file the module refuses goes to the Trash.

Settings: maximum size per file, allowed extensions, and thumbnails on or off.

Downloads stream through `/api/files/<id>` from Drive, with Range support so videos seek.

## Google Drive

Every account connects its own Drive (ADR 0011): the admin in Settings › Data & Storage, a member on `/account`, either
in the phone app. **Connect Google Drive** runs Google's consent page and back (`/api/storage/drive/connect` →
`/callback`, with a signed state cookie naming the account; the phone app starts with a two-minute, one-use ticket from
`/api/storage/drive/ticket` and returns through `sarvixcore://oauth/callback`). The refresh token and folder ids are
stored encrypted, one row per account (`storage_connections.configEnc`, `FIELD_ENCRYPTION_KEY`), and never sent to a
page; `/api/storage/status` says only whether it is connected and to which Google account. A file is always read,
copied and deleted with its owner's connection. Reconnecting the same Google account keeps its folders; switching to
another is refused while files are stored in the first. Disconnecting (`DELETE /api/storage/drive`) revokes the
app's access and leaves the files in that Drive.

## Backups

- **Database:** backed up every day at 04:00 UTC by `.github/workflows/backup.yml`: a `pg_dump` encrypted with GPG`n  (AES-256) and kept in the admin's own Drive, `sarvam-maya-core/Backups` (newest 14; `docs/deploy.md` section 5).
- **Files** are already in Drive. For a copy elsewhere, use Export with files.

## Cleanup

- **Clear thumbnails**: they are made again when photos are viewed.
- **Trash**: deleting a file in Files moves it here. Restore, delete for good, or empty; the daily cron
  (`/api/cron/daily-runner`) empties what was trashed more than N days ago (default 30). A member may keep 500 files
(the Trash not counted); past that, uploads answer 403 `MEMBER_FILE_QUOTA_EXCEEDED` (ADR 0012). The admin has no limit.
- **Find large files** (the 50 biggest) and **Find duplicates** (same size, then SHA-256, within the request):
  results first; ticked files go to the Trash only after you confirm. For duplicates the oldest copy is kept unless
  you change the ticks.

## Statement import

**Import CSV** on Budget's Add form, and **Data Hub** in Data & Storage, open `BatchCsvImportModal`. The file is parsed in
the browser (`lib/statementCsv.ts`); you map columns, set the date order and how money out is written, and tick rows.
Possible duplicates start unticked, and unreadable rows can't be ticked. `/api/expenses/batch` adds the ticked rows with one
`createMany`, so all of them or none, in the account's currency, within the 2,000-transaction quota.

## Export & import

- **Export** (a download link; the zip is built while it downloads): Finance, Expenses, Cashflow, Bills,
  Subscriptions and dated To-Do tasks as **CSV** (each amount in its own currency, a subtotal per currency at the
  end, never converted), Notes as **Markdown**, every module as **JSON**, and optionally the files themselves.
  It holds the signed-in admin's own records and no other account's. `lib/storage/exportModels.ts` names every model it
  carries and every one it leaves out, with the reason; `check:exports` fails when the schema gains one in neither.
- **Import**: choose an export zip, see a **preview** (per module: in the file, already here, will be added), then
  **Import** adds only what's missing. Nothing already here is changed. On Vercel the zip can be at most 4.5 MB
  (an export without files). Only records of the account that made the zip are taken. A zip made before December 2026
  doesn't say whose it is and held every account's records, so only the rows already marked with this account's id are
  taken from it; on a rebuilt database where the admin's id has changed, restore the daily database backup instead.
- Accounts, invites, sessions, push keys, logs, help tickets, storage credentials, the Vault, the calendar feed's link
  and thumbnails are never in the zip. Locked banking fields stay
  encrypted and only open with the same `FIELD_ENCRYPTION_KEY`.

## Error log

Errors are kept in `error_logs` in Neon and read in Settings › System Telemetry (admin only, `GET /api/settings/errors`). Browser errors (`components/ErrorReporter.tsx`, the error pages `app/global-error.tsx` and `(dashboard)/error.tsx`) are sent to `POST /api/errors`; server errors come from `src/instrumentation.ts` (`onRequestError`, Node runtime only). Each distinct error is one row, with how often it happened and when it was first and last seen.

What's kept is reduced on the server (`lib/errorLog.ts`, `npm run check:errorlog`): the message's first line only, with digits, emails, quoted text and long tokens replaced, at most 300 characters; the route path without its query, ids replaced by `:id`; the top stack frame; "iPhone Safari"-style platform, never the user agent; the role, never the account; for members, no message at all. A hash of the address (HMAC with `NEXTAUTH_SECRET`) is kept only to rate-limit reports (20 new errors per address per 10 minutes, 300 an hour in all, 8 KB a report). The log keeps at most 2,000 groups: when full, the least recently seen go first. The daily cron deletes a row 30 days after its error was last seen.

## Audit log

Who changed what (Data & Storage, accounts), filtered by admin and by action. The daily cron shows as "Daily cron".

## Accounts

There is one admin, and at most 15 accounts in all (ADR 0010). The admin invites members at `/settings/users`: a
member has their own Budget and Fitness data, within the limits in `lib/quotas.ts`, and every other module refuses
them. A pending invite holds a place. **Deleting a member** needs them deactivated first, your own password and
their name typed exactly; it removes their files from Drive and R2, then the account and every record it owns, and
frees the place. A member changes their own password on `/account`, the admin in Privacy & Security; either way
that account is signed out on its other devices. There must always be at least one working admin (`lib/admins.ts`). Sign-in is
rate-limited: 5 failures per email or 20 per address within 15 minutes (`login_attempts`).

## Configuration

`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET`. Every variable is listed in
`.env.example`.

## Checks

```sh
npm run check:storage       # last-admin rule and the sign-in rate limit
AUDIT_URL=<DEV site> npm run check:storage-api   # 401s, cron secret, admin reset refusals, settings, export
```
