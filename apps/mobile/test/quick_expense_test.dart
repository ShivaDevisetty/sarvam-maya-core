import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/data/regional_presets.dart';
import 'package:sarvam_maya_core/models/account.dart';
import 'package:sarvam_maya_core/models/expense_category.dart';
import 'package:sarvam_maya_core/models/transaction.dart';
import 'package:sarvam_maya_core/screens/quick_expense_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// Quick Expense (B3) on fakes: no network. The presets are the app's own asset file.
void main() {
  final presets = RegionalPresets.parse(File('assets/regional_presets.json').readAsStringSync());
  const accounts = [
    ExpenseAccount(id: 'hdfc', name: 'HDFC', kind: 'DEBIT', currency: 'INR', balance: 0),
    ExpenseAccount(id: 'td', name: 'TD Chequing', kind: 'DEBIT', currency: 'CAD', balance: 0),
  ];
  const categories = [ExpenseCategory(id: 'food', name: 'Food'), ExpenseCategory(id: 'pay', name: 'Salary', isIncome: true)];

  Widget host(Future<ExpenseTransaction> Function(ExpenseTransactionInput) save) => MaterialApp(
        theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light),
        home: QuickExpenseScreen(
          loadAccounts: () async => accounts,
          loadCategories: () async => categories,
          loadPresets: () async => presets,
          loadCountry: () async => null,
          save: save,
        ),
      );

  ExpenseTransaction savedFrom(ExpenseTransactionInput input) => ExpenseTransaction(
        id: 't1', type: 'EXPENSE', description: input.description, currency: input.currency, amount: input.amount, date: input.date, accountId: input.accountId);

  // A tall phone-sized window, so the whole form fits.
  Future<void> pumpHost(WidgetTester tester, Widget app) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(app);
  }

  Future<void> tapSave(WidgetTester tester, {bool settle = true}) async {
    await tester.ensureVisible(find.byType(FilledButton));
    await tester.pump();
    await tester.tap(find.byType(FilledButton));
    settle ? await tester.pumpAndSettle() : await tester.pump();
  }

  Future<void> fill(WidgetTester tester, String amount) async {
    await tester.enterText(find.byType(TextField).first, amount);
    await tester.tap(find.text('Category'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Food').last);
    await tester.pumpAndSettle();
  }

  testWidgets('an INR account offers India\'s methods, and only spending categories', (tester) async {
    await pumpHost(tester, host((input) async => savedFrom(input)));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(ChoiceChip, 'UPI'), findsOneWidget);
    expect(find.widgetWithText(ChoiceChip, 'Interac e-Transfer'), findsNothing);
    await tester.tap(find.text('Category'));
    await tester.pumpAndSettle();
    expect(find.text('Salary'), findsNothing);
  });

  testWidgets('the account holder\'s country decides the methods, whatever the account\'s currency', (tester) async {
    await pumpHost(tester, MaterialApp(
      theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light),
      home: QuickExpenseScreen(
        loadAccounts: () async => accounts.reversed.toList(),
        loadCategories: () async => categories,
        loadPresets: () async => presets,
        loadCountry: () async => ' india ',
        save: (input) async => savedFrom(input),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.textContaining('TD Chequing · CAD'), findsOneWidget);
    expect(find.widgetWithText(ChoiceChip, 'UPI'), findsOneWidget);
    expect(find.widgetWithText(ChoiceChip, 'Interac e-Transfer'), findsNothing);
    expect(presets.forAccount('USD', 'Germany').code, 'OTHER');
    for (final (typed, code) in [('Canadá', 'CA'), ('CANADÁ', 'CA'), ('Me\u0301xico', 'MX'), ('MÉXICO', 'MX'), (' U.K. ', 'GB')]) {
      expect(presets.forAccount('USD', typed).code, code, reason: typed);
    }
    expect(presets.forAccount('CAD', null).code, 'CA');
  });

  testWidgets('a CAD account switches to Canada\'s methods', (tester) async {
    await pumpHost(tester, host((input) async => savedFrom(input)));
    await tester.pumpAndSettle();
    await tester.tap(find.text('HDFC · INR'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('TD Chequing · CAD').last);
    await tester.pumpAndSettle();
    expect(find.widgetWithText(ChoiceChip, 'Interac e-Transfer'), findsOneWidget);
    expect(find.widgetWithText(ChoiceChip, 'Interac Debit'), findsOneWidget);
    expect(find.widgetWithText(ChoiceChip, 'UPI'), findsNothing);
  });

  testWidgets('nothing is sent without a category', (tester) async {
    var calls = 0;
    await pumpHost(tester, host((input) async {
      calls++;
      return savedFrom(input);
    }));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '450');
    await tapSave(tester);
    expect(find.text('Choose a category.'), findsOneWidget);
    expect(calls, 0);
  });

  testWidgets('a double tap saves once, with the account\'s currency, the method and a save key', (tester) async {
    final sent = <ExpenseTransactionInput>[];
    final reply = Completer<ExpenseTransaction>();
    await pumpHost(tester, host((input) {
      sent.add(input);
      return reply.future;
    }));
    await tester.pumpAndSettle();
    await fill(tester, '450');
    await tapSave(tester, settle: false);
    await tapSave(tester, settle: false); // disabled while saving
    expect(sent.length, 1);
    expect(sent.single.amount, 450);
    expect(sent.single.currency, 'INR');
    expect(sent.single.paymentMethod, 'UPI');
    expect(sent.single.clientKey, isNotNull);
    expect(find.text('Saved'), findsNothing, reason: 'confirmation only after the server answers');
    reply.complete(savedFrom(sent.single));
    await tester.pumpAndSettle();
    expect(find.text('Saved'), findsOneWidget);
  });

  testWidgets('a failed save keeps the entry, and the retry sends the same key', (tester) async {
    final sent = <ExpenseTransactionInput>[];
    await pumpHost(tester, host((input) async {
      sent.add(input);
      if (sent.length == 1) throw const HttpException('No connection');
      return savedFrom(input);
    }));
    await tester.pumpAndSettle();
    await fill(tester, '25.50');
    await tapSave(tester);
    expect(find.text('No connection'), findsOneWidget);
    expect(find.text('25.50'), findsOneWidget);
    expect(find.text('Saved'), findsNothing, reason: 'T16: success is shown only once the server confirms it');
    await tapSave(tester);
    expect(sent.length, 2);
    expect(sent[1].clientKey, sent[0].clientKey);
    expect(find.text('Saved'), findsOneWidget);
  });

  // U23: typed but not saved, Back asks first; Keep editing stays, Discard leaves.
  testWidgets('Back with an unsaved amount asks before discarding it', (tester) async {
    final nav = GlobalKey<NavigatorState>();
    await pumpHost(tester, MaterialApp(
      navigatorKey: nav,
      theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light),
      home: const Scaffold(body: Text('Home')),
    ));
    nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => QuickExpenseScreen(
          loadAccounts: () async => accounts,
          loadCategories: () async => categories,
          loadPresets: () async => presets,
          loadCountry: () async => null,
          save: (input) async => savedFrom(input),
        )));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '250');
    await tester.pump();

    nav.currentState!.maybePop();
    await tester.pumpAndSettle();
    expect(find.text('Discard your changes?'), findsOneWidget);
    await tester.tap(find.text('Keep editing'));
    await tester.pumpAndSettle();
    expect(find.text('Quick expense'), findsOneWidget, reason: 'still editing');

    nav.currentState!.maybePop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Discard'));
    await tester.pumpAndSettle();
    expect(find.text('Home'), findsOneWidget);
  });

  testWidgets('Back with nothing typed leaves at once', (tester) async {
    final nav = GlobalKey<NavigatorState>();
    await pumpHost(tester, MaterialApp(navigatorKey: nav, theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light), home: const Scaffold(body: Text('Home'))));
    nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => QuickExpenseScreen(
          loadAccounts: () async => accounts, loadCategories: () async => categories, loadPresets: () async => presets, loadCountry: () async => null, save: (input) async => savedFrom(input))));
    await tester.pumpAndSettle();
    nav.currentState!.maybePop();
    await tester.pumpAndSettle();
    expect(find.text('Discard your changes?'), findsNothing);
    expect(find.text('Home'), findsOneWidget);
  });
}
