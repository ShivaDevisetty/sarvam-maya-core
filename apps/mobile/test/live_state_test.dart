import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/data/sample.dart';
import 'package:sarvam_maya_core/screens/home_screen.dart';
import 'package:sarvam_maya_core/screens/journey/journey_screen.dart';
import 'package:sarvam_maya_core/screens/net_worth_screen.dart';
import 'package:sarvam_maya_core/screens/spending_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/session.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';
import 'package:sarvam_maya_core/widgets/common.dart';
import 'package:sarvam_maya_core/widgets/live_state.dart';

// Phase 1: signed in, the phone shows only the account's own figures. Placeholders until the site answers, a
// failed refresh keeps the last real answer with when it loaded and Retry, and no failure turns into sample data.

const _sampleTx = "Groceries · Trader Joe's";
const _sampleSub = 'Netflix Premium';

Widget _wrap(Widget child, {Brightness brightness = Brightness.light}) =>
    MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, brightness),
      home: Scaffold(body: child),
    );

http.Response _json(Object body) => http.Response(jsonEncode(body), 200,
    headers: {'content-type': 'application/json'});

final _tx = {
  'id': 'tx-1',
  'type': 'EXPENSE',
  'description': 'Target Store',
  'amount': 38.25,
  'currency': 'USD',
  'date': '2026-11-20',
  'accountId': 'acc-1',
};
final _account = {
  'id': 'acc-9876',
  'name': 'Primary Checking',
  'kind': 'DEBIT',
  'balance': 2400.0,
  'currency': 'USD'
};

/// Answers like the site: [accounts] and [txs] as given, no subscriptions, budgets, goals or milestones.
Future<http.Response> Function(http.Request) _site(
        {List<Object> accounts = const [], List<Object> txs = const []}) =>
    (req) async => switch (req.url.path) {
          '/api/expenses/accounts' => _json(accounts),
          '/api/expenses/transactions' => _json(txs),
          '/api/profile/journey' => _json({'milestones': <Object>[]}),
          _ => _json(<Object>[]),
        };

Finder _shimmer(String label) =>
    find.byWidgetPredicate((w) => w is Shimmer && w.label == label);

late Future<http.Response> Function(http.Request) _handler;
var _requests = 0;

void _signIn(Future<http.Response> Function(http.Request) handler,
    {bool signedIn = true}) {
  _handler = handler;
  ApiClient.instance = ApiClient(
    client: MockClient((req) {
      // Merchant logos aren't anyone's figures.
      if (!req.url.path.startsWith('/api/logos')) _requests++;
      return _handler(req);
    }),
    signedInForTest: signedIn,
  );
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}

void _phone(WidgetTester tester, [double width = 390]) {
  tester.view.physicalSize = Size(width, 1800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

void main() {
  // The app's own font, so text is as wide as on a phone (the test font's square glyphs are wider).
  setUpAll(() async {
    await (FontLoader('Metropolis')
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Regular.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Medium.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-SemiBold.otf')))
        .load();
  });
  setUp(() {
    _requests = 0;
    LiveCache.clear();
    amountsHidden.value = false;
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
    Motion.reduced = false;
  });

  test('a failure is named for what went wrong, never as data', () {
    expect(LoadFailure.of(TimeoutException('slow')), LoadFailure.timeout);
    expect(LoadFailure.of(http.ClientException('Connection refused')),
        LoadFailure.offline);
    expect(LoadFailure.of(const HttpException('Unauthorized', status: 401)),
        LoadFailure.session);
    expect(LoadFailure.of(const HttpException('Failed (500)', status: 500)),
        LoadFailure.server);
    expect(
        LoadFailure.of(const FormatException('not JSON')), LoadFailure.server);
    expect(
        HttpException.from(http.Response('{"error":"Unauthorized"}', 401), 'x')
            .status,
        401);
  });

  test('the refresh time reads as a clock time today and with the date before',
      () {
    final now = DateTime(2026, 11, 21, 18);
    expect(loadedAtLabel(DateTime(2026, 11, 21, 14, 2), now), '14:02');
    expect(loadedAtLabel(DateTime(2026, 11, 20, 9, 5), now), '20 Nov, 09:05');
  });

  testWidgets(
      'Home shows placeholders, not sample figures, until the site answers',
      (tester) async {
    _phone(tester);
    final answer = Completer<http.Response>();
    _signIn((req) => req.url.path == '/api/expenses/transactions'
        ? answer.future
        : _site()(req));

    await tester.pumpWidget(_wrap(const HomeScreen()));
    await _settle(tester);
    expect(_shimmer('Loading recent transactions'), findsOneWidget);
    expect(_shimmer('Loading net worth'), findsOneWidget);
    expect(find.text(_sampleTx), findsNothing);
    expect(find.text(_sampleSub), findsNothing);

    answer.complete(_json([_tx]));
    await _settle(tester);
    expect(find.text('Target Store'), findsOneWidget);
    expect(find.textContaining('Updated '), findsOneWidget);
    expect(find.text('No accounts yet'),
        findsOneWidget); // no accounts: no net worth made up
    expect(find.text(_sampleTx), findsNothing);
  });

  testWidgets(
      'Home offline with nothing loaded says so, offers Retry, and Retry loads the real list',
      (tester) async {
    _phone(tester);
    _signIn((_) async => throw http.ClientException('Failed host lookup'));

    await tester.pumpWidget(_wrap(const HomeScreen()));
    await _settle(tester);
    expect(find.text("Couldn't load your transactions"), findsOneWidget);
    expect(find.text("You're offline."), findsOneWidget);
    expect(find.text(_sampleTx), findsNothing);
    expect(find.text(_sampleSub), findsNothing);

    _handler = _site(txs: [_tx]);
    await tester.tap(find.text('Retry'));
    await _settle(tester);
    expect(find.text('Target Store'), findsOneWidget);
    expect(find.text("Couldn't load your transactions"), findsNothing);
  });

  testWidgets(
      'a failed refresh keeps the last real figures and says when they loaded',
      (tester) async {
    _phone(tester);
    _signIn(_site(accounts: [_account], txs: [_tx]));
    await tester.pumpWidget(_wrap(const HomeScreen()));
    await _settle(tester);
    expect(find.text('Target Store'), findsOneWidget);

    _handler = (_) async => http.Response('{"error":"Internal error"}', 500);
    unawaited(tester
        .state<RefreshIndicatorState>(find.byType(RefreshIndicator))
        .show());
    await _settle(tester);
    expect(find.textContaining("Couldn't refresh. Showing what loaded at "),
        findsOneWidget);
    expect(find.text("The site couldn't send your figures."), findsOneWidget);
    expect(find.text('Target Store'), findsOneWidget);
    expect(find.text(money(2400)), findsOneWidget); // the real net worth stays
    expect(find.text(_sampleTx), findsNothing);
  });

  testWidgets(
      'switching back to a tab shows its last real answer at once, while it refreshes',
      (tester) async {
    _phone(tester);
    _signIn(_site(accounts: [_account], txs: [_tx]));
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    expect(find.text('Primary Checking'.toUpperCase()), findsWidgets);

    final slow = Completer<http.Response>();
    _handler = (_) => slow.future;
    await tester.pumpWidget(_wrap(const SizedBox()));
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await tester.pump();
    expect(_shimmer('Loading your wallets'),
        findsNothing); // no flash of placeholders
    expect(find.text('Refreshing from server…'), findsOneWidget);
    slow.complete(http.Response('{}', 503));
    await _settle(tester);
  });

  testWidgets('a site that never answers times out with its own message',
      (tester) async {
    _phone(tester);
    _signIn((_) => Completer<http.Response>().future);
    await tester.pumpWidget(_wrap(const SpendingScreen()));
    await tester.pump(liveTimeout + const Duration(seconds: 1));
    await _settle(tester);
    expect(find.text("Couldn't load your cashflow"), findsOneWidget);
    expect(find.text('The site took too long to answer.'), findsOneWidget);
    expect(find.text('Budgets'), findsNothing); // no sample budgets
  });

  testWidgets('an ended session is named as such', (tester) async {
    _phone(tester);
    _signIn((_) async => http.Response('{"error":"Unauthorized"}', 401));
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    expect(find.text("Couldn't load your balances"), findsOneWidget);
    expect(find.text('Your session has ended. Sign in again.'), findsOneWidget);
    // The site confirmed it (its /api/auth/session answered 401 too): the app goes back to sign-in.
    expect(ApiClient.instance.ended.value, SessionEnd.expired);
    expect(ApiClient.instance.isSignedIn, isFalse);
    expect(find.text(money(netWorth.netWorth)), findsNothing);
  });

  testWidgets(
      'a signed-in account with nothing yet sees empty states, not samples',
      (tester) async {
    _phone(tester);
    _signIn(_site());
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    expect(find.text('No accounts yet'), findsOneWidget);
    expect(find.text('Total bank balance'), findsNothing);

    await tester.pumpWidget(_wrap(const SpendingScreen()));
    await _settle(tester);
    expect(find.text('No transactions yet'), findsOneWidget);
    expect(find.text('No budgets yet. Add them in Budget on the web.'),
        findsOneWidget);

    await tester.pumpWidget(_wrap(const JourneyScreen()));
    await _settle(tester);
    expect(find.text('Your journey starts here'), findsOneWidget);
  });

  testWidgets(
      'Look around (signed out) keeps the sample figures and asks the site nothing',
      (tester) async {
    _phone(tester);
    _signIn(_site(), signedIn: false);
    await tester.pumpWidget(_wrap(const HomeScreen()));
    await _settle(tester);
    expect(find.text(_sampleTx), findsOneWidget);
    await tester.pumpWidget(_wrap(const SpendingScreen()));
    await _settle(tester);
    expect(find.text('Sample figures. Sign in to see yours.'), findsOneWidget);
    expect(find.text('${(budgets.first.$2 * 100).round()}%'),
        findsOneWidget); // a sample budget
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    expect(find.text('Total bank balance'), findsOneWidget);
    await tester.pumpWidget(_wrap(const JourneyScreen()));
    await _settle(tester);
    expect(
        find.text('Your journey shows here once you sign in'), findsOneWidget);
    expect(_requests, 0);
    expect(find.textContaining('Updated '), findsNothing);
  });

  testWidgets('placeholders sweep normally and hold still under reduced motion',
      (tester) async {
    _phone(tester);
    await tester.pumpWidget(_wrap(const Shimmer(child: Skeleton())));
    expect(
        find.descendant(
            of: find.byType(Shimmer), matching: find.byType(Animate)),
        findsOneWidget);
    await _settle(tester); // flutter_animate starts on a timer
    Motion.reduced = true;
    await tester.pumpWidget(_wrap(const Shimmer(child: Skeleton(width: 10))));
    expect(
        find.descendant(
            of: find.byType(Shimmer), matching: find.byType(Animate)),
        findsNothing);
    await tester.pump();
  });

  for (final width in [320.0, 390.0, 1024.0]) {
    for (final brightness in Brightness.values) {
      testWidgets(
          'loading, failed and stale states fit at ${width.round()} px, ${brightness.name}',
          (tester) async {
        _phone(tester, width);
        for (final screen in const [
          HomeScreen(),
          SpendingScreen(),
          NetWorthScreen(),
          JourneyScreen()
        ]) {
          LiveCache.clear();
          final hold = Completer<http.Response>();
          _signIn((_) => hold.future);
          await tester.pumpWidget(_wrap(screen, brightness: brightness));
          await _settle(tester); // placeholders
          hold.complete(http.Response('{}', 500));
          await _settle(tester); // failed first load
          _handler = _site(accounts: [_account], txs: [_tx]);
          await tester.tap(find.text('Retry'));
          await _settle(tester); // real figures
          _handler = (_) async => throw http.ClientException('offline');
          unawaited(tester
              .state<RefreshIndicatorState>(find.byType(RefreshIndicator))
              .show());
          await _settle(tester); // stale, with the notice
          expect(find.textContaining("Couldn't refresh."), findsOneWidget,
              reason: '$screen');
          await tester.pumpWidget(_wrap(const SizedBox()));
        }
      });
    }
  }
}
