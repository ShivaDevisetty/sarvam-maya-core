# Codex instructions for sarvam-maya-core

`CLAUDE.md` is the project-wide source of truth. This file adds Codex-specific
workflow only; it must not contradict `CLAUDE.md`, `GEMINI.md`, `DESIGN.md`, or
`AGENTS.md`.

## Before work

- Read `CLAUDE.md`, `docs/pending.md`, and the relevant section of
  `docs/ai-reference.md`. Read `DESIGN.md` before UI work.
- Tell the user about any Section A item in `docs/pending.md` due within 14
  days.
- Preserve existing user changes. Inspect `git status` before editing and never
  revert unrelated work.
- Search the code map first when available; otherwise use `rg`/`rg --files`.
- Check `docs/prd.md` before proposing a feature and existing ADRs before
  changing architecture, storage, auth, or schema.

## Codex skills

- Project-local Codex skills live in `.agents/skills/`. The shared Ponytail skills there are copies of `.claude/skills/` (the source): after changing one, run `node scripts/check-skills-sync.mjs --write`. Codex keeps its own `ponytail`, `ponytail-help` and `ponytail-update`; `check:skills` fails on any other drift.
- Use the smallest matching skill. Do not copy Codex skills into `.claude/` or
  modify Claude routing unless the user explicitly asks.
- For multi-file edits or shared paths, use `what-could-break` first. Prove the
  key safety assumption with the narrowest runnable check.
- For reviews, use `code-review-and-quality`; for security-sensitive work also
  use `security-and-hardening`; for CI changes use `ci-cd-and-automation`; for
  removals or migrations use `deprecation-and-migration`.
- Keep Ponytail active for coding tasks: delete before adding, reuse existing
  helpers, prefer standard-library/native behavior, and avoid speculative
  abstractions.

## Implementation rules

- Make the smallest change that satisfies the request. Do not add dependencies
  or parallel implementations without evidence they are needed.
- Validate untrusted input at boundaries. Preserve auth, ownership scoping,
  encryption, rate limits, and accessibility requirements from `CLAUDE.md`.
- Follow the existing Next.js, Prisma, Tailwind, NextAuth, storage, and
  `AppIcon` patterns. Keep route handlers thin and shared logic in `src/lib/`.
- Do not run Docker, a local database, or a local app server. Use checks and
  builds locally. DEV is dropped (since 2026-11-07, `CLAUDE.md` › Pipelines):
  database-backed verification is PROD's Build & test stage against CI's
  throwaway database, and the CI screenshots.
- Ask before destructive actions or anything against Neon, Vercel, Google
  Drive, or Git history. Never commit, push, or open a PR unless asked.

## Verification

- Add or update one focused `*.check.ts` assertion for non-trivial logic.
- Run the narrowest relevant check immediately after the first substantive edit.
- Run type-check/build/checks in the order and environment documented by
  `CLAUDE.md`; report pre-existing failures separately.
- UI changes require the applicable UI review checks (and, for a look in a
  real browser, CI's screenshots; never point a browser at production).
- Review the final diff, changed-file list, and worktree status before handing
  back. Do not claim a check passed unless it actually ran.

## Communication

- Lead with the outcome, then the evidence and remaining risks.
- Keep updates concise during work and link every referenced workspace file,
  folder, or symbol with an absolute Markdown path.
- State assumptions, skipped work, and blockers plainly. Never hide uncertainty
  behind a confident summary.
