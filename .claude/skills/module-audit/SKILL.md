---
name: module-audit
description: Security and convention audit of a dashboard module or API route (auth, permissions, ownership scoping, validation, secrets). Use after adding or changing a module, API route, or Prisma model.
---

# Module Audit

Audit the module or route the user names (or the modules touched in `git diff` if none is named) against this project's rules. Report findings; only fix if the user asks.

## Checklist

**Authentication and authorization** (every file under `apps/web/src/app/api/<module>/`)
- Calls `getServerSession(authOptions)` and rejects unauthenticated requests (401).
- Checks `isAdmin(role)` after `getServerSession(authOptions)` before any DB access, on every method (403); `/api/cron/*` instead checks `Authorization: Bearer <CRON_SECRET>` in constant time.
- Scopes records to `dataOwnerOf(session user id)`; per-account settings use the signed-in account's own id.
- Runs both checks before any Prisma call.
- Page files under `(dashboard)/<module>/` gate access consistently with the Sidebar's permission behavior.

**Ownership and data scoping**
- User-owned records are filtered by the session user's ID on reads, and updates/deletes can't target another user's record by guessing an `[id]` (check `where` includes the owner, not just the id).
- Shared modules (Family, Calendar) follow their intended sharing rules; queries scope by the data owner (`dataOwnerOf`), never a raw session id; access checks use the signed-in id.

**Input validation**
- Request bodies and query params validated explicitly before use. No raw `req.json()` values passed into Prisma.
- Numeric/date parsing handles invalid input without throwing a 500.

**Secrets and sensitive data**
- No Vault/password data in Prisma models, API responses, or logs.
- No secrets, keys, or `.env` values in code, client bundles, or committed files. Client code only uses `NEXT_PUBLIC_` vars intentionally.
- File uploads (`api/files`): path traversal prevented, stored under `storage/`, size/type limits considered, downloads permission-checked.

**Conventions**
- Uses the Prisma singleton `apps/web/src/lib/prisma.ts`.
- Activity log recorded where sibling modules do so.
- No new dependency or paid/cloud-only service.

## Output

A findings list ranked by severity (High / Medium / Low), each with `file:line`, the concrete failure scenario (e.g. "another account can PATCH /api/notes/<other user's id>"), and a suggested fix. End with "No issues found" for any checklist section that is clean. Do not invent findings.

## Record

When the audit is done, record it (the Stop hook and CI look for this): `node .claude/scripts/review-log.mjs --skill module-audit --files <audited paths or globs, comma-separated> --findings <count> --worst <none|low|medium|high|critical> --resolved <yes|no>`. After fixing the findings, record again with `--resolved yes`: a record covers only the file content it saw.
