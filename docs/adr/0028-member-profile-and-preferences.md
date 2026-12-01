# 0028: Members edit their own profile and preferences

- Status: accepted (owner, 1 Dec 2026), built on the branch
- Date: 2026-12-01

## Context

A member's Account has password, storage, Help & Support, Membership, Planned Features and About & Legal. Name, photo,
country, date and number formats, theme and notifications are set by `PATCH /api/settings`, which is the admin's.

## Decision

`GET` and `PATCH /api/account`, `isAuthorizedUser`, always the signed-in account's own id. It accepts only `name`,
`nickname`, `country`, `timezone`, `currency`, `dateFormat`, `timeFormat`, `theme`, `accentColor` and the display
preferences, each checked by `lib/accountProfile.ts` (`npm run check:account`), which is stricter than `/api/settings`:
that route skips what it doesn't know, this one refuses the whole change. Anything else in the body is refused, `role`, `email`, `isActive` and `sessionVersion` included. `/api/settings`, `/settings`, telemetry and
members' administration stay the admin's. Account then shows Edit profile, Region & Formats and Appearance, built from
the same panels.

## Impact

No migration: the columns exist. Members don't set a photo, phone number, notifications, sidebar, Home or category look. One more member-writable route, with cases in `support-smoke.mjs` that a member can't
change another account, their role or their email, and can't reach `/api/settings`. The Flutter app's Edit profile and Appearance use it for members;
Region & Formats stays a web page there, as it is for the admin. The light and dark switch on the rail and in the
command palette saves through it for everyone (before, a member's was refused and the screen went back).

## Alternatives considered

- Opening `/api/settings` to members for some fields: it also reads users, activity and modules, so one mistake in the
  field list would reach administration.
