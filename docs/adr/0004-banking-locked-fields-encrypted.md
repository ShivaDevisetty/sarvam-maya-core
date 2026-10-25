# 0004. Banking locked fields are encrypted in the app

- Status: accepted
- Date: 2026-09-26

## Context

Banking & Accounts stores account numbers, routing numbers and loan numbers. Vault data stays in Vaultwarden (ADR 0001), but these are ordinary module fields the user wants next to each account. Plain text in Postgres would expose them to anyone with a database dump or backup.

## Decision

- Locked fields are encrypted with AES-256-GCM in `apps/web/src/lib/fieldCrypto.ts` before they reach Postgres, using `FIELD_ENCRYPTION_KEY` (32 random bytes, base64) from `.env`. Columns are named `<field>Enc`.
- The API never returns them in lists; it returns a `has<Field>` flag. A value is shown only through `POST /api/banking/<section>/<id>/reveal`, which needs the user's account password (5 wrong tries per 10 minutes) and writes an activity-log entry without the value.
- Financial documents are stored under `storage/<userId>/banking/` with their own table, not in `FileRecord`, so the Banking permission governs them and the Files permission does not.
- The data export leaves the encrypted columns out.

## Consequences

- The key must move with the database to wherever sarvam-maya-core runs (see `docs/deploy.md`) and be backed up separately. Losing it loses those values for good; there is no recovery path.
- Rotating the key needs a one-off re-encrypt script, which does not exist yet.
- Documents and the other Banking columns are not encrypted at rest; only the locked fields are. Full-disk encryption on the sarvam-maya-core server was to cover the rest (since ADR 0005, documents sit in Google Drive).
