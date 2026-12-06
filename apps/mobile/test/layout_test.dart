import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/account.dart';
import 'package:sarvam_maya_core/models/account_settings.dart';
import 'package:sarvam_maya_core/models/payday.dart';
import 'package:sarvam_maya_core/screens/appearance_screen.dart';
import 'package:sarvam_maya_core/screens/home_screen.dart';
import 'package:sarvam_maya_core/screens/journey/journey_screen.dart';
import 'package:sarvam_maya_core/screens/lock_screen.dart';
import 'package:sarvam_maya_core/screens/login_screen.dart';
import 'package:sarvam_maya_core/screens/net_worth_screen.dart';
import 'package:sarvam_maya_core/screens/payday_card.dart';
import 'package:sarvam_maya_core/screens/quick_expense_screen.dart';
import 'package:sarvam_maya_core/screens/reconcile_screen.dart';
import 'package:sarvam_maya_core/screens/settings/info_pages.dart';
import 'package:sarvam_maya_core/screens/settings/settings_pages.dart';
import 'package:sarvam_maya_core/screens/settings/settings_screen.dart';
import 'package:sarvam_maya_core/screens/spending_screen.dart';
import 'package:sarvam_maya_core/screens/todo_screen.dart';
import 'package:sarvam_maya_core/data/regional_presets.dart';
import 'package:sarvam_maya_core/models/expense_category.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/shell/app_shell.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';

// Every screen, at the sizes and text scales people really use, with the app's own font (the test font is far wider).
// A layout overflow, or text that can't be laid out, is a Flutter error and fails the test with the place it happened.
const _sizes = {
  'small phone': Size(320, 640),
  'phone': Size(390, 844),
  'landscape': Size(740, 360),
  'tablet': Size(820, 1180),
};

void main() {
  setUpAll(() async {
    await (FontLoader('Metropolis')
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Regular.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Medium.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-SemiBold.otf')))
        .load();
  });
  setUp(() {
    LocalUnlock.instance = const NoUnlock();
    AppContent.forTest = AppContent(jsonDecode(File('assets/app_content.json').readAsStringSync()) as Map<String, dynamic>);
    ApiClient.instance = ApiClient(client: MockClient((_) async => http.Response('[]', 200)));
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  final appearance = AppearanceSettings();
  const account = ExpenseAccount(id: 'a', name: 'Joint everyday chequing account with a long name', kind: 'DEBIT', currency: 'CAD', balance: 0);
  final pages = SettingsPages(appearance: appearance, settings: null, admin: true, signedIn: true, onSignOut: () {});
  final safe = SafeUntilPayday.fromJson({
    'currency': 'MXN', 'payday': '2026-12-11', 'cadence': 'Every week',
    'safe': {
      'days': 10, 'balance': 123456.78, 'dueTotal': 98765.43, 'reserveTotal': 12345.67, 'safe': -87654.32,
      'accounts': [{'name': account.name}], 'reserves': [{'name': 'Emergency fund for the house'}],
      'due': [{'name': 'Electricity and water for the apartment', 'date': '2026-12-02', 'amount': 98765.43, 'kind': 'bill', 'overdue': true}],
    },
    'warnings': [{'kind': 'stale', 'names': [account.name], 'days': 123}],
    'setAsides': [{'name': 'Emergency fund for the house', 'targetDate': '2027-12-31', 'left': 99999, 'paydays': 56, 'perPayday': 1785.71}],
  });
  Widget page(Widget body) => Scaffold(body: SafeArea(child: body));
  final screens = <String, Widget Function()>{
    'sign in': () => LoginScreen(onSignedIn: () {}),
    'lock': () => LockScreen(lock: AppLock(unlock: const NoUnlock()), onUsePassword: () {}),
    'shell': () => AppShell(appearance: appearance, onSignOut: () {}),
    'home': () => page(const HomeScreen()),
    'to-do': () => page(const TodoScreen()),
    'cashflow': () => page(const SpendingScreen()),
    'wealth': () => page(const NetWorthScreen()),
    'journey': () => page(const JourneyScreen()),
    'appearance': () => page(AppearanceScreen(settings: appearance, onSignOut: () {})),
    'settings': () => SettingsScreen(appearance: appearance, onSignOut: () {}),
    'edit profile': pages.editProfile,
    'settings appearance': pages.appearancePage,
    'notifications': pages.notifications,
    'security': pages.security,
    'data and storage': pages.dataStorage,
    'sync and backup': pages.syncBackup,
    'help': pages.help,
    'about': pages.about,
    'membership': pages.membership,
    'planned features': pages.planned,
    'region and formats': () => const RegionPage(
          settings: AccountSettings(name: 'A', email: 'a@example.test', role: 'MEMBER', country: 'United States of America', timezone: 'America/Argentina/ComodRivadavia', currency: 'USD', dateFormat: 'YYYY-MM-DD', timeFormat: '12h'),
          admin: false,
        ),
    'more (admin)': () => MorePage(admin: true, help: pages.help(), membership: pages.membership(), planned: pages.planned(), about: pages.about()),
    'safe until payday': () => page(SingleChildScrollView(child: SafeUntilPaydayCard(currencies: const ['MXN', 'CAD', 'INR', 'USD', 'GBP', 'AUD'], load: (_) async => safe, onSchedule: () {}, onReconcile: () {}))),
    'reconcile': () => ReconcileScreen(accounts: const [account], history: (_) async => ReconciliationHistory(periods: const [(id: 'p', periodEnd: '2026-11-30', statement: 123456.78, sarvixNow: 123456.79, needsReview: true)], events: [(periodEnd: '2026-11-30', confirmed: false, statement: 123456.78, sarvix: 123456.79, changes: 12, at: DateTime(2026, 12, 1))])),
    'quick expense': () => QuickExpenseScreen(
          loadAccounts: () async => const [account],
          loadCategories: () async => const [ExpenseCategory(id: 'c', name: 'Groceries and household supplies')],
          loadPresets: () async => RegionalPresets.parse(File('assets/regional_presets.json').readAsStringSync()),
          loadCountry: () async => null,
        ),
  };

  for (final MapEntry(key: sizeName, value: size) in _sizes.entries) {
    for (final scale in [1.0, 1.3, 2.0]) {
      for (final MapEntry(key: name, value: build) in screens.entries) {
        testWidgets('$name · $sizeName · text ×$scale', (tester) async {
          tester.view.physicalSize = size;
          tester.view.devicePixelRatio = 1;
          tester.platformDispatcher.textScaleFactorTestValue = scale;
          addTearDown(tester.view.reset);
          addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
          final problems = <String>{};
          final before = FlutterError.onError;
          FlutterError.onError = (details) => problems.add('${details.summary} ${RegExp(r'\w+\.dart:\d+(:\d+)?').allMatches(details.toString()).map((m) => m.group(0)).take(1).join()}');
          await tester.pumpWidget(MaterialApp(theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light), home: build()));
          for (var i = 0; i < 12; i++) {
            await tester.pump(const Duration(milliseconds: 150));
          }
          // The lower parts of a long screen are only laid out once they're scrolled to.
          for (var i = 0; i < 12; i++) {
            final list = find.byType(Scrollable);
            if (list.evaluate().isEmpty) break;
            await tester.drag(list.first, const Offset(0, -500), warnIfMissed: false);
            await tester.pump(const Duration(milliseconds: 200));
          }
          FlutterError.onError = before;
          await tester.pumpWidget(const SizedBox());
          await tester.pump(const Duration(seconds: 2));
          expect(problems, isEmpty, reason: problems.join(' | '));
        });
      }
    }
  }

  // The keyboard (336 px) covers the lower part of the screen: the field being typed in stays above it, and the button
  // that sends the form can be scrolled to.
  for (final (name, field, button) in [
    ('sign in', 1, 'Sign in'),
    ('quick expense', 0, 'Save'),
    ('reconcile', 0, 'Check'),
    ('help', 0, null),
  ]) {
    for (final size in [const Size(320, 640), const Size(740, 480)]) {
      testWidgets('$name keeps its field above the keyboard · ${size.width.toInt()}', (tester) async {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(MaterialApp(theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light), home: screens[name]!()));
        for (var i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 150));
        }
        final box = find.byType(EditableText).at(field);
        await tester.ensureVisible(box);
        await tester.tap(box, warnIfMissed: false);
        const keyboard = 260.0;
        tester.view.viewInsets = const FakeViewPadding(bottom: keyboard);
        for (var i = 0; i < 8; i++) {
          await tester.pump(const Duration(milliseconds: 150));
        }
        final rect = tester.getRect(box);
        expect(rect.bottom, lessThanOrEqualTo(size.height - keyboard + 1), reason: 'the field is under the keyboard');
        expect(rect.top, greaterThanOrEqualTo(0));
        if (button != null) {
          final send = find.textContaining(RegExp('^$button'));
          if (send.evaluate().isEmpty) await tester.scrollUntilVisible(send, 120, scrollable: find.byType(Scrollable).first);
          await tester.ensureVisible(send.last);
          await tester.pump(const Duration(milliseconds: 400));
          expect(tester.getRect(send.last).bottom, lessThanOrEqualTo(size.height - keyboard + 1), reason: '$button can be reached');
        }
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 2));
      });
    }
  }

  // Screen readers and fingers: every control has a name and a 48 px target, and text has enough contrast, in both themes.
  for (final name in ['safe until payday', 'reconcile', 'quick expense', 'settings', 'help', 'about', 'security', 'membership', 'planned features']) {
    for (final brightness in Brightness.values) {
      testWidgets('$name meets the accessibility guidelines · ${brightness.name}', (tester) async {
        final handle = tester.ensureSemantics();
        tester.view.physicalSize = const Size(390, 1600);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(MaterialApp(theme: buildTheme(defaultAccent, ColourStyle.standard, brightness), home: screens[name]!()));
        for (var i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 150));
        }
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
        handle.dispose();
        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 2));
      });
    }
  }

  // Text contrast (WCAG AA, 4.5 to 1) from the colours themselves. Flutter's own guideline samples a screenshot, whose thin
  // letters come out differently on each machine: it passed on Windows and failed on Linux for the same colours.
  for (final brightness in Brightness.values) {
    for (final accent in [defaultAccent, const Color(0xFF3566E8)]) {
      testWidgets('text has enough contrast · ${brightness.name} · ${accent.toARGB32().toRadixString(16)}', (tester) async {
        late AppColors c;
        await tester.pumpWidget(MaterialApp(theme: buildTheme(accent, ColourStyle.standard, brightness), home: Builder(builder: (context) {
          c = context.colors;
          return const SizedBox();
        })));
        double ratio(Color text, Color ground) {
          final a = text.computeLuminance() + .05, b = ground.computeLuminance() + .05;
          return a > b ? a / b : b / a;
        }

        for (final (name, text, ground) in [
          ('text on page', c.text, c.bg), ('text on card', c.text, c.surface), ('text on field', c.text, c.surface2),
          ('muted on page', c.muted, c.bg), ('muted on card', c.muted, c.surface),
          ('red on page', c.expense, c.bg), ('red on card', c.expense, c.surface),
          ('muted on field', c.muted, c.surface2), ('red on field', c.expense, c.surface2), ('button', Theme.of(tester.element(find.byType(SizedBox).first)).colorScheme.onPrimary, Theme.of(tester.element(find.byType(SizedBox).first)).colorScheme.primary),
          ('text on mint', c.text, c.tintMint), ('text on peach', c.text, c.tintPeach), ('text on container', c.onContainer, c.container),
        ]) {
          expect(ratio(text, ground), greaterThanOrEqualTo(4.5), reason: name);
        }
      });
    }
  }
}
