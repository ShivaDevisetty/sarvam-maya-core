# Data & Storage

Settings › Data & Storage (`components/storage/*`, API `api/storage/*`). Both admins see and change everything; every
change is written to the audit log. Hosting and setup: `docs/deploy.md`.

## Where data lives

| Data | Where |
|---|---|
| Every module's records | Postgres: Neon in production, the local container in development |
| Uploaded files | Google Drive, in the app's `sarvam-maya-core` folder (`Files`, and `Banking` for Net Worth documents). In development without Drive, a local folder (`LOCAL_STORAGE_PATH`, default `./storage`) |
| Photo thumbnails | `file_thumbs` (small JPEGs, made the first time a photo is shown) |
| Passwords | Native Vault (`/vault`), AES-256-GCM encrypted |

`FileRecord.provider` says where a file's bytes are (`GOOGLE_DRIVE` or `LOCAL`) and `providerPath` is the Drive file
id or the local path. All reads and writes go through `lib/storage/backends.ts`; Drive itself is `lib/storage/googleDrive.ts`
(REST API, `drive.file` scope, no SDK).

## Uploads

The browser asks `/api/files/uploads` where to send the bytes (`lib/uploadClient.ts` does this for every page):

1. The server checks names, sizes and types first (the Uploads settings below, the shelf, the folder).
2. With Drive connected it opens one resumable upload per file, tagged with the owner, folder and shelf; the browser
   PUTs the file straight to Google (a Vercel function takes at most 4.5 MB), then `/api/files/uploads/finish`
   records it using Drive's own name, size and type.
3. Without Drive (development), the files are POSTed to `/api/files` as before. On Vercel uploads are refused until
   Drive is connected.

Module documents (My IDs proofs, Fitness reports, Net Worth statements, Spending logos) are uploaded into their
Records folder the same way; the module then links the file by id. A file the module refuses goes to the Trash.

Settings: maximum size per file, allowed extensions, and thumbnails on or off.

Downloads stream through `/api/files/<id>` from Drive or disk, with Range support so videos seek.

## Google Drive

**Connect Google Drive** runs Google's consent page and back (`/api/storage/drive/connect` → `/callback`, with a
state cookie). The refresh token, account and folder ids are stored encrypted (`storage_settings.driveConfigEnc`,
`FIELD_ENCRYPTION_KEY`) and never sent to the page. Reconnecting the same account keeps its folders; switching to
another account is refused while files are stored in the first one.

## Backups

- **Database:** no automatic backup for now; the weekly GitHub Actions backup to Drive was removed on 2026-10-24 and
  comes back when the app is finished (`docs/deploy.md` section 5). Meanwhile: Export, and Neon's own history.
- **Files** are already in Drive. For a copy elsewhere, use Export with files.

## Cleanup

- **Clear thumbnails**: they are made again when photos are viewed.
- **Trash**: deleting a file in Files moves it here. Restore, delete for good, or empty; the daily cron
  (`/api/cron/daily`) empties what was trashed more than N days ago (default 30).
- **Find large files** (the 50 biggest) and **Find duplicates** (same size, then SHA-256, within the request):
  results first; ticked files go to the Trash only after you confirm. For duplicates the oldest copy is kept unless
  you change the ticks.

## Export & import

- **Export** (a download link; the zip is built while it downloads): Finance, Expenses, Cashflow, Bills,
  Subscriptions and dated To-Do tasks as **CSV** (each amount in its own currency, a subtotal per currency at the
  end, never converted), Notes as **Markdown**, every module as **JSON**, and optionally the files themselves.
- **Import**: choose an export zip, see a **preview** (per module: in the file, already here, will be added), then
  **Import** adds only what's missing. Nothing already here is changed. On Vercel the zip can be at most 4.5 MB
  (an export without files).
- Accounts, sessions, logs, storage credentials and thumbnails are never in the zip. Locked banking fields stay
  encrypted and only open with the same `FIELD_ENCRYPTION_KEY`.

## Audit log

Who changed what (Data & Storage, accounts), filtered by admin and by action. The daily cron shows as "Daily cron".

## Accounts

There are exactly two accounts, both full admins: Administrator and Admin_Backup. **Reset the other admin's
password** (Settings › Admin & system) needs your own password and their name typed exactly; your own password is
changed in Profile & Security. There must always be at least one working admin (`lib/admins.ts`). Sign-in is
rate-limited: 5 failures per email or 20 per address within 15 minutes (`login_attempts`).

## Configuration

`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET`, `LOCAL_STORAGE_PATH`. Every
variable is listed in `.env.example`.

## Checks

```sh
npm run check:storage       # last-admin rule and the sign-in rate limit
npm run check:storage-api   # against the running app: 401s, cron secret, admin reset refusals, settings, export
```
