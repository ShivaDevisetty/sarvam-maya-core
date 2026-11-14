import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/account.dart';
import 'package:sarvam_maya_core/screens/home_screen.dart';
import 'package:sarvam_maya_core/screens/net_worth_screen.dart';
import 'package:sarvam_maya_core/screens/spending_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

Widget _wrap(Widget child) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: Scaffold(body: child),
    );

void main() {
  group('Screen Data Integration Tests', () {
    test('ExpenseAccount maps JSON correctly', () {
      final json = {
        'id': 'acc-1234',
        'name': 'Everyday Checking',
        'kind': 'DEBIT',
        'currency': 'USD',
        'balance': 3500.50,
        'color': '#30A46C',
        'archived': false,
      };
      final acc = ExpenseAccount.fromJson(json);
      expect(acc.id, 'acc-1234');
      expect(acc.name, 'Everyday Checking');
      expect(acc.kind, 'DEBIT');
      expect(acc.balance, 3500.50);
      expect(acc.color, '#30A46C');
      expect(acc.archived, isFalse);
    });

    testWidgets('HomeScreen displays recent transactions and supports refresh',
        (tester) async {
      tester.view.physicalSize = const Size(1440, 1800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(_wrap(const HomeScreen()));
      await tester.pump(const Duration(seconds: 2));

      expect(find.text('Recent transactions'), findsOneWidget);
      expect(find.byType(RefreshIndicator), findsOneWidget);
      expect(find.text('Quick Command'), findsOneWidget);
      expect(find.text('⌘K'), findsNothing); // Material search: no Apple shortcut badge
      expect(find.text('Active subscriptions'), findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('SpendingScreen displays metrics and supports pull-to-refresh',
        (tester) async {
      tester.view.physicalSize = const Size(1440, 1800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(_wrap(const SpendingScreen()));
      await tester.pump(const Duration(seconds: 2));

      expect(find.text('Spending'), findsWidgets);
      expect(find.text('Income vs spending'), findsOneWidget);
      expect(find.text('Spending by category'), findsOneWidget);
      expect(find.byType(RefreshIndicator), findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('NetWorthScreen displays wallets and supports pull-to-refresh',
        (tester) async {
      tester.view.physicalSize = const Size(1440, 1800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(_wrap(const NetWorthScreen()));
      await tester.pump(const Duration(seconds: 2));

      expect(find.text('Net Worth'), findsWidgets);
      expect(find.text('Personal wallets'), findsOneWidget);
      expect(find.text('Total bank balance'), findsOneWidget);
      expect(find.byType(RefreshIndicator), findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
    });

    test('ApiClient loads accounts and transactions with custom client',
        () async {
      final mock = MockClient((req) async {
        if (req.url.path == '/api/expenses/accounts') {
          return http.Response(
            jsonEncode([
              {
                'id': 'acc-1',
                'name': 'Primary Checking',
                'kind': 'DEBIT',
                'balance': 2400.0,
                'currency': 'USD',
              }
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if (req.url.path == '/api/expenses/transactions') {
          return http.Response(
            jsonEncode([
              {
                'id': 'tx-1',
                'type': 'EXPENSE',
                'description': 'Target Store',
                'amount': 38.25,
                'currency': 'USD',
                'date': '2026-10-27',
                'accountId': 'acc-1',
              }
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('Not Found', 404);
      });

      final client = ApiClient(client: mock);
      final accounts = await client.getAccounts();
      final txs = await client.getTransactions(limit: 5);

      expect(accounts.length, 1);
      expect(accounts.first.name, 'Primary Checking');
      expect(accounts.first.balance, 2400.0);

      expect(txs.length, 1);
      expect(txs.first.description, 'Target Store');
      expect(txs.first.amount, 38.25);
    });
  });
}
