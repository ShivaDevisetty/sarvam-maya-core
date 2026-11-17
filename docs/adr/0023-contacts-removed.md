# 0023. Contacts is removed

- Status: accepted
- Date: 2026-11-17

## Context

Contacts was an address book (names, phone numbers, emails, birthdays, anniversaries, "last in touch") with `.vcf` import and export. Its address-book side repeated the owner's phone, and the two never synced: import and export were one-off copies. Only the admin could open it. Its data also fed Calendar's Birthdays layer and Google Calendar feed (ADR 0022), three Home widgets (Your circle, Birthdays & anniversaries, Keep in touch; ADR 0018), the Home mascot's reminders and search (ADR 0017). Asked whether Sarvix needs it, the owner chose to remove it completely.

## Decision

- The Contacts page, `/api/contacts` and `/api/contacts/vcf`, the contact components and `lib/vcard.ts` (with `check:vcard`) are deleted.
- **Calendar:** loses the Birthdays and anniversaries layer, in the page and in the private feed. Saved feed links drop "birthdays" from their layers.
- **Home:** loses the three widgets. A saved layout that still lists them is cleaned on read (`toHomeLayout` drops unknown widgets). New accounts start without them.
- **Search, menus and Looks:** search loses its Contacts group; the sidebar, command palette and quick-add lose their Contacts entries. Item looks lose the `contact-relationship` kind, and Settings › Notifications loses its Family row (Contacts' birthdays were all it covered).
- **Data:** migration `20261117090000_remove_contacts` drops the `contacts` table and deletes the contact-relationship looks. On the owner's choice the rows are deleted with no archive. The ways back are the Neon branch the PROD pipeline makes just before the migration (`prod-pre-migrate-<run id>`, kept until three newer releases with migrations replace it), and the daily encrypted backups in the admin's Drive, until the 14 newest no longer include a dump from before the release. The release names this folder in `approve_destructive`.
- Activity-log rows written by Contacts (module `FAMILY`) stay as history; the enum value is left alone.

## Alternatives considered

- **Restyle it in Cashflow's shape:** five layouts were previewed. Not worth it for a list the phone already holds.
- **Shrink it to people and dates:** keep birthdays, anniversaries and "last in touch" only. Not chosen.
- **Archive the rows as JSON before dropping the table:** as with the old Fitness tables (`legacy_fitness_archive`). The owner chose to delete them outright.

## Consequences

- Birthdays no longer appear in Calendar or Google Calendar from Sarvix. A phone's own contacts calendar still shows them.
- One table and two routes fewer. Admin-only routes no longer include `contacts/*`.
- Released in two steps: first the code that stops reading `contacts` (no migration), then the migration in a second PROD run. A live build never reads a table that's gone, even if a release stops between migrating and switching builds.
