# 0014. Vault entries encrypted in the browser

- Status: accepted (release 1 of 2 built 2026-11-07; release 2, moving the older entries, is next)
- Date: 2026-11-07

## Context

The Vault (ADR 0012) sealed every entry on the server with `FIELD_ENCRYPTION_KEY`, and the browser sent the master
password to `/api/vault/unlock`, where it was checked with bcrypt. Anyone who held the server's key and the database
could read every password, and the master password passed through the server on every unlock. The first unlock also set
whatever was typed as the master password. The owner asked for a master password that encrypts in the browser and is
never sent to the server.

## Decision

Entries are sealed in the browser with a random 256-bit vault key (`apps/web/src/lib/vault/crypto.ts`):

- **Master password:** PBKDF2-SHA256 (600,000 iterations or more, a random salt per account) gives 256 bits; HKDF turns
  them into a key that seals the vault key and, separately, an unlock proof. The server stores the sealed vault key and
  `bcrypt(proof)` (`vault_keys`, `vault_view_secrets.masterPwHash`), so it can count wrong tries and lock the vault
  after five without ever seeing the password. At least 14 characters, not a common password or the account's name
  (`masterPasswordProblem`).
- **Recovery key:** 160 random bits shown once as 32 characters in groups of four, sealing the vault key a second
  time. The proof is also kept sealed with the vault key, so the recovery key can recover it and set a new master
  password (`PUT /api/vault/key`).
- **Passkeys:** where the authenticator supports the WebAuthn PRF extension, its output seals the vault key and proof
  on that device (`lib/webauthnVault.ts`). Elsewhere the master password alone opens the vault. Changing the master
  password or recovering turns passkeys off; they hold the old proof.
- **Entries:** a format 2 entry (`vault_items.format`) holds the browser's ciphertext; title, username and category stay
  readable for the list and search, as before. Password history lives inside the sealed value (20 kept). Risk
  notices for these entries are worked out in the browser, so only while the vault is open.
- **Routes:** `GET/POST/PUT /api/vault/key`; `/api/vault/unlock` takes the proof once a key exists; account routes pass
  sealed values through and refuse plain secrets for format 2 entries, and refuse plain new entries once the key is set
  up. Key rotation (`reencrypt-fields.mjs`) skips format 2 entries.

Release 1 (this one): the key, browser unlock, recovery, passkeys, and new entries as format 2. Older entries stay
format 1 (server-sealed) and keep working. An existing master password opens the vault one last time, and the
owner then chooses the new one. Release 2: a one-time move of format 1 entries into format 2, after a Vault export;
once it's verified, delete that plaintext export.

## Alternatives considered

- **Argon2id instead of PBKDF2:** stronger against GPUs, but WebCrypto has no Argon2, so it would need a WebAssembly
  dependency. PBKDF2 at 600,000 iterations follows OWASP's 2023 guidance.
- **Keep the server key and only hash the password in the browser:** the server could still read every entry.
- **No recovery key:** simpler, but a forgotten password would lose the vault.

## Consequences

- The server, its key and a database copy no longer reveal format 2 entries. The view password stays as an audit gate
  (each Show, Copy and Change is logged), not as protection.
- A forgotten master password with no recovery key loses the vault for good. The owner must keep the recovery key
  offline.
- Imports still arrive as format 1 until release 2. `scripts/vault-smoke.mjs` is an older local-stack script that
  still sends the master password; it isn't run in CI.
- `lib/vault/webauthn.ts` is older unused code (the app imports `lib/webauthnVault.ts`); left as it was.
