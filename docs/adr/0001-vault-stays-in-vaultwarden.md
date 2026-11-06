# 0001. Vault data stays in Vaultwarden

- Status: superseded by 0005 (passwords moved to Bitwarden), then on 2026-10-27 by the app's native Vault, which keeps passwords in this app's database, server-encrypted; see [0012](0012-native-vault-and-own-storage.md)
- Date: 2026-09-18

## Context

The dashboard needs a password vault. Storing credentials in the dashboard's own PostgreSQL schema would mean reimplementing password storage and putting the most sensitive data next to ordinary module data (recorded from the README).

## Decision

Vault data lives only in Vaultwarden. The dashboard's `/vault` page is a cockpit that links to the secure web vault. No Vault data goes into Prisma models or API responses.

## Alternatives considered

- Vault tables in Prisma: rejected, since it means reimplementing encryption and password handling.

## Consequences

- Vault is Admin-only by default (seed permissions).
- No other feature can read credentials, which keeps the blast radius small.
- Vault availability depends on the Vaultwarden container being up.
