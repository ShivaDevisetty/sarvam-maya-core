# 0002. Penpot evaluated and not adopted

- Status: accepted
- Date: 2026-09-18

## Context

Penpot (self-hosted design tool) was tried as an optional stack for mockups and design tokens. It runs on ARM64, but needs its own Postgres, Valkey, a JVM backend and a headless-Chrome exporter: about 2 GB of RAM and 5.3 GB of disk, measured. The final target is a Raspberry Pi 5 with 8 GB and a peak budget of about 4.5 GB, so it can't share the Pi with the dashboard.

## Decision

Do not carry Penpot in this project. Its compose file, token generator, docs, containers, volumes and images were removed.

## Alternatives considered

- Keep it as a laptop-only optional stack: rejected, since the project should hold only what belongs on the Pi.
- Design in code with the tokens already in `globals.css`: this is the current approach.

## Consequences

- Colors and styles have one home, `globals.css` and the UI direction in `CLAUDE.md`.
- If a design tool is wanted later, run it outside this repo, not on the Pi.
