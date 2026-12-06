import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/account_settings.dart';
import 'package:sarvam_maya_core/screens/settings/info_pages.dart';
import 'package:sarvam_maya_core/screens/settings/settings_pages.dart';
import 'package:sarvam_maya_core/screens/settings/settings_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/session.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// Settings on the phone (docs/settings-redesign): the same routes and payloads as the web app's Settings.

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

const _admin = {
  'profile': {
    'name': 'Asha Rao',
    'email': 'asha@example.test',
    'role': 'ADMIN',
    'nickname': 'Asha',
    'phoneNumber': null,
    'theme': 'dark',
    'accentColor': '#3566E8',
    'txReminder': false,
    'notifyIdExpiry': true,
    'notifyTaskReminders': false,
  },
  'notifications': [
    {'module': 'BILLS', 'enabled': true, 'timingHours': 24},
  ],
};

/// A client that answers like the site and records what the app sent.
class _Site {
  final sent = <http.Request>[];
  bool accountLoads = true;
  ApiClient client({required bool admin}) => ApiClient(
        client: MockClient((req) async {
          sent.add(req);
          final path = req.url.path;
          if (path == '/api/settings' && req.method == 'GET') return admin ? _json(_admin) : _json({'error': 'Unauthorized'}, 401);
          if (path == '/api/settings' && req.method == 'PATCH') return admin ? _json({'ok': true}) : _json({'error': 'Unauthorized'}, 401);
          if (path == '/api/account' && !accountLoads) return _json({'error': 'Not found'}, 404);
          if (path == '/api/account') {
            return _json({
              'profile': {'name': 'Meera Iyer', 'email': 'member@example.test', 'role': 'MEMBER', 'theme': 'light', 'accentColor': null, 'country': 'Canada'},
              'display': {},
            });
          }
          if (path == '/api/user/password') {
            final body = jsonDecode(req.body) as Map;
            return body['currentPassword'] == 'right-one' ? _json({'ok': true}) : _json({'error': 'Current password is incorrect'}, 400);
          }
          if (path == '/api/support') return _json({'ok': true}, 201);
          if (path == '/api/storage/backup') return _json({'connected': true, 'last': {'at': '2026-11-20T10:00:00.000Z', 'size': 3145728}});
          return _json(<Object>[]);
        }),
        signedInForTest: true,
      );
  List<Map<String, dynamic>> patches() => [
        for (final r in sent)
          if (r.method == 'PATCH') (jsonDecode(r.body) as Map).cast<String, dynamic>(),
      ];
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<AppearanceSettings> _open(WidgetTester tester, {required bool admin, required _Site site, VoidCallback? onSignOut}) async {
  tester.view.physicalSize = const Size(400, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  ApiClient.instance = site.client(admin: admin);
  ApiClient.instance.account.value = Account(role: admin ? 'ADMIN' : 'MEMBER', email: admin ? 'asha@example.test' : 'member@example.test');
  final appearance = AppearanceSettings();
  await tester.pumpWidget(MaterialApp(
    theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
    home: Builder(builder: (context) => Scaffold(
          body: Center(
            child: TextButton(
              onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                builder: (_) => SettingsScreen(appearance: appearance, onSignOut: onSignOut ?? () {}),
              )),
              child: const Text('open settings'),
            ),
          ),
        )),
  ));
  await tester.tap(find.text('open settings'));
  await _settle(tester);
  return appearance;
}

void main() {
  setUp(() => LocalUnlock.instance = const NoUnlock());
  setUp(() => AppContent.forTest = AppContent(jsonDecode(File('assets/app_content.json').readAsStringSync()) as Map<String, dynamic>));
  setUpAll(() async {
    await (FontLoader('Metropolis')
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Regular.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Medium.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-SemiBold.otf')))
        .load();
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  test('accent and theme convert the way the web app stores them', () {
    expect(hexOf(const Color(0xFFEA5F30)), '#EA5F30');
    expect(colorOf('#3566e8'), const Color(0xFF3566E8));
    expect(colorOf('blue'), isNull);
    for (final m in ThemeMode.values) {
      expect(modeOf(themeOf(m)), m);
    }
    expect(modeOf('sepia'), isNull);
  });

  test('the settings answer is read like the web sends it', () {
    final s = AccountSettings.fromJson(_admin);
    expect(s.name, 'Asha Rao');
    expect(s.isAdmin, isTrue);
    expect(s.bills?.enabled, isTrue);
    expect(s.notifyIdExpiry, isTrue);
    expect(AccountSettings.fromJson({'profile': <String, Object>{}}).bills, isNull);
  });

  testWidgets("the admin's Settings shows the account and applies its theme and accent", (tester) async {
    final site = _Site();
    final appearance = await _open(tester, admin: true, site: site);
    expect(find.text('Asha Rao'), findsOneWidget);
    expect(find.text('asha@example.test'), findsOneWidget);
    expect(find.text('Administrator'), findsOneWidget);
    for (final label in ['Edit profile', 'Appearance', 'Notifications', 'Privacy & Security', 'Data & Storage', 'Sync & Backup', 'More', 'Sign out']) {
      expect(find.text(label), findsOneWidget, reason: label);
    }
    // One row per destination: Help & Support and About & Legal live in More (docs/settings-redesign).
    expect(find.text('Help & Support'), findsNothing);
    await tester.tap(find.text('More'));
    await _settle(tester);
    expect(find.text('Help & Support'), findsOneWidget);
    expect(find.text('About & Legal'), findsOneWidget);
    for (final title in ['Membership', 'Planned Features']) {
      await tester.tap(find.text(title));
      await _settle(tester);
      expect(find.widgetWithText(AppBar, title), findsOneWidget);
      // Reading pages: nothing to fill in or switch on. Membership's only button is the simulated upgrade (ADR 0029, P03,
      // P04: example prices, no card field, nothing charged); Planned Features has nothing to press at all.
      final membership = title == 'Membership';
      for (final control in [if (!membership) ...[FilledButton, OutlinedButton, TextButton], TextField, Switch]) {
        expect(find.byType(control), findsNothing, reason: '$title: $control');
      }
      if (membership) {
        expect(find.byType(FilledButton), findsOneWidget);
        expect(find.text('See the upgrade (simulated)'), findsOneWidget);
      }
      await tester.pageBack();
      await _settle(tester);
      expect(find.text('Help & Support'), findsOneWidget, reason: 'back on More');
    }
    await tester.pageBack();
    await _settle(tester);
    expect(find.text('Sync & Backup'), findsOneWidget);
    // Account-wide: the theme and accent saved on the web apply on the phone.
    expect(appearance.mode, ThemeMode.dark);
    expect(appearance.accent, const Color(0xFF3566E8));
  });

  testWidgets('Edit profile refuses an empty name and saves the fields the web saves', (tester) async {
    final site = _Site();
    await _open(tester, admin: true, site: site);
    await tester.tap(find.text('Edit profile'));
    await _settle(tester);
    await tester.enterText(find.widgetWithText(TextFormField, 'Full name'), '   ');
    await tester.tap(find.text('Save'));
    await _settle(tester);
    expect(find.text('Enter your name'), findsOneWidget);
    expect(site.patches(), isEmpty);

    await tester.enterText(find.widgetWithText(TextFormField, 'Full name'), 'Asha R. Rao');
    await tester.tap(find.text('Save'));
    await _settle(tester);
    expect(site.patches().single, {'name': 'Asha R. Rao', 'nickname': 'Asha', 'phoneNumber': ''});
    expect(find.text('Profile saved'), findsOneWidget);
  });

  testWidgets('a notification switch saves at once', (tester) async {
    final site = _Site();
    await _open(tester, admin: true, site: site);
    await tester.tap(find.text('Notifications'));
    await _settle(tester);
    await tester.tap(find.text('Transaction reminder'));
    await _settle(tester);
    await tester.tap(find.text('Upcoming bills'));
    await _settle(tester);
    expect(site.patches(), [
      {'txReminder': true},
      {'notifications': [{'module': 'BILLS', 'enabled': false, 'timingHours': 24, 'quietHoursStart': null, 'quietHoursEnd': null}]},
    ]);
  });

  testWidgets("the admin's theme change is saved to the account", (tester) async {
    final site = _Site();
    final appearance = await _open(tester, admin: true, site: site);
    await tester.tap(find.text('Appearance'));
    await _settle(tester);
    appearance.setMode(ThemeMode.light);
    await _settle(tester);
    expect(site.patches().last, {'theme': 'light', 'accentColor': '#3566E8'});
  });

  testWidgets('a wrong current password says so, and a changed one signs out', (tester) async {
    final site = _Site();
    var signedOut = false;
    await _open(tester, admin: true, site: site, onSignOut: () => signedOut = true);
    await tester.tap(find.text('Privacy & Security'));
    await _settle(tester);
    Future<void> fill(String current, String next, String again) async {
      await tester.enterText(find.widgetWithText(TextFormField, 'Current password'), current);
      await tester.enterText(find.widgetWithText(TextFormField, 'New password'), next);
      await tester.enterText(find.widgetWithText(TextFormField, 'New password again'), again);
      await tester.tap(find.widgetWithText(FilledButton, 'Change password'));
      await _settle(tester);
    }

    await fill('right-one', 'short', 'short');
    expect(find.text('Use at least 8 characters'), findsOneWidget);
    await fill('right-one', 'long enough 1', 'long enough 2');
    expect(find.text("The two don't match"), findsOneWidget);
    await fill('wrong-one', 'long enough 1', 'long enough 1');
    expect(find.text('Current password is incorrect'), findsOneWidget);
    expect(signedOut, isFalse);

    await fill('right-one', 'long enough 1', 'long enough 1');
    expect(find.text('Password changed'), findsOneWidget);
    await tester.tap(find.text('Sign in again'));
    await _settle(tester);
    expect(signedOut, isTrue);
  });

  testWidgets('Help & Support checks the form and sends a ticket', (tester) async {
    final site = _Site();
    await _open(tester, admin: true, site: site);
    await tester.tap(find.text('More'));
    await _settle(tester);
    await tester.tap(find.text('Help & Support'));
    await _settle(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Send'));
    await _settle(tester);
    expect(find.text('Add a subject'), findsOneWidget);
    await tester.enterText(find.widgetWithText(TextFormField, 'Subject'), 'Backup question');
    await tester.enterText(find.widgetWithText(TextFormField, 'Message'), 'When does it run?');
    await tester.tap(find.widgetWithText(FilledButton, 'Send'));
    await _settle(tester);
    final sent = site.sent.where((r) => r.url.path == '/api/support').single;
    expect(jsonDecode(sent.body), {'subject': 'Backup question', 'content': 'When does it run?'});
    // A bug carries its kind and the app's version.
    await tester.tap(find.text('Report a bug'));
    await _settle(tester);
    await tester.enterText(find.widgetWithText(TextFormField, 'Subject'), 'Wrong total');
    await tester.enterText(find.widgetWithText(TextFormField, 'Message'), 'It counts twice.');
    await tester.tap(find.widgetWithText(FilledButton, 'Send'));
    await _settle(tester);
    final bug = jsonDecode(site.sent.where((r) => r.url.path == '/api/support').last.body) as Map;
    expect(bug['subject'], 'Bug: Wrong total');
    expect(bug['content'], startsWith('It counts twice.\n\nPhone app '));
    expect(find.text('Getting started'.toUpperCase()), findsOneWidget);
    expect(find.text('Vault'), findsOneWidget, reason: "the admin's guide");
  });

  testWidgets('Sync & Backup shows the real last backup', (tester) async {
    final site = _Site();
    await _open(tester, admin: true, site: site);
    await tester.tap(find.text('Sync & Backup'));
    await _settle(tester);
    expect(find.textContaining('Last backup'), findsOneWidget);
    expect(find.textContaining('3.0 MB'), findsOneWidget);
    expect(find.text('Back up now'), findsOneWidget);
  });

  testWidgets("the admin's web-only pages say so and the plan shows", (tester) async {
    final site = _Site();
    await _open(tester, admin: true, site: site);
    expect(find.text('Free'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('System Telemetry'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('Members & Access'), findsOneWidget);
    expect(find.text('Opens on the web'), findsNWidgets(2));
    await tester.tap(find.text('More'));
    await _settle(tester);
    for (final row in ['Help & Support', 'Automation & Shortcuts', 'Home & Sidebar', 'Modules', 'Membership', 'Planned Features', 'About & Legal']) {
      expect(find.text(row), findsOneWidget, reason: row);
    }
  });

  testWidgets('a member sees their account and only what a member has', (tester) async {
    final site = _Site();
    await _open(tester, admin: false, site: site);
    expect(find.text('member@example.test'), findsOneWidget);
    expect(find.text('Member'), findsOneWidget);
    await tester.tap(find.text('Edit profile'));
    await _settle(tester);
    // ADR 0028: their own name and display name, through the account's own route, and never the admin's.
    expect(find.widgetWithText(TextFormField, 'Phone number'), findsNothing);
    expect(find.text('Change photo'), findsNothing);
    await tester.enterText(find.widgetWithText(TextFormField, 'Full name'), 'M');
    await tester.tap(find.text('Save'));
    await _settle(tester);
    expect(find.text('Enter your name'), findsOneWidget);
    await tester.enterText(find.widgetWithText(TextFormField, 'Full name'), 'Meera R Iyer');
    await tester.tap(find.text('Save'));
    await _settle(tester);
    expect(site.patches(), [{'name': 'Meera R Iyer', 'nickname': ''}]);
    expect(site.sent.where((r) => r.url.path.startsWith('/api/settings')), isEmpty);
    await tester.tap(find.text('Appearance'));
    await _settle(tester);
    expect(find.text('Category icon pack'), findsNothing, reason: "the admin's to choose");
    await tester.pageBack();
    await _settle(tester);
    // The Telegram-style Settings: no backup row (it's the admin's), Notifications a placeholder that can't be tapped.
    expect(find.text('Sync & Backup'), findsNothing);
    expect(site.sent.where((r) => r.url.path == '/api/storage/backup'), isEmpty, reason: "a member doesn't ask for the admin's backup");
    expect(find.text('Set by your administrator'), findsOneWidget);
    await tester.tap(find.text('Notifications'), warnIfMissed: false);
    await _settle(tester);
    expect(find.text('Set by your administrator'), findsOneWidget, reason: 'still on Settings: nothing opened');
    expect(find.text('Members & Access'), findsNothing);
    // Region & Formats saves to the member's own route, and the language is a placeholder.
    await tester.tap(find.text('Region & Formats'));
    await _settle(tester);
    expect(find.text('English only for now'), findsOneWidget);
    await tester.enterText(find.widgetWithText(TextField, 'Country / region'), 'Canada');
    await tester.tap(find.text('Save'));
    await _settle(tester);
    expect(site.sent.last.url.path, '/api/account');
    expect(jsonDecode(site.sent.last.body), {'country': 'Canada', 'timezone': 'Asia/Kolkata', 'currency': 'INR', 'dateFormat': 'DD/MM/YYYY', 'timeFormat': '24h'});
    await tester.pageBack();
    await _settle(tester);
    // Search narrows the list to what matches.
    await tester.enterText(find.widgetWithText(TextField, 'Search settings'), 'privacy');
    await _settle(tester);
    expect(find.text('Privacy & Security'), findsOneWidget);
    expect(find.text('Appearance'), findsNothing);
  });

  testWidgets("a member's profile that doesn't load can't be saved over", (tester) async {
    final site = _Site()..accountLoads = false;
    await _open(tester, admin: false, site: site);
    await tester.tap(find.text('Edit profile'));
    await _settle(tester);
    expect(find.textContaining("Your profile couldn't be loaded"), findsOneWidget);
    expect(find.byType(TextFormField), findsNothing);
    expect(find.text('member@example.test'), findsWidgets);
  });
}
