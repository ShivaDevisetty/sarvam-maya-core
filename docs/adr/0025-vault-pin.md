# 0025. A 4-digit vault PIN per device, with the key split between device and server

- Status: accepted
- Date: 2026-11-21

## Context

The owner wants to open the Vault with a 4-digit PIN instead of typing the master password (the "purple vault unlock"
sample). Since ADR 0014 the vault key is sealed by a key derived from the master password (at least 14 characters), and
the server holds only sealed values. Sealing the vault key with a 4-digit PIN instead would let anyone with a copy of the
database (a leak, a backup, someone with database access) try all 10,000 PINs offline and open every entry. The view
password asked before Show / Copy / Change is a check on the server, so it guards the app's screens, not stored data.

## Decision

The PIN opens the vault on one device, as a quick unlock beside the passkey. The master password stays: it sets the PIN
up on each device and is the fallback everywhere.

- On the device: a random salt, PBKDF2-SHA256 (310,000 rounds) over the PIN and salt gives `pinKey`; HKDF of it gives
  `proof`. The device keeps `{ deviceId, salt, sealed }` (`localStorage` `sx-vault-pin`), where `sealed` is the device
  secret (the vault key and the master password's unlock proof, as the passkey keeps) sealed with
  HKDF(`pinKey` ‖ `share`).
- On the server (`vault_pin_devices`): bcrypt of `proof`, the `share` (32 random bytes, sealed with
  `FIELD_ENCRYPTION_KEY`), and a count of tries. `POST /api/vault/pin/unlock` counts each try before checking it, returns
  the share only for the right proof, and deletes the row on the fifth wrong PIN in a row (410). The vault then opens
  through `POST /api/vault/unlock` with the unlock proof, as every other way in does.
- Changing or recovering the master password deletes every device PIN (each held the old unlock proof).

## Alternatives considered

- The PIN replaces the master password: anyone with the database opens the vault in seconds. Refused.
- PIN kept only on the device (like the passkey's PRF key): a stolen laptop's browser storage could be guessed offline
  with no limit on tries.
- PIN checked only by the server: the server, or a copy of its database, could test PINs offline against the verifier.
  Here the verifier needs the device's salt to be tested at all, and the share is sealed with a key outside the database.

## Consequences

- Day to day the vault opens with four digits on a device where it was set up.
- A copy of the database lacks each device's salt and sealed secret; a device lacks the server's share and gets five
  tries. Both together (the device and the server's database and its encryption key) are needed to open it.
- Up to 10 devices per account (`MAX_PIN_DEVICES`). Clearing the browser's site data removes the PIN on that device.
- The view password still guards each entry's Show / Copy / Change.
