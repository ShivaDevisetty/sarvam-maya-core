# Settings, one design on three platforms

Implemented 27 Nov 2026 from the approved previews: a two-pane Settings on laptops, and a full-screen list with a
screen per section on phones (web app and Flutter). The sections and what they do are the same on all three. Every
value comes from the existing routes; nothing in Settings is sample data. The previews' sample names and photos aren't
used.

## Sections

| Section | Web app (laptop and phone) | Flutter app |
|---|---|---|
| Profile | Account header (photo, name, email, role) with rows to the sections below; Members & Access for the admin. Edit profile is the existing form (name, nickname, phone, photo from Files, buddy). | Header from `GET /api/settings` (admin) or the email and role (member). Edit profile saves name, nickname and phone with `PATCH /api/settings`; Change photo opens the web form, because photos are chosen from Files there. A member has no editable profile, here or on the web. |
| Appearance | Theme and accent saved to the account; icons, motion and display settings. | The app's Appearance page. For the admin, theme and accent also save to the account, and opening Settings applies the account's. The colourful style, full black and sidebar order are this phone only. |
| Notifications | The existing form. | Transaction reminder, Upcoming bills, My IDs expiring and To-Do reminders, each saved at once with the web's payload. The reminder type and time stay on the web. Push arrives in browsers; the phone app has no push. |
| Privacy & Security | Password, view password, sessions, Vault. | Change password (`POST /api/user/password`) and Sign out everywhere (`POST /api/user/sign-out-everywhere`). Both end every session, so the app signs out. App lock (this phone only). |
| Data & Storage | Overview, Google Drive, uploads, cleanup, CSV export, audit log. | Google Drive connection (`/api/storage/status`, connect and disconnect). Space used and the rest are on the web. |
| Sync & Backup (new) | Back up to Google Drive with its real status (`/api/storage/backup`), Export & import (moved here from Data & Storage), and a link to the Calendar feed. | The admin's backup status and Back up now. Export & import and the Calendar feed open on the web. A member's page says backups are the admin's. |
| Help & Support | The existing contact form (`/api/support`). | The same ticket form (`POST /api/support`). |
| About | App details and credits. | The version (`lib/app_info.dart`, checked against pubspec.yaml), the open-source licences page, and Credits on the web. |
| Sign out | The existing sign-out. | The existing sign-out. |

The web's other settings (Region & formats, Home & sidebar, Modules, Members & Access, System Telemetry, Credits) are
unchanged, under More and Admin.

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

Web: `src/app/(dashboard)/settings/page.tsx` (sections, profile overview, phone list and section screens),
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

- Settings stays the admin's on the web; a member has the Account page (password, storage, contact), and the Flutter
  pages show a member only what a member has.
- Flutter: photo changes, Export & import, the Calendar feed, Credits, the reminder's type and time, and storage usage
  open on the web or stay there. Push alerts don't reach the phone app.
- The phone app applies the account's theme and accent when Settings opens, not at launch.
