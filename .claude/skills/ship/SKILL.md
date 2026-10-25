---
name: ship
description: Validate the current changes end to end and prepare them for commit or PR. Use when the user says to ship, commit, or open a PR for finished work.
---

# Ship

Invoking this skill is the user's request to commit. Pushing and opening a PR happen only if they also asked for it.

## Steps

1. **Inspect state:** `git status`, `git diff --stat`. The worktree may contain unrelated uncommitted work. Identify which changes belong to this task and ask the user if it's unclear which to include.
2. **Validate**, running only what applies to the changed files, from `apps/web/` where relevant:
   - TypeScript/React/API: `npm run build`
   - Prisma schema: `npx prisma validate`, `npx prisma generate`, and confirm a migration exists under `apps/web/prisma/migrations/` for any schema change
   - Docker/compose: `docker compose config`
3. **Secrets check:** confirm no `.env`, `exit`, `exit.pub`, `storage/` data, `node_modules`, or `.next` is staged.
4. **Review** the staged diff for leftover debug code, unrelated edits, and drive-by formatting. Suggest `/module-audit` if a module or API route changed and hasn't been audited.
5. **Docs:** if behavior, setup steps, env vars, or the module list changed, update `README.md` and `.env.example` to match.
6. **Commit** with a concise message explaining why, staging specific files (not `git add -A`). Follow the attribution rules in the session's system reminder.
7. **PR** (only if asked): push the branch and open it with `gh pr create`, summarizing what changed and how it was verified.

## Rules

- If any validation fails, stop, report the real output, and do not commit unless the user says to proceed. Distinguish failures caused by this change from pre-existing ones.
- Never use `--no-verify`, force-push, or commit to `main` directly without the user's say-so.
- Report exactly what was run and what was not.
