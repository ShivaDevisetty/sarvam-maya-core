# 0006. Flutter client for web, Android and iPhone

- Status: proposed
- Date: 2026-10-24

## Context

The owner wants richer animated designs than the web app's motion dial (3/10) allows, and one app that runs in a laptop
browser, on Android and on iPhone. The Next.js app already holds the data model, auth, Drive storage and the daily cron.

## Decision

Build a Flutter client in `flutter_sarvam_maya_core/`, starting as a design prototype with sample data and no server calls. If it is
adopted, Next.js stays as the API server only and the Flutter client becomes the UI. The Flutter client's motion dial is
6/10 (smooth ease-out entrances, count-ups, drawn-in charts, a spring only on the sidebar pill; no bounce or elastic
curves). The web app keeps 3/10 until it is retired.

## Alternatives considered

- Keep only the Next.js UI and add more motion: one codebase, but no installable phone apps and the web motion dial stays low.
- React Native or a PWA wrapper: closer to the current React code, but the owner chose Flutter for its animation and one
  codebase across web, Android and iPhone.

## Consequences

- The prototype uses three of the 30 palettes (copied from `app/src/theme/palettes.ts`), so theming can be judged before
  porting the rest.
- Going past the prototype needs token auth for the API routes (NextAuth sessions are cookie-based), CORS for the
  Flutter web build, and a host for that build. Each goes through its own plan and ADR.
- Android builds need Android Studio; iPhone builds need a Mac or a cloud build service, which must be free (CLAUDE.md).
- Two UIs exist until one is retired, so a module change has to land in both or be marked web-only.
