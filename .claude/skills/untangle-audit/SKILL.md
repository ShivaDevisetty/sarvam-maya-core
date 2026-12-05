---
name: untangle-audit
description: Read-only structural audit (adapted from caldoai/skills untangle-codebase, MIT). Finds pieces that must change together but don't show it, pieces tied together that change for different reasons, surplus code and special cases, then writes a decision log of fixes for the owner. Use before navigation, token or other cross-cutting work, or when asked "what's tangled here?". Never refactors on its own.
---

# Untangle audit (read-only)

Adapted from [caldoai/skills `untangle-codebase`](https://github.com/caldoai/skills/blob/main/skills/untangle-codebase/SKILL.md) (MIT) to SARVIX's rules. What changed from the original:
- It audits and stops; it doesn't refactor to the end.
- It never removes tests or `*.check.ts` scripts.
- Fixes happen only inside an approved task, as surgical changes with the usual reviews.

## 1. Scope

Audit the area the user names. If none is named, audit the area the current task touches: navigation, tokens, a module or a route. Never audit the whole codebase unless the user asks.

Use `graphify query` first, then read the owning files. `npm run knip` lists unused-code candidates, report only: verify each one against dynamic imports, workflows and scripts before calling it unused.

## 2. List every problem (change nothing)

For each pair of pieces, ask one question: **should these change together?** Write down every place where the code gets the answer wrong, with `file:line`.

**Hidden links: pieces that must change together, but nothing in the code says so**
- Copies of a list or value. In SARVIX these are typically:
  - module lists (`nav-config.ts`, `mobileNav.ts`, the palette, `ModulesPanel.tsx`, Flutter's `phone_navigation.dart`)
  - tokens (`theme/palettes.ts` and `palettes.dart`; `lib/motion.ts` and Flutter's `Motion`)
  - route lists (`pwa.ts` `PRIVATE_PREFIXES`, `admins.ts` `MEMBER_ROUTES`)
- Web and Flutter copies of the same rule, with no `check:*` tying them together.
- Call orders or conventions that callers just have to know.

**Needless links: pieces tied together that change for different reasons**
- Callers that depend on another module's internals.
- Stable code importing something more volatile.
- A shared helper with a parameter only one caller understands.

**Surplus: pieces with no reason of their own to change**
- Pass-through wrappers.
- Config for things that never vary.
- Dead code, confirmed and not just flagged by knip.

**Special cases**
- An `if` for one value.
- A swallowed error.
- A retry or sleep.
- A disabled test.

Each one points to a requirement the design never accounted for.

**Not findings:**
- Separate lists that exist for security. `MEMBER_ROUTES` is the authority for access and must stay independent of any UI list.
- `*.check.ts` scripts.
- Invariants named in CLAUDE.md.

## 3. Decision log

Work out the fixes as if today's requirements were known from the start, and look for the one fix behind several problems. Write each fix above the problems it solves. For each fix, give:
- the files it touches
- the `check:*` that will guard it (new or existing)
- the risk to security, data or permissions
- whether it is needed for the current approved task, or a candidate for later

Save the log in `docs/audits/<date>-untangle-<area>.md`, with no local machine paths.

## 4. Stop and record

Present the log and wait. Fixes go in only:
- inside an approved task, as surgical changes with their reviews, or
- when the owner approves them separately.

Never delete tests, weaken a check or widen access to make a fix fit.

Then record the audit:

`node .claude/scripts/review-log.mjs --skill untangle-audit --files <audited files> --findings <n> --worst <none|low|medium|high|critical> --resolved no`
