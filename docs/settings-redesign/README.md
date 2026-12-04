# Settings, one design on three platforms

Implemented 27 Nov 2026 from the approved previews; reworked 29 Nov 2026 from the owner's written brief
("Settings › choose one destination › Back to Settings"). The mockup it names wasn't available, and the More hub was
built without the preview the brief asked for; the owner kept it and compares it with the mockup before release. Every value comes from the existing routes; nothing in
Settings is sample data.

## Landing and destinations (since 29 Nov 2026)

Opening Settings shows only the landing, on laptops and phones alike: the profile once (photo, name, email, role,
**Edit profile**), Search settings, then one row per destination, and Sign out. The laptop's second list of sections
and the profile overview's repeated rows are gone. Each row replaces the landing with its panel and a visible back
link; the browser's back and a phone's back work too, and coming back restores the landing's scroll position and
focuses the row it left from. The Profile form opens only from Edit profile or a profile link (`?section=account`, as
the account menu and the buddy prompt use).

| Group | Landing rows (web) | `?section=` |
|---|---|---|
| Preferences | Appearance, Notifications, Region & Formats | `appearance`, `notifications`, `region` |
| Account and data | Privacy & Security, Data & Storage, Sync & Backup | `security`, `data`, `sync` |
| Additional settings | More | `additional` |
| Administration (admin only) | Members & Access, System Telemetry | `admin`, `telemetry` |
| | Sign out | |

More (`?section=additional`; `?section=more` is an old bookmark that still opens Modules › Cashflow,
`lib/settingsLinks.ts`) lists, in order: Help & Support (`contact`, the existing support-ticket form), Automation &
Shortcuts (`automation`: links to Auto Pay, repeating transactions and Quick Expense, and how the Android shortcut
works; nothing is set there), Home & Sidebar (`home`), Modules (`modules`) and About & Legal (`about`: app details,
with Credits and licences inside, `credits`). Back from a More destination goes to More; from Credits, to About &
Legal. Search finds every destination, nested ones with their path ("More › About & Legal"), and opens the same panel.

Flutter (`settings_screen.dart`): the same groups where the app has the page (Appearance, Notifications; Privacy &
Security, Data & Storage, Sync & Backup; More with Help & Support and About & Legal; Sign out). Region & Formats, Home
& Sidebar, Modules and Administration stay on the web. Each row pushes its page; the app bar's back returns.

Not built, for the owner to decide (each is new content or a new capability): Membership (paid plans are deferred);
FAQ, guides and tips; Terms and a public Privacy Policy; in-app account deletion; Rate SARVIX (no store listing);
merchant rules (they have no settings screen). See `docs/store-submission-checklist.md`.

## What each destination holds

| Destination | Web app | Flutter app |
|---|---|---|
| Edit profile | The existing form (name, nickname, phone, photo from Files, buddy), as its own panel. | The existing Edit profile page. |
| Appearance | Theme and accent saved to the account; icons, motion and display settings. | The app's Appearance page. For the admin, theme and accent also save to the account. |
| Notifications | The existing form. | Transaction reminder, Upcoming bills, My IDs expiring and To-Do reminders, each saved at once with the web's payload. |
| Privacy & Security | Password, view password, sessions, Vault. | Change password and Sign out everywhere. |
| Data & Storage | Overview, Google Drive, uploads, cleanup, CSV export, audit log. | Google Drive connection. |
| Sync & Backup | Back up to Google Drive with its real status, Export & import, the Calendar feed link. | The admin's backup status. |
| Help & Support (More) | The existing contact form (`/api/support`). | The same ticket form. |
| About & Legal (More) | App details, then Credits and licences. | The version and the open-source licences page. |

## Where an account-wide change shows

| Setting | Stored in | Web app | Flutter |
|---|---|---|---|
| Name, nickname, phone | `users` | ✓ | ✓ (admin) |
| Theme (light, dark, system), accent | `users.theme`, `users.accentColor` | ✓ | ✓ (admin; applied when Settings opens) |
| Notification switches | `users`, `notification_preferences` | ✓ | ✓ (admin) |
| Password, sessions | `users` | ✓ | ✓ |
| Photo | `users.profilePhotoUrl` | ✓ | Shown if it's a built-in avatar; a photo from Files needs the web session, so the first letter shows |
| Colourful style, full black, sidebar order, app lock | This phone | — | this phone only |
| Display settings, icons, motion | The account (`users.preferences`) | ✓ | — (the phone app doesn't use them) |

No schema change or migration was needed.

## Files

29 Nov 2026: `src/app/(dashboard)/settings/page.tsx` (landing, destinations, More, Automation & Shortcuts),
`e2e/desktop.spec.ts`, `e2e/phone.spec.ts`; Flutter `lib/screens/settings/settings_screen.dart` (groups, More),
`test/settings_test.dart`.

27 Nov 2026, web: `src/app/(dashboard)/settings/page.tsx` (sections, profile overview, phone list and section screens),
`src/components/settings/SyncBackupPanel.tsx` (new), `src/components/storage/DataStorage.tsx` (Export & import moved),
`src/components/ui/PageHeader.tsx`, `src/components/mobile/AccountMenu.tsx`, `e2e/phone.spec.ts`.

Flutter: `lib/screens/settings/settings_screen.dart` and `settings_pages.dart` (new), `lib/models/account_settings.dart`
(new), `lib/app_info.dart` (new), `lib/services/api_client.dart` (settings, password, sessions, backup and support
calls), `lib/shell/app_shell.dart` (the account button opens Settings), `lib/shell/phone_navigation.dart` (the old
Account page removed), `test/settings_test.dart`, `test/app_info_test.dart`, `test/session_test.dart`.

## Screenshots

`screenshots/`. The web ones are from the real Settings components in a static preview whose requests return labelled
placeholders ("Preview Admin"): the laptop in light and in dark rose, and the phone list and Sync & Backup in light and
dark violet. The Flutter ones are the real `SettingsScreen` drawn by Flutter's test renderer with the app's fonts:
admin light, admin dark green, member light blue.

## Checks run

- Web: strict type-check, `npm run check:all` (53), `npm run build`; the new phone browser test parses (70 tests; they
  run in CI's Stage 2).
- Flutter: `flutter analyze`; `flutter test` (184, 11 new). The new tests cover the account header and applying the
  account's theme, profile validation and saving, notification payloads, saving theme changes, password rules and
  sign-out, the support form, backup status, and what a member sees.

Not run: the browser tests against a real app (CI only), a real phone, and changes between devices against a real
database. The tests check the requests each side sends, not a database round trip.

## Limits

- Settings stays the admin's on the web; a member has the Account page, and the Flutter pages show a member only what a
  member has.
- **Telegram-style pass (owner's preview approved 2026-12-04):** rows are links, labels wrap, the profile shows the plan
  (Free); a member's Account is the same grouped list at every width, each row its own page; the phone app adds search,
  Region & Formats (on the routes the web saves through) and the admin's Administration and web-only More rows (they open
  on the web). Settings the app can't do yet are placeholders, greyed with the reason and nothing to tap (`UnavailableRow`
  on both): two-step sign-in, a passkey for signing in, downloading all your data, deleting your account, the app's
  language, and for a member Notifications and the profile photo. Bank sync, in-app AI and payment execution never appear.
- Flutter: photo changes, Export & import, the Calendar feed, Credits, the reminder's type and time, and storage usage
  open on the web or stay there. Push alerts don't reach the phone app.
- The phone app applies the account's theme and accent when Settings opens, not at launch.
