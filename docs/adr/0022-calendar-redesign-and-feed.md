# 0022. Calendar: a shaded month, a day panel, and a private feed for Google Calendar and iPhone

- Status: accepted
- Date: 2026-11-16

## Context

Calendar showed a plain month grid beside a side panel: today's agenda, two mini months, the "My calendars" checkboxes and upcoming holidays. Busy days didn't stand out, the panel always showed today rather than the day you were looking at, and nothing in Sarvix could appear in the calendar apps the owner uses on a phone. A clickable preview was approved. Of its options, the owner chose the Calendars sheet (option C), no week chart, and a "Sync to Google Calendar" button.

## Decision

- **Month view.** Each day is shaded by how many dates it holds: none, 1, 2-3, 4-5, 6 or more, mixed from the account's accent (`lib/calendarDay.ts`). Laptops show a day's first two items and "+N more"; phones show coloured dots. Today has a ring and a "Today" pill. Tapping a day picks it; it no longer opens Day view or starts a new event (the day panel's + and the New event button do that).
- **Day panel.** It replaces today's agenda and the mini months. It lists the picked day's holidays, events, the other modules' dates and To-Do tasks (tick boxes), and marks what needs attention:
  - a bill due today and not paid;
  - a one-off bill whose day passed unpaid (a monthly bill's earlier months aren't tracked as paid, so they're never called overdue);
  - an unfinished task due today or earlier.
- **List view (new).** Four weeks from the picked day, one heading per day that has something. Day, Work week and Week keep their hour grid.
- **My calendars** moves into a sheet behind a "Calendars N of 9" button, grouped Yours, From your modules and Holidays. The rules are unchanged: finished tasks only under To-Do, observances and state days apply to both holiday calendars, and choices are kept on the device.
- **Sync to Google Calendar: a private feed, one way.**
  - The admin makes a link in the sheet (`/api/calendar/feed`, admin only). Google Calendar ("From URL") and an iPhone ("Add Subscribed Calendar") read `GET /api/calendar/feed/<token>.ics`, an iCalendar file (`lib/calendarFeedCore.ts`, `lib/calendarFeed.ts`).
  - **What it includes:** the owner's events (with their repeats), unfinished To-Do tasks, bills, renewals, birthdays and anniversaries, trips and ID expiry, from 90 days back to a year ahead. Each kind can be switched off. Amounts are off unless switched on.
  - **What stays out:** holidays (both apps have their own), notes and participants.
  - **The route has no session.** The 32-character random token in the address is the key. Only its SHA-256 is stored to find the feed, plus the token sealed with `lib/fieldCrypto.ts` (key rotation covers it) so the link can be shown again.
  - **Who gets an answer:** a wrong, old or turned-off link, or an account no longer an active admin, gets the same 404. "New link" replaces the token at once.
  - **Caching:** answers carry `s-maxage=3600`, so Vercel's CDN wakes Neon at most once an hour per link. A link that's turned off or replaced can keep being served from that cache for up to an hour.
  - **Time zone:** all-day events are placed in the time zone the browser sent when the link was made or changed.
- **Shared layer query.** The other modules' dates are read in one place (`lib/calendarLayersServer.ts`), for the page (`/api/calendar/layers`) and the feed.

## Alternatives considered

- **Two-way sync through Google's Calendar API:** this needs Google's sensitive Calendar permission (an unverified-app warning on this app), change tracking and conflict handling. It would also make no sense for bills, trips and the other modules' dates. Not now.
- **Google events shown in Sarvix**, by reading Google's secret iCal address: it was previewed as optional, and is left for a later release. It needs repeating-event expansion and its own refresh.
- **Storing only the token's hash:** safer, but the link could never be shown again, only replaced. Sealing it the same way as the Drive token keeps it out of plain text, and the link can still be copied later.
- **The reference design's week chart:** dropped. It repeated what the shading already shows.

## Consequences

- A new public route. CLAUDE.md's exceptions, `docs/security.md` and the smoke tests cover it.
- A new table, `calendar_feeds` (additive migration `20261116120000_calendar_feed`), deleted with its account.
- Google refreshes subscribed calendars on its own schedule, often hours and up to about a day. Sarvix can't push changes, and alerts from subscribed calendars aren't shown by Google.
- Vercel's cached copy can also outlive a deactivated account by up to an hour.
- Amounts in the feed use the account's number format (Settings › Preferences).
- Repeating events go out as standard repeat rules. Two edge cases differ from the Calendar page, which rolls a missing day into the next month:
  - a monthly event on the 29th to 31st is skipped in months without that day;
  - a yearly event on 29 February shows only in leap years.
