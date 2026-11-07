---
name: access-audit
description: Read-only cross-user access audit (IDOR/BOLA, admin/member boundary, auth and session handling, upload and error-leak checks). Use before a release that touches API routes or auth, when adding a module members can use, or when asked "can one account reach another's data?". Reports findings, records them, and waits for approval before any fix.
---

# Cross-user access audit (read-only)

The question: **can one signed-in account read, change, delete, download or learn about another account's data, or an admin's, by changing an id or any other request input?** Up to 15 accounts share this app (ADR 0010), so this is the boundary that matters most.

Change nothing during the audit: no code, config, schema or data. Never run anything against production or a real account. Never print secrets.

## 1. Map the boundary from the code (don't assume)

- Who is asking: `getServerSession(authOptions)` in `apps/web/src/lib/auth.ts` (the jwt callback re-reads role, status and `sessionVersion` on every request).
- What they may do: `isAdmin`, `isAuthorizedUser`, `memberCanOpen` / `roleCanOpen` / `MEMBER_ROUTES` in `apps/web/src/lib/admins.ts`; module guards such as `getFitnessUser`, `getBankingUser`, `journeyUser`, `storageUser`.
- Whose data: `dataOwnerOf(session user id)` for records; the signed-in id for per-account things (profile, password, preferences, trusted device).
- The exceptions CLAUDE.md lists: `/api/cron/*` (Bearer `CRON_SECRET`), `/api/auth/register` (invite), `/api/recover` (recovery key).
- Every client: the web app (`fetch` in `apps/web/src`) and the Flutter app (`apps/mobile/lib/services/api_client.dart`).

## 2. Inventory every route

List every `route.ts` under `apps/web/src/app/api/` and every method in it. For each, trace:
`session → role check → owner scope → id from the request → Prisma query / Drive / R2 → response fields`.

## 3. Check each one

- **Guard before data:** session and role checked before the first Prisma, Drive or R2 call, on every method.
- **Owner in the query, not just the id:** `findFirst/updateMany/deleteMany` with `{ id, userId }` (or an ownership check right after a lookup). `findUnique({ where: { id } })` followed by a write is a finding unless ownership is checked in between.
- **Ids the client chooses:** path `[id]`, query (`?userId`, `?ownerRef`, `?category`), body ids (`fileId`, `accountId`, `categoryId`, `driveFileId`, parent ids). A client id must never prove ownership. Check nested ids too: a category or account from another owner attached to my transaction.
- **Secondary paths:** search, export (`/api/export`, `/api/expenses/export`, `/api/vault/export`), downloads (`/api/files/[id]`, inline previews), thumbnails, notifications, support threads, presigned URLs, Drive connect tickets.
- **Files:** `claimModuleFile` scoping, `files` records vs the owner's own Drive, `appProperties.owner`, LOCAL paths (`localPathOf`), R2 keys prefixed `uploads/<own id>/`.
- **Admin-only UI and data** left out of a member's HTML (View-layer isolation in CLAUDE.md), and admin APIs refusing members server-side.
- **Leaks without access:** different status codes or messages for "exists but not yours" vs "doesn't exist", user enumeration (sign-in timing, register, invites), raw error text in 500s, sensitive fields in list responses (Vault passwords, `*Enc`, tokens).
- **Auth hygiene:** rate limits (sign-in, recovery, password change, register, invite use), session revocation, trusted-device cookie, cookie flags, open redirects (`returnUrl`, callback URLs).
- **Uploads:** type and size checked from the stored file, not the name; never executed or served as HTML (`sandbox` CSP, `nosniff`).

## 4. Prove it safely

Static tracing first. If a finding needs proof with two accounts, write it as a case for `apps/web/scripts/support-smoke.mjs`, which runs in CI against a throwaway database with throwaway members. Never against the live site.

## 5. Report, then stop

For each finding: **severity** (critical/high/medium/low/info) · **CONFIRMED / POTENTIAL / SAFE / NOT AUDITABLE** · endpoint and method · file:line · attacker-controlled input · the check that's missing · evidence (the minimum code) · impact (whose data, which action) · recommended fix.

End with a coverage table (route → guard → owner scope → client ids → result), the shortest realistic attack paths, what needs human verification, and a cross-user isolation score out of 100, with the reasons.

Update `docs/security.md` from the results: new or changed routes in the attack surface, threats that changed, the open findings (and drop fixed ones). It must claim only protections the code actually has.

Then record it and ask before fixing:
`node .claude/scripts/review-log.mjs --skill access-audit --files <routes and libs audited> --findings <n> --worst <none|low|medium|high|critical> --resolved no`
After approved fixes: re-check those routes and record again with `--resolved yes`.
