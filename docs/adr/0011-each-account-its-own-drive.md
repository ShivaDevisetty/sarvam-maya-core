# 0011. Each account stores its files in its own Google Drive

- Status: accepted
- Date: 2026-11-06
- Changes: [0005](0005-hosted-on-vercel-neon-drive.md) (one app-wide Drive becomes one Drive per account)

## Context

ADR 0005 put every uploaded file into one Google Drive, connected once by the admin. With up to 14 members (ADR 0010), that Drive would hold other people's Fitness reports and Spending logos. That costs the host storage, puts members' private files in someone else's account, and doesn't fit a $0 setup where each person brings their own free 15 GB. Fitness also tried a Cloudflare R2 bucket on the host's account first, with the same problem.

## Decision

- Every account connects its own Google Drive with the `drive.file` scope:
  - The admin connects in Settings › Data & Storage.
  - A member connects on `/account`.
  - Either can connect from the phone app.
- The connection is a row in `storage_connections`, one per account (`userId` unique, deleted with the account). The refresh token and folder ids are encrypted with `FIELD_ENCRYPTION_KEY`. The app-wide upload rules stay in the single `storage_settings` row.
  - The migration copied the old app-wide connection to the admin's row before dropping `storage_settings.driveConfigEnc`.
- A file's bytes live in its owner's Drive. Every read, copy, thumbnail, delete and trash purge uses the connection of the file's owner (`FileRecord.userId`), never the caller's or the admin's. The admin's cleanup tools cover only the admin's own files.
- **Uploads:**
  - `/api/files/uploads` accepts members.
  - On Vercel it answers 400 `{ code: "STORAGE_NOT_CONFIGURED" }` until the account has connected a Drive.
  - New Fitness uploads no longer go to R2. Documents already there stay readable.
- `/api/storage/status` returns `{ connected, provider, email? }` for the signed-in account, for the web pages and the phone app.
- **Connecting from the phone app:** the system browser has no sign-in cookie, so:
  - The app asks `/api/storage/drive/ticket` for a two-minute ticket signed with `NEXTAUTH_SECRET`.
  - It opens `/connect?ticket=…` in the browser.
  - `/connect` stores a signed state cookie (account, nonce, return target).
  - `/callback` checks it, saves the connection as that account's, and sends the browser to `sarvixcore://oauth/callback?status=…`.
  - The web flow uses the same signed state, with the account from the session.

## Consequences

- **Cost:** the host pays nothing for anyone's files, and each account's files count against its own Google storage.
- **No Drive, no uploads:** an account without a Drive can't upload on Vercel. Members see this on their Account page, and the upload error says so.
- **Disconnecting:** disconnecting asks Google to revoke the app's access. The files stay in that Drive and come back when the same Google account reconnects. Connecting a different Google account is refused while files are stored in the first.
- **The consent screen:**
  - It must stay "In production". Otherwise every account's token expires after 7 days.
  - Every member sees Google's consent page, and may see an "unverified app" notice, because `drive.file` isn't a sensitive scope and the app isn't verified.
- **Ticket replay:** since 2026-11-07 a ticket works once, and only the account's newest does (`users.driveTicketId`, cleared by `/connect`). Before that, a leaked ticket could be reused within its two minutes to attach someone else's Drive to the account. Whoever opens a leaked link before the app does can still use it; the ticket only travels from the app to the browser.
- **Phone app:**
  - It gains `url_launcher` and `app_links`.
  - It registers the `sarvixcore` scheme on Android and iOS.
  - It has no uploads yet, so it only shows and changes the connection.
