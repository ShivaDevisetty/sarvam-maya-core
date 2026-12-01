# 0028: Members edit their own profile and preferences

- Status: proposed (design only; it changes what members may write, so it needs the owner's approval)
- Date: 2026-12-01

## Context

A member's Account has password, storage, Help & Support, Membership, Planned Features and About & Legal. Name, photo,
country, date and number formats, theme and notifications are set by `PATCH /api/settings`, which is the admin's.

## Decision (proposed)

`GET` and `PATCH /api/account`, `isAuthorizedUser`, always the signed-in account's own id. It accepts only `name`,
`nickname`, `country`, `timezone`, `currency`, `dateFormat`, `timeFormat`, `theme`, `accentColor` and the display
preferences, each with the validation `/api/settings` uses today, moved to a shared function. Anything else in the body
is refused, `role`, `email`, `isActive` and `sessionVersion` included. `/api/settings`, `/settings`, telemetry and
members' administration stay the admin's. Account then shows Edit profile, Region & Formats and Appearance, built from
the same panels.

## Impact

No migration: the columns exist. One more member-writable route, with cases in `support-smoke.mjs` that a member can't
change another account, their role or their email, and can't reach `/api/settings`. The Flutter app's Edit profile and
Region & Formats would use it for members.

## Alternatives considered

- Opening `/api/settings` to members for some fields: it also reads users, activity and modules, so one mistake in the
  field list would reach administration.
