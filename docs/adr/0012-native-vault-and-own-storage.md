# 0012. Passwords in the native Vault, files in each account's own storage

- Status: accepted
- Date: 2026-11-07
- Supersedes: [0001](0001-vault-stays-in-vaultwarden.md)
- Records: [0011](0011-each-account-its-own-drive.md) as the storage model for the web app and the phone app

## Context

ADR 0001 kept passwords out of the app, in Vaultwarden, and ADR 0005 moved them to Bitwarden. Since 2026-10-27 the app has its own Vault at `/vault`, so ADR 0001 no longer describes what runs. Files moved too: from one app-wide Google Drive (ADR 0005) to each account's own Drive (ADR 0011). Reviewers reading the ADRs in order found both out of date.

## Decision

- **Passwords:**
  - The native Vault keeps credentials in this app's database (`VaultItem`).
  - Each secret is encrypted on the server with AES-256-GCM using `FIELD_ENCRYPTION_KEY` (`lib/fieldCrypto.ts`).
  - It is **not** zero-knowledge: whoever holds that key and the database can read them.
- **Vault access:**
  - A master password (bcrypt hash) opens the Vault for 10 idle minutes through a signed httpOnly cookie.
  - Biometric unlock (WebAuthn PRF) wraps the master password where the device supports it.
  - A password reaches the browser only through the routes that check the view password (`/reveal`, `/export`). List and detail responses never carry one.
  - Encrypted backups are made in the browser (PBKDF2 + AES-256-GCM).
- **Files:**
  - Bring-your-own storage (ADR 0011), the same on the web app and in the Flutter app.
  - Each account's Google Drive connection is one encrypted row in `storage_connections`.
  - A file is always read, copied and deleted with its owner's connection.
  - `/api/storage/status` is the one status both clients read.
  - The host stores no one's file bytes.
- **Member file limit:** a member may keep 500 files (the Trash not counted, `MEMBER_FILE_LIMIT`). Every file is still a row in Neon, so the limit protects the free 0.5 GiB. The admin is exempt.

## Alternatives considered

- **Keep an external password manager:** rejected. It needs a separate service, and the admin wanted one app.
- **Client-side (zero-knowledge) encryption for the Vault:** not done for now. Search, import and the biometric flow are simpler with server-side keys, and the trade-off is stated wherever the Vault is described.

## Consequences

- **The encryption key:** `FIELD_ENCRYPTION_KEY` must never change or leak. Losing it loses every Vault password, every locked Banking field and every Drive connection.
- **Backups:** a Neon backup holds Vault secrets in encrypted form only, so it is safe to keep but useless without the key.
- **Members at the limit:** they must delete files on the web app to upload more. The phone app tells them so.
