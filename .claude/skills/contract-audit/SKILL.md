---
name: contract-audit
description: Read-only API contract and configuration audit (web and Flutter clients vs route handlers, status codes, error shapes, env vars and feature switches). Use when an API route or its response changes, before a Flutter release, or when asked whether clients and the server still agree. Reports findings, records them, and waits for approval before any fix.
---

# API contract and configuration audit (read-only)

The question: **does every client send what the server expects, and read what it actually returns, on success and on every error? Is every setting the code relies on present, valid and the same everywhere it's used?**

Change nothing during the audit: no client, route, schema, config or dependency. Never print secret values.

## 1. Build the contract from the code

- Server: every `route.ts` under `apps/web/src/app/api/`, every method, its body validation (the module's `parse*` helpers, `zod` in Expenses and Support), its success response and every error it can return.
- Web client: each `fetch("/api/...")` in `apps/web/src`, what it sends and which fields it reads.
- Flutter client: `apps/mobile/lib/services/api_client.dart` and each `fromJson` in `apps/mobile/lib/models/` (the field names, types and nullability it assumes).
- Shared rules: date keys (`YYYY-MM-DD`, `en-CA`), money as numbers with currency, ids as strings, the error envelope (`{ error }`, plus `{ code, message }` for storage and quota errors).

## 2. Compare, endpoint by endpoint

- Path, method and parameter names; required vs optional; types and nullability; enum values (`STATUSES`, categories, roles).
- Fields a client reads that the server never sends, or sends under another name; fields the server added that no client handles.
- Status codes each client treats specially (401 signs out, 403 shows the quota message, 409, 413, 429) against what the route actually returns.
- Error shapes: one client reading `message` where the route returns `error`.
- Pagination, sorting and filters; limits on list size and body size (4.5 MB).
- Old clients: the Flutter app may lag the web; a removed or renamed field breaks it until it's rebuilt.

## 3. Configuration

- Every `process.env.X` against `.env.example`, `docs/deploy.md` and the workflows (`check:env` covers the literal reads; check the rest by hand: names built at runtime, workflow-only secrets).
- Required settings that fail open or fall back silently (`FIELD_ENCRYPTION_KEY`, `CRON_SECRET`, `ADMIN_RECOVERY_KEY`, `NOMINATIM_USER_AGENT`, `NEXTAUTH_URL`).
- Environment differences: Vercel `production` vs CI's throwaway stack (`VERCEL`, `VERCEL_ENV`, `NODE_ENV`), DEV left dropped.
- Feature switches in Settings and preferences (Animations, the Home mascot, display settings): safe defaults, and no state that's both off and still running.
- Hard-coded hosts, ports or Windows paths (CLAUDE.md forbids them).

## 4. Report, then stop

For each finding: **severity** (critical/high/medium/low/info) · **confirmed / suspected / recommendation** · endpoint or setting · client expectation vs server behaviour · file:line on both sides · impact (which screen or app breaks, and when) · recommended fix, and on which side.

Add a short table of contracts confirmed to match, and anything not verifiable without running the app.

Then record it and ask before fixing:
`node .claude/scripts/review-log.mjs --skill contract-audit --files <routes, clients and config audited> --findings <n> --worst <none|low|medium|high|critical> --resolved no`
After approved fixes: re-check both sides and record again with `--resolved yes`.
