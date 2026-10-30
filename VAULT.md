# Password Vault

> **Architecture Update (2026-10-30):** Bitwarden and Vaultwarden are gone. The app has a native CyberArk-style Vault (`/vault`, `apps/web/src/lib/vault/`, `apps/web/src/components/vault/`, `lib/vaultActions.ts`, `lib/vaultUtils.ts`). Credentials are in PostgreSQL (`VaultItem`), encrypted on the server with AES-256-GCM (`FIELD_ENCRYPTION_KEY`), so this is not zero-knowledge. A password leaves the server only after the view password (`/reveal`, `/export`). The unlock is a signed httpOnly cookie with a 10-minute idle lock. Biometric unlock uses the WebAuthn PRF extension. Encrypted backups (`.enc.json`, PBKDF2 100,000 rounds + AES-256-GCM) are made in the browser. The notes below document the legacy prototype architecture for historical reference.

The dashboard's Password Vault was originally a macOS-window-style front end on **Vaultwarden**. Vaultwarden stores and encrypts every
password, password history and attachment. The dashboard keeps only what Vaultwarden doesn't have: reasons, the
activity log and who changed a password.

```
Browser ──HTTPS──> Next.js /api/vault/*  ──127.0.0.1──>  bw serve (bw-admin :8087)
                       │  admin? unlocked? reason?            │  Bitwarden CLI, Administrator's account
                       │  view password?                      └──HTTPS (Caddy, vault.internal)──> Vaultwarden (Drive A)
                       └── Postgres: vault_activity, vault_meta, vault_view_secrets, vault_files
```

## What lives where

| Data | Where |
|---|---|
| Passwords, last 5 old passwords, backup-code files | Vaultwarden only (encrypted with the master password) |
| Type, 2-step on/off and types, change policy | Custom fields on the Vaultwarden item: `pd_type`, `pd_twofa_enabled`, `pd_twofa_types`, `pd_change_policy_days` |
| Collection | Organization **Pi-Dashboard**, collections Personal, Finance, Brand, Dev, Home |
| View password | `vault_view_secrets`: Argon2id hash only |
| Reasons and every action | `vault_activity` (never a password) |
| Who changed a password, when | `vault_meta` |
| Files › Documents › Vault shortcuts | `files` row with `providerPath = vault:<itemId>/<attachmentId>` + `vault_files`; no bytes on disk |

Nothing secret is written to Postgres, to the dashboard logs or to disk. Risk scores are worked out in memory while
the vault is unlocked and only the levels are kept (until it locks).

## One vault, two admins

The dashboard opens one Vaultwarden account: Administrator's (`admin@dashboard.local`), through one `bw serve`
container (`bw-admin`). Both dashboard admins use it, and each must type that master password before the vault opens
for them (signing in to the dashboard alone isn't enough). Everything they do is logged under their own dashboard
account, with their own view password. Admin_Backup's own Vaultwarden account still exists and is a
member of the Pi-Dashboard organization: it is the way in through the web vault (`VW_DOMAIN`) and for Emergency
Access if Administrator's master password is ever lost.

## Two passwords

- **Master password**: Administrator's Vaultwarden one. Typed on the Vault lock screen, passed straight to `bw unlock`, never
  stored. 5 wrong tries block it for 5 minutes.
- **View password**: set in **Settings › Profile & Security › Password Vault**. Asked before every Show, Copy, Change,
  old-version view and file open, after a reason is picked. 5 wrong tries block it for 5 minutes. Every failure is
  logged.

The vault locks for both admins after **10 minutes** without use (a scheduler task checks every minute) and with the
**Lock vault** button. Signing out of the dashboard closes it for you, and locks it when the other admin doesn't have
it open. After a dashboard restart any vault left unlocked is locked.

## Using it

- **Accounts View**: search (every word must match), filter by collection, Add account. Columns: Username, Address, Type, Collection, 2-step, Risk, Last changed (Vaultwarden's revision date, "· due"
  when older than the policy). The address opens the site; **Actions ▾** has Details, Show, Copy and Change password.
- **Details**: Overview (compliance ring, risk and reasons, last 5 activities, last access),
  Details (all properties, the Vaultwarden item ID, backup codes), Activities (everything, with reasons), Versions
  (current + Vaultwarden's last 5, each with Show / Copy).
- **Show** closes after 30 s. **Copy** clears the clipboard after 30 s (browsers allow this only while the page has
  focus). **Open** streams the file once from Vaultwarden into the page; it is never saved.
- **Change password**: 3 suggestions from `bw generate` (2 random, 16 characters; 1 passphrase, 3 words), a 4-bar
  meter, and High-risk passwords (weak, or used on any account or in any history) are refused. The old password goes
  into Vaultwarden's history. Remember to change it on the site too.
- **Risk**: password score +1 at 8, 12 and 16 characters, +1 for 3+ character types, −2 common word, −1 repeats or
  sequences, −2 reused; 0–1 High, 2 Medium, 3–4 Low. Account: High = weak or reused; Medium = 2-step off, fair
  password or change overdue; otherwise Low. (`app/src/lib/vault/risk.ts`, checked by `npm run check:vault`.)

## Monthly export

From the 1st of each month the Vault page and the Dashboard info bar remind you that the monthly export is due.
**Monthly export** (Vault page header) makes one Excel file:

- **Accounts**: every account with its password, address, 2-step, change policy, last changed and risk;
- **Old passwords**: Vaultwarden's history for each account;
- **Report**: counts by risk, accounts with 2-step off, changes due, and this month's activity per admin;
- **Backup codes**: which accounts have a backup-codes file (the files stay in Vaultwarden).

The file is **locked with your view password** (Excel's own file encryption, AES-256): Excel, Numbers and
LibreOffice ask for it before opening. The password is never stored or sent with the file. It is downloaded, and can
also be emailed (SMTP_* in .env, e.g. Gmail with an app password) and/or saved to a storage backend (a drive folder,
Google Drive, Mega), under `vault-exports/`. It needs the vault unlocked, so it can't run by itself: that would mean
storing the master password.

**If everything is lost**, the export is a readable copy: you can look passwords up in it, or rebuild a vault from it.
It is not an exact restore (attachments, IDs and the dashboard's activity don't come back); the exact copy is the
daily backup of Vaultwarden's data to Drive B (DATA_STORAGE.md), and its optional encrypted cloud copy.

## Setup (once per machine)

1. **Admin token.** Make a hash and put it in the root `.env` in single quotes:
   `docker run --rm -it vaultwarden/server:1.37.3 /vaultwarden hash` → `VW_ADMIN_TOKEN='$argon2id$...'`.
   Keep the plain token in your password manager. It is needed only for the bootstrap.
2. **Data folder.** `VW_DATA_HOST` (Drive A on the Pi). Start the stack: `docker compose up -d --build`.
3. **Caddy's local CA.** The Bitwarden CLI only talks HTTPS, so the bw containers reach Vaultwarden as
   `https://vault.internal` through Caddy and must trust Caddy's local root certificate (public part only):
   `docker cp dashboard-caddy:/data/caddy/pki/authorities/local/root.crt docker/bw-cli/caddy-root.crt`
   then `docker compose up -d --force-recreate bw-admin`. The file is git-ignored.
4. **Accounts and organization.** In the app container, with the passwords in the environment for this run only:
   `docker exec -it -e VW_ADMIN_TOKEN_PLAIN=... -e ADMIN_MP=... -e BACKUP_MP=... dashboard-app node scripts/vault-bootstrap.mjs accounts`
5. **One-time CLI login** (`bw serve` waits until this is done):
   `docker exec -it dashboard-bw-admin bw login admin@dashboard.local`, then `docker restart dashboard-bw-admin`.
6. **Collections and Admin_Backup's membership:** run step `org` the same way as step 4. Step `samples` adds 6 sample
   accounts (dev only).
7. Each admin sets a **view password** in Settings › Profile & Security.

## Operations

- **The bw container shares the app container's network** (`network_mode: service:app`), so `bw serve` is reachable
  only on the app's 127.0.0.1. After `docker restart dashboard-app`, restart it too (`docker restart dashboard-bw-admin`);
  when the app container is **recreated** (`docker compose up` after a compose or .env change) it must be recreated:
  `docker compose up -d --force-recreate --no-deps bw-admin` (the login is kept in its volume). Until then the Vault
  shows "Vaultwarden offline".
- **Attachments**: Vaultwarden links attachments on its public `DOMAIN` (`VW_DOMAIN`). For a `localhost` domain the bw
  image forwards that port to Caddy inside the app's namespace (`docker/bw-cli/forward.mjs`). With a real host name
  (on the Pi) it must resolve from inside Docker and use a certificate the bw containers trust.
- **Harmless log noise**: with Vaultwarden 1.37.3 the CLI logs a 404 "key id backfill" error on login, and
  "decryption operation failed" lines while locked. Neither affects the vault.
- **Check the API end to end** (sample data only; it changes the Gmail sample's password):
  `VAULT_MASTER=... VAULT_VIEW=... npm run check:vault-api` in `app/` (signs in with `AUDIT_EMAIL` / `AUDIT_PASSWORD`).
- **Backups**: Vaultwarden's SQLite database, attachments, `rsa_key*` and `config.json` go to Drive B with the Data &
  Storage backup (see DATA_STORAGE.md), together with the vault tables above.

## Emergency Access

If the master password is lost, the vault can't be decrypted: nobody, including the dashboard, can recover it. Set up
Vaultwarden's **Emergency Access** between the two admins in the web vault (Settings › Emergency access: invite the
other admin as a trusted contact with **Takeover** or **View** access and a wait time, e.g. 2 days). The other admin
can request access, and it is granted automatically after the wait unless you reject it. Both accounts are also owners
or members of the Pi-Dashboard organization, so either admin can see every shared account while their own master
password works.

## Limits

- Reasons and the view password apply only in the dashboard. Anyone with a master password can use the
  Vaultwarden web vault or apps directly; those show up in Vaultwarden's own event log, not here.
- Vaultwarden keeps 5 old passwords per item; older ones are dropped by Vaultwarden.
- The backup-codes file can be added when an account is created. To add or replace one later, use the web vault.
