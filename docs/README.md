# Docs

> Status: Active · Last verified: 2026-11-28 · The map of every document, by purpose

Everything about how Sarvix Core is built, run and decided. The app is in [`../apps/web`](../apps/web) and the phone app
in [`../apps/mobile`](../apps/mobile); what it is and how to start is in the [main README](../README.md).

## Where to start

1. [CLAUDE.md](../CLAUDE.md): the rules for any change, by a person or an AI agent. It wins over every other document.
2. [pending.md](pending.md): the single status record (current state and handover, release prerequisites, backlog).
3. [ARCHITECTURE.md](ARCHITECTURE.md): how the system fits together, in plain words first.
4. [change-checklist.md](change-checklist.md): what to go through before a change is done.

**Precedence when documents disagree:** the owner's own words, then [CLAUDE.md](../CLAUDE.md), then the ADRs, then
[DESIGN.md](../DESIGN.md) for UI, then the rest. The code is the source when a document and the code disagree; fix the
document. Agent entry points [AGENTS.md](../AGENTS.md), [CODEX.md](../CODEX.md), [GEMINI.md](../GEMINI.md) and
[.github/copilot-instructions.md](../.github/copilot-instructions.md) all defer to CLAUDE.md.

## By purpose

| Purpose | Document |
|---|---|
| Product: what it is, who uses what, what's out of scope | [prd.md](prd.md) |
| Status, handover, roadmap, known bugs | [pending.md](pending.md) |
| What a public or paid launch would need (nothing authorized) | [PUBLIC-LAUNCH-ROADMAP.md](PUBLIC-LAUNCH-ROADMAP.md) |
| Architecture and the mental model | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Module-by-module notes and runbooks | [ai-reference.md](ai-reference.md) |
| Who reaches which screen; screen states; data-flow diagrams | [app-flow.md](app-flow.md) |
| Data: where it lives, schema at a glance, uploads, backups, retention | [data-storage.md](data-storage.md), the [Prisma schema](../apps/web/prisma/schema.prisma) |
| Security: threat model, trust boundaries, input and output, attack surface, open findings | [security.md](security.md) |
| Hosting, releases, backups and restore, rollback, limits | [deploy.md](deploy.md) |
| What proves each module works | [test-plan.md](test-plan.md) |
| Before calling a change done | [change-checklist.md](change-checklist.md) |
| Things left for when the app is done | [launch-checklist.md](launch-checklist.md) |
| Design system | [DESIGN.md](../DESIGN.md); Pearl Aurora capabilities, tests and prompts in [pearl-aurora/](pearl-aurora/README.md) (ADR 0029) |
| Environment variables | [.env.example](../.env.example) (every variable, commented), [deploy.md](deploy.md) for where each is set |
| Icons and category pictures | [icon-sources.md](icon-sources.md), [category-icon-packs.md](category-icon-packs.md) |
| Free services checked and in use | [free-resources.md](free-resources.md) |
| Finance work (29 features, invariants, QA) | [finance/](finance/) (start at [feature-matrix.md](finance/feature-matrix.md)) |
| Phone navigation and Settings designs | [mobile-ui/](mobile-ui/README.md), [settings-redesign/](settings-redesign/README.md) |
| App Store and Google Play readiness (review only) | [store-submission-checklist.md](store-submission-checklist.md) |
| iPhone top-edge clearance and the PWA blur report | [ios-top-edge.md](ios-top-edge.md) |

**Historical** (kept for evidence, not kept current): [audits/](audits/) (22 Nov 2026 unused-code audit and cleanup
plan), the finance pass reports in [finance/](finance/) other than the feature matrix and release readiness,
[reference/](reference/) (an HTML mock-up), [screenshots/](screenshots/README.md) (how to take them).

## Decisions

Every lasting decision is an ADR in [adr/](adr/), started from [0000-template.md](adr/0000-template.md). The ADRs are
the record; this index only points to them. Statuses are the ADRs' own.

| ADR | Decision | Status | Date |
|---|---|---|---|
| [0001](adr/0001-vault-stays-in-vaultwarden.md) | Vault data stays in Vaultwarden | superseded (0005, then the native Vault, 0012) | 2026-09-18 |
| [0002](adr/0002-penpot-not-adopted.md) | Penpot evaluated and not adopted | accepted | 2026-09-18 |
| [0003](adr/0003-chatbot-removed.md) | Chatbot removed | accepted | 2026-09-18 |
| [0004](adr/0004-banking-locked-fields-encrypted.md) | Banking's locked fields encrypted in the app | accepted | 2026-09-26 |
| [0005](adr/0005-hosted-on-vercel-neon-drive.md) | Hosted on Vercel, Neon and Google Drive | accepted; files changed by 0011 | 2026-10-23 |
| [0006](adr/0006-flutter-client.md) | Flutter client for web, Android and iPhone | accepted in part | 2026-10-24 |
| [0007](adr/0007-cashew-budget.md) | Money › Budget is the real Cashew app | superseded by 0019 | 2026-10-25 |
| [0008](adr/0008-cashew-style.md) | The whole app uses Cashew's style | accepted; colours superseded by 0024 | 2026-10-24 |
| [0009](adr/0009-dev-and-prod.md) | Two environments, DEV and PROD, with staged pipelines | accepted (DEV dropped since 2026-11-07, per CLAUDE.md) | 2026-10-25 |
| [0010](adr/0010-one-admin-fifteen-accounts.md) | One admin, 15 accounts, sessions the admin can end | accepted | 2026-10-30 |
| [0011](adr/0011-each-account-its-own-drive.md) | Each account stores its files in its own Google Drive | accepted | 2026-11-06 |
| [0012](adr/0012-native-vault-and-own-storage.md) | Passwords in the native Vault, files in each account's storage | accepted | 2026-11-07 |
| [0013](adr/0013-trusted-browsers-and-recovery.md) | Trusted browsers past the sign-in lock, and unblockable recovery | accepted | 2026-11-07 |
| [0014](adr/0014-vault-browser-encryption.md) | Vault entries encrypted in the browser | accepted (release 2b to come) | 2026-11-07 |
| [0015](adr/0015-installed-web-app.md) | The web app, installed, on every device | accepted | 2026-11-07 |
| [0016](adr/0016-brand-logos.md) | Brand logos from a fixed list, fetched by the server | accepted | 2026-11-14 |
| [0017](adr/0017-search-everything.md) | Search everything | accepted | 2026-11-14 |
| [0018](adr/0018-modular-home-and-sidebar.md) | Modular Home and a resizable sidebar | accepted | 2026-11-14 |
| [0019](adr/0019-native-budget.md) | One native Budget for every account | accepted | 2026-11-15 |
| [0020](adr/0020-loans-interest-and-proof.md) | Loans: people first, interest, payments and proof | accepted | 2026-11-15 |
| [0021](adr/0021-cashflow-and-wealth.md) | Cashflow for daily money, Wealth for the balance sheet | accepted | 2026-11-15 |
| [0022](adr/0022-calendar-redesign-and-feed.md) | Calendar: shaded month, day panel, private feed | accepted | 2026-11-16 |
| [0023](adr/0023-contacts-removed.md) | Contacts is removed | accepted | 2026-11-17 |
| [0024](adr/0024-vertix-look.md) | Vertix (Sarvix) replaces Cashew's look | accepted; colours, depth and motion superseded by 0029 | 2026-11-20 |
| [0025](adr/0025-vault-pin.md) | A 4-digit vault PIN per device, key split between device and server | accepted | 2026-11-21 |
| [0026](adr/0026-cashflow-currencies-quick-expense-reconciliation.md) | Cashflow: CAD, GBP, AUD and MXN, regional payment labels, encrypted references, Quick Expense, statement reconciliation | accepted | 2026-11-29 |
| [0027](adr/0027-reconciliation-history.md) | Reopening a reconciled period keeps its history | accepted | 2026-12-01 |
| [0028](adr/0028-member-profile-and-preferences.md) | Members edit their own profile and preferences | accepted | 2026-12-01 |
| [0029](adr/0029-pearl-aurora.md) | Pearl Aurora look, navigation model, motion tokens, prototype placeholders, Brand Kit V3.2 | accepted | 2026-12-04 |
| [0030](adr/0030-solar-icons.md) | Solar icons on web and Flutter in six styles, with icon style and colour per account | accepted | 2026-12-05 |
| [0031](adr/0031-startup-branding-and-logo-motion.md) | Branded native launch screens; four logo motion concepts built from the kit mark's own segments (previews) | accepted; concept to be chosen | 2026-12-06 |

Decisions made since without an ADR yet (recorded where they were made): the category icon packs (28 Nov 2026,
[category-icon-packs.md](category-icon-packs.md)). Interface icons: ADR 0030 (Solar), which replaced the Two-colour-only rule.

## Documentation responsibilities

The 15-file "vibe coding" documentation checklist, mapped to where each responsibility already lives, so nothing is
written twice.

| Responsibility | Lives in |
|---|---|
| Constraints for AI agents | [CLAUDE.md](../CLAUDE.md) (security, invariants, hosting, destructive actions, continuity) |
| Architecture | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Decisions | [adr/](adr/) and the index above |
| Flows | [app-flow.md](app-flow.md) |
| Agent instructions | [CLAUDE.md](../CLAUDE.md), with [AGENTS.md](../AGENTS.md), [CODEX.md](../CODEX.md), [GEMINI.md](../GEMINI.md), [copilot-instructions.md](../.github/copilot-instructions.md) |
| Handover | [pending.md › Current state](pending.md#current-state-handover) |
| Checklist | [change-checklist.md](change-checklist.md) |
| Bugs | [pending.md](pending.md) (P-items) |
| Roadmap | [pending.md › Current state](pending.md#current-state-handover) and its backlog |
| Rollback | [deploy.md §3c](deploy.md#3c-roll-back-and-change-the-encryption-key) |
| Dependencies | The manifests and lockfiles, Credits (`apps/web/src/data/credits.json`), CLAUDE.md › Dependencies and provenance |
| Diffs | Git history and `.claude/review-log/` (no separate file) |
| Environment template | [.env.example](../.env.example), [deploy.md](deploy.md) |
| AI models | CLAUDE.md › Dependencies and provenance (attribution only where verifiable) |
| Mental model | [ARCHITECTURE.md › The mental model](ARCHITECTURE.md#the-mental-model) |

The two reference frameworks the owner named (*Vibe Coding Workflow 2027* and *Five Documents Before You Vibe Code*)
weren't available as files; their requirements, as summarised in the owner's brief, map as follows. Planning: PRD,
design, tech stack, tasks, architecture, database schema, API, user flows, acceptance criteria, README and `.env.example`
are [prd.md](prd.md), [DESIGN.md](../DESIGN.md), [ARCHITECTURE.md](ARCHITECTURE.md), [pending.md](pending.md),
[data-storage.md](data-storage.md) and the schema, [security.md › Attack surface](security.md#attack-surface) (every
route), [app-flow.md](app-flow.md), [test-plan.md](test-plan.md), the main README and `.env.example`. Their
idea-to-showcase workflow is CLAUDE.md's Think → Plan → Build → Review → Test → Ship. Security, login and data rules,
the threat map and the launch checklist are [security.md](security.md), [app-flow.md › Sessions](app-flow.md#sessions),
[data-storage.md](data-storage.md), [security.md › Threat model](security.md#threat-model) and
[launch-checklist.md](launch-checklist.md) with PROD's gates.

## Keeping this current

Change a document in the same task as the code it describes (CLAUDE.md › Keep it in sync). A new document goes in this
index; a document that stops being kept current moves to Historical above rather than being deleted.
