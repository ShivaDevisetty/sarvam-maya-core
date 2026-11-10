# 0014. Vault entries encrypted in the browser

- Status: accepted (release 1 built 2026-11-07; release 2a, the move, built 2026-11-10; release 2b follows)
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
owner then chooses the new one. Release 2 comes in two parts:

- **2a, the move** (`/api/vault/move`, `lib/vault/move.ts`, `components/vault/MoveCard.tsx`). While format 1 entries
  remain, the vault shows a card: export a backup, tick that it's done, and enter the master password. The browser
  sends the unlock proof; the server checks it as `/unlock` does (wrong tries count towards the five) and hands back
  the next 50 format 1 entries opened. The browser seals each with the vault key, opens it again to check it, and
  sends them back with the `updatedAt` it was given. In one transaction the server swaps each entry only where it is still the owner's,
  still format 1 and unchanged; anything edited meanwhile is skipped and comes round on the next run. The browser
  then reloads the list, opens every moved entry and checks it holds the same secret. Entries the server key can't
  open are left as they are and counted. Running it again picks up whatever is left. The format 1 read path stays.
- **2b, after the owner confirms 2a:** imports sealed in the browser, the server refusing format 1, the
  zero-knowledge claim in the docs, and a reminder to delete the plaintext export.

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
- Imports still arrive as format 1 until release 2b; running the move again after an import moves them too.
- Key rotation (`reencrypt-fields.mjs`) writes a vault entry only while it is still format 1, so an entry moved during
  a rotation stops the rotation (nothing changes) instead of being overwritten; run the rotation again.
- During the move, each format 1 entry's secret reaches the browser once more, after the master password's proof (the
  view password isn't asked: the master password is the stronger of the two). Each batch is logged as `move-read`
  and `move` in the vault's activity. `scripts/vault-smoke.mjs` is an older local-stack script that
  still sends the master password; it isn't run in CI.
- `lib/vault/webauthn.ts` is older unused code (the app imports `lib/webauthnVault.ts`); left as it was.
