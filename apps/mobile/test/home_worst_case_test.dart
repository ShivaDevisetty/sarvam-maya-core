import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/screens/home_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/common.dart';

// Home with the worst data the site accepts (break-ui): a 120-character description, an 80-character merchant, a
// 60-character category, amounts up to 10^12 (expensesTypes.ts), a missing category, a picture name the phone doesn't
// bundle, an emoji, a bad colour; then one of each, and nothing at all. Every state at a narrow phone with large text,
// a phone and a tablet must lay out without an overflow. `--dart-define=HOME_SHOTS=<folder>` also saves each as a PNG.
const _shots = String.fromEnvironment('HOME_SHOTS');

final _worst = (
  txs: [
    {
      'id': 't1', 'type': 'EXPENSE', 'currency': 'INR', 'amount': 98765432.10, 'date': '2026-12-05', 'accountId': 'a1',
      'description': 'Quarterly maintenance for the Wiśniewska-Kowalczyk family flat, Block C, unit 1204, incl. parking, gym and pool',
      'merchant': 'Northwind Industries Holdings Residential Property Management Services Pvt Ltd',
      'category': {'name': 'Home maintenance, repairs and household services for rentals', 'icon': 'house', 'color': '#8D6E63'},
    },
    {'id': 't2', 'type': 'INCOME', 'currency': 'USD', 'amount': 0.5, 'date': '2026-12-04', 'accountId': 'a1', 'description': 'Jo'},
    {
      'id': 't3', 'type': 'EXPENSE', 'currency': 'USD', 'amount': 1e12, 'date': '2026-12-03', 'accountId': 'a1',
      'description': '', 'merchant': 'Bartholomew Fitzgerald & Sons',
      'category': {'name': 'Shopping', 'icon': 'shopping-cart-web-only', 'color': '#zzz'},
    },
    {
      'id': 't4', 'type': 'EXPENSE', 'currency': 'EUR', 'amount': 12.0, 'date': '2026-12-02', 'accountId': 'a1',
      'description': 'Party', 'category': {'name': 'Celebrations', 'icon': 'emoji:🎉', 'color': '#FFA726'},
    },
    {'id': 't5', 'type': 'EXPENSE', 'currency': 'GBP', 'amount': 3.99, 'date': '2026-12-01', 'accountId': 'a1', 'description': 'Coffee'},
  ],
  subs: [
    {'id': 's1', 'name': 'Microsoft 365 Family (annual plan shared with six people, renews automatically)', 'amount': 129999.99, 'currency': 'INR', 'billingCycle': 'yearly', 'active': true},
    {'id': 's2', 'name': 'X', 'amount': 8, 'currency': 'USD', 'billingCycle': 'monthly', 'nextRenewal': '2026-12-31', 'active': true},
    for (var i = 3; i <= 9; i++)
      {'id': 's$i', 'name': 'Service $i', 'amount': 1, 'currency': 'USD', 'billingCycle': 'monthly', 'nextRenewal': '2026-12-20', 'active': true},
  ],
  accounts: [
    {'id': 'a1', 'name': 'Savings', 'kind': 'DEBIT', 'balance': 987654321098.76, 'currency': 'USD'},
    {'id': 'a2', 'name': 'Card', 'kind': 'CREDIT', 'balance': -12345.67, 'currency': 'USD'},
  ],
);

Map<String, ({List<Object> txs, List<Object> subs, List<Object> accounts})> get _states => {
      'worst': _worst,
      'one': (txs: [_worst.txs[3]], subs: [_worst.subs[1]], accounts: [_worst.accounts[0]]),
      'empty': (txs: <Object>[], subs: <Object>[], accounts: <Object>[]),
    };

void main() {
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

  test('breakableNumber allows a break only after group separators', () {
    expect(breakableNumber('\$1,000,000.00'), '\$1,\u200B000,\u200B000.00');
    expect(breakableNumber('EUR 12.00'), 'EUR \u200B12.00');
    expect(breakableNumber('12.5'), '12.5');
  });

  for (final MapEntry(key: state, value: data) in _states.entries) {
    for (final (size, scale) in [(const Size(320, 2400), 2.0), (const Size(390, 1600), 1.0), (const Size(820, 1600), 1.3)]) {
      testWidgets('Home · $state · ${size.width.round()} · text ×$scale', (tester) async {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1;
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.view.reset);
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        ApiClient.instance = ApiClient(
          signedInForTest: true,
          client: MockClient((req) async => http.Response(
                jsonEncode(switch (req.url.path) {
                  '/api/expenses/transactions' => data.txs,
                  '/api/budget/subscriptions' => data.subs,
                  '/api/expenses/accounts' => data.accounts,
                  _ => <Object>[],
                }),
                200,
                headers: {'content-type': 'application/json; charset=utf-8'},
              )),
        );
        final semantics = tester.ensureSemantics();
        final problems = <String>[];
        final before = FlutterError.onError;
        FlutterError.onError = (d) => problems.add(d.summary.toString());
        final key = GlobalKey();
        await tester.pumpWidget(RepaintBoundary(
          key: key,
          child: MaterialApp(
            debugShowCheckedModeBanner: false,
            theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
            home: const Scaffold(body: SafeArea(child: HomeScreen())),
          ),
        ));
        for (var i = 0; i < 20; i++) {
          await tester.pump(const Duration(milliseconds: 150));
        }
        FlutterError.onError = before;
        expect(problems, isEmpty, reason: problems.join(' | '));

        switch (state) {
          case 'worst':
            expect(find.text('5 recent'), findsOneWidget);
            expect(find.text('9 active'), findsOneWidget);
            // An empty description shows the merchant; a missing category leaves only the date.
            expect(find.text('Bartholomew Fitzgerald & Sons'), findsOneWidget);
            // Amounts are never shortened: each is announced and drawn in full, wherever the row puts it.
            for (final label in [r'$987,654,308,753.09', 'out ₹98,765,432.10', 'out \$1,000,000,000,000.00', 'in \$0.50']) {
              expect(find.bySemanticsLabel(label), findsOneWidget, reason: label);
            }
          case 'one':
            expect(find.text('1 recent'), findsOneWidget);
            expect(find.text('1 active'), findsOneWidget);
          case 'empty':
            expect(find.text('No accounts yet'), findsOneWidget);
            expect(find.textContaining('No transactions yet'), findsOneWidget);
            expect(find.text('Active subscriptions'), findsNothing);
        }

        if (_shots.isNotEmpty) {
          await tester.runAsync(() async {
            final image = await (key.currentContext!.findRenderObject()! as RenderRepaintBoundary).toImage();
            final png = await image.toByteData(format: ui.ImageByteFormat.png);
            File('$_shots/home-$state-${size.width.round()}-x$scale.png').writeAsBytesSync(png!.buffer.asUint8List());
          });
        }
        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 2));
        semantics.dispose();
      });
    }
  }
}
