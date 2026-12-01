import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/models/account.dart';
import 'package:sarvam_maya_core/models/payday.dart';
import 'package:sarvam_maya_core/screens/payday_card.dart';
import 'package:sarvam_maya_core/screens/reconcile_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// Safe until payday and statement reconciliation on the phone, on fakes: no network.
void main() {
  Map<String, dynamic> answer({double safe = 120.5, String? payday = '2026-12-11'}) => {
        'currency': 'USD', 'today': '2026-12-01', 'payday': payday, 'cadence': 'Every week',
        'safe': payday == null
            ? null
            : {
                'payday': payday, 'days': 10, 'balance': 500, 'dueTotal': 300, 'reserveTotal': 79.5, 'safe': safe,
                'accounts': [{'name': 'Chequing with a name long enough to wrap', 'balance': 500}],
                'reserves': [{'name': 'Holiday', 'amount': 79.5}],
                'due': [for (var i = 0; i < 8; i++) {'name': 'Bill $i', 'date': '2026-12-0${i + 1}', 'amount': 37.5, 'kind': i.isEven ? 'bill' : 'renewal', 'overdue': i == 0}],
              },
        'warnings': [{'kind': 'stale', 'names': ['Chequing'], 'days': 41}],
        'setAsides': [{'name': 'Holiday', 'targetDate': '2027-03-01', 'left': 900, 'paydays': 12, 'perPayday': 75}, {'name': 'Late', 'targetDate': '2026-12-02', 'left': 40, 'paydays': 0, 'perPayday': null}],
      };
  Widget app(Widget child) => MaterialApp(theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light), home: child);
  Widget card(Future<SafeUntilPayday> Function(String) load, {List<String> currencies = const ['USD']}) =>
      app(Scaffold(body: SingleChildScrollView(child: SafeUntilPaydayCard(currencies: currencies, load: load))));

  test('a schedule reads and writes as the site stores it', () {
    for (final s in const [
      PaySchedule('weekly', anchor: '2026-12-04'),
      PaySchedule('biweekly', anchor: '2026-12-04'),
      PaySchedule('twice-monthly', days: [15, 31]),
      PaySchedule('monthly', days: [31]),
      PaySchedule('irregular', anchor: '2026-12-20'),
    ]) {
      expect(s.valid, isTrue, reason: s.cadence);
      expect(PaySchedule.ofPlan({'payday': 1, 'schedule': s.toJson()}).toJson(), s.toJson());
      expect(s.payday, inInclusiveRange(1, 28));
    }
    expect(PaySchedule.ofPlan(const {'payday': 15}).toJson(), const PaySchedule('monthly', days: [15]).toJson());
    for (final bad in const [PaySchedule('weekly'), PaySchedule('monthly', days: [32]), PaySchedule('monthly', days: [0]), PaySchedule('twice-monthly', days: [15, 15]), PaySchedule('twice-monthly', days: [15])]) {
      expect(bad.valid, isFalse, reason: '${bad.toJson()}');
    }
  });

  testWidgets('the sum, the warnings and the set-asides show', (tester) async {
    await tester.pumpWidget(card((_) async => SafeUntilPayday.fromJson(answer())));
    await tester.pumpAndSettle();
    expect(find.text('Safe to spend until payday'), findsOneWidget);
    expect(find.text(r'$120.50'), findsOneWidget);
    expect(find.text(r'-$300.00'), findsOneWidget);
    expect(find.text('and 2 more'), findsOneWidget);
    expect(find.textContaining('nothing recorded for 41 days'), findsOneWidget);
    expect(find.text('12 paydays before 2027-03-01'), findsOneWidget);
    expect(find.textContaining('no payday is known before 2026-12-02'), findsOneWidget);
  });

  testWidgets('a shortfall says how much', (tester) async {
    await tester.pumpWidget(card((_) async => SafeUntilPayday.fromJson(answer(safe: -40))));
    await tester.pumpAndSettle();
    expect(find.text('Short before payday'), findsOneWidget);
    expect(find.text(r'$40.00 short'), findsOneWidget);
  });

  testWidgets('a failed load shows no figure, and can be tried again', (tester) async {
    var fail = true;
    await tester.pumpWidget(card((_) async => fail ? throw const HttpException('no') : SafeUntilPayday.fromJson(answer())));
    await tester.pumpAndSettle();
    expect(find.textContaining('Couldn\'t work this out'), findsOneWidget);
    expect(find.textContaining(r'$'), findsNothing);
    fail = false;
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.text(r'$120.50'), findsOneWidget);
  });

  testWidgets('a typed payday that has passed asks for the next one', (tester) async {
    await tester.pumpWidget(card((_) async => SafeUntilPayday.fromJson(answer(payday: null))));
    await tester.pumpAndSettle();
    expect(find.text('The payday you typed has passed. Enter the next one.'), findsOneWidget);
  });

  testWidgets('an answer for the currency before this one is dropped', (tester) async {
    final slow = Completer<SafeUntilPayday>();
    await tester.pumpWidget(card((code) => code == 'USD' ? slow.future : Future.value(SafeUntilPayday.fromJson({...answer(safe: 7), 'currency': code})), currencies: const ['USD', 'INR']));
    await tester.tap(find.text('INR'));
    await tester.pumpAndSettle();
    slow.complete(SafeUntilPayday.fromJson(answer(safe: 999)));
    await tester.pumpAndSettle();
    expect(find.text('₹7.00'), findsOneWidget);
    expect(find.textContaining('999'), findsNothing);
  });

  const accounts = [
    ExpenseAccount(id: 'a', name: 'Chequing', kind: 'DEBIT', currency: 'USD', balance: 0),
    ExpenseAccount(id: 'b', name: 'Visa', kind: 'CREDIT', currency: 'USD', balance: 0),
  ];
  Widget reconcile({
    Future<StatementCheck> Function(String, String, double, {bool confirm})? check,
    Future<List<ReconciledPeriod>> Function(String)? history,
    List<ReconciliationEvent> events = const [],
    Future<void> Function(String)? reopen,
  }) =>
      app(ReconcileScreen(
        accounts: accounts,
        today: DateTime(2026, 12, 1),
        check: check ?? (a, d, b, {confirm = false}) async => StatementCheck(statement: b, sarvix: b, difference: 0, confirmed: confirm),
        history: (id) async => ReconciliationHistory(periods: await (history ?? (_) async => const <ReconciledPeriod>[])(id), events: events),
        reopen: reopen ?? (_) async {},
      ));

  testWidgets('a statement that matches can be confirmed, once', (tester) async {
    final sent = <String>[];
    await tester.pumpWidget(reconcile(check: (a, d, b, {confirm = false}) async {
      sent.add('$a $d $b $confirm');
      return StatementCheck(statement: b, sarvix: b, difference: 0, confirmed: confirm);
    }));
    await tester.enterText(find.byType(TextField), '1,250.50');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Confirm reconciled'));
    await tester.pumpAndSettle();
    expect(sent, ['a 2026-12-01 1250.5 false', 'a 2026-12-01 1250.5 true']);
    expect(find.text('Reconciled.'), findsOneWidget);
    expect(find.text('Confirm reconciled'), findsNothing);
  });

  testWidgets('one that differs can\'t, and shows what could explain it', (tester) async {
    await tester.pumpWidget(reconcile(check: (a, d, b, {confirm = false}) async =>
        StatementCheck(statement: b, sarvix: 90, difference: b - 90, candidates: const [(description: 'Rent', date: '2026-11-30', amount: 10, afterStatement: false)])));
    await tester.enterText(find.byType(TextField), '100');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    expect(find.text(r'Difference $10.00'), findsOneWidget);
    expect(find.textContaining('Rent · 2026-11-30'), findsOneWidget);
    expect(find.text('Confirm reconciled'), findsNothing);
    // Typing again drops the old answer, so it can't be confirmed for another figure.
    await tester.enterText(find.byType(TextField), '90');
    await tester.pump();
    expect(find.text(r'Difference $10.00'), findsNothing);
  });

  testWidgets('an unreadable balance isn\'t sent; a refusal says why', (tester) async {
    var sent = 0;
    await tester.pumpWidget(reconcile(check: (a, d, b, {confirm = false}) async {
      sent++;
      throw const HttpException('A statement date can\'t be in the future', status: 400);
    }));
    await tester.enterText(find.byType(TextField), '12.345');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    expect(sent, 0);
    await tester.enterText(find.byType(TextField), '12.34');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    expect(find.text('A statement date can\'t be in the future'), findsOneWidget);
  });

  testWidgets('the history shows each confirming and reopening', (tester) async {
    final json = ReconciliationHistory.fromJson({
      'history': [],
      'events': [
        {'periodEnd': '2026-10-31', 'event': 'REOPENED', 'statementBalance': 10, 'appBalance': 5, 'changes': 1, 'at': '2026-12-01T10:00:00.000Z'},
        {'periodEnd': '2026-10-31', 'event': 'CONFIRMED', 'statementBalance': 10, 'appBalance': 10, 'changes': 0, 'at': '2026-11-02T10:00:00.000Z'},
      ],
    });
    await tester.pumpWidget(reconcile(events: json.events));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('History'), 120, scrollable: find.byType(Scrollable).first);
    await tester.tap(find.text('History'));
    await tester.pumpAndSettle();
    expect(find.text('Reopened · period to 2026-10-31'), findsOneWidget);
    expect(find.text('Confirmed · period to 2026-10-31'), findsOneWidget);
    expect(find.text('1 transaction added or edited since it was confirmed'), findsOneWidget);
    // An older site sends no events: nothing shows, and nothing breaks.
    expect(ReconciliationHistory.fromJson({'history': []}).events, isEmpty);
  });

  testWidgets('reopening asks first', (tester) async {
    final reopened = <String>[];
    await tester.pumpWidget(reconcile(
      history: (_) async => [(id: 'p1', periodEnd: '2026-10-31', statement: 10, sarvixNow: 12, needsReview: true)],
      reopen: (id) async => reopened.add(id),
    ));
    await tester.pumpAndSettle();
    expect(find.textContaining('Needs review'), findsOneWidget);
    await tester.ensureVisible(find.text('Reopen'));
    await tester.tap(find.text('Reopen'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keep it'));
    await tester.pumpAndSettle();
    expect(reopened, isEmpty);
    await tester.tap(find.text('Reopen'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Reopen'));
    await tester.pumpAndSettle();
    expect(reopened, ['p1']);
  });

  testWidgets('a slow answer from before a saved plan is dropped', (tester) async {
    final slow = Completer<SafeUntilPayday>();
    Widget at(int version) => app(Scaffold(body: SingleChildScrollView(child: SafeUntilPaydayCard(version: version, currencies: const ['USD'], load: (_) => version == 1 ? slow.future : Future.value(SafeUntilPayday.fromJson(answer(safe: 2)))))));
    await tester.pumpWidget(at(1));
    await tester.pumpWidget(at(2));
    await tester.pumpAndSettle();
    slow.complete(SafeUntilPayday.fromJson(answer(safe: 999)));
    await tester.pumpAndSettle();
    expect(find.text(r'$2.00'), findsOneWidget);
    expect(find.textContaining('999'), findsNothing);
  });

  testWidgets('a confirm whose answer was lost reads the list again', (tester) async {
    var loads = 0;
    await tester.pumpWidget(reconcile(
      history: (_) async {
        loads++;
        return [if (loads > 1) (id: 'p1', periodEnd: '2026-12-01', statement: 10.0, sarvixNow: 10.0, needsReview: false)];
      },
      check: (a, d, b, {confirm = false}) async => confirm ? throw const FormatException('lost') : StatementCheck(statement: b, sarvix: b, difference: 0),
    ));
    await tester.enterText(find.byType(TextField), '10');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Confirm reconciled'));
    await tester.pumpAndSettle();
    expect(find.textContaining('may have been recorded'), findsOneWidget);
    await tester.scrollUntilVisible(find.textContaining('2026-12-01 · '), 120, scrollable: find.byType(Scrollable).first);
    expect(find.textContaining('2026-12-01 · '), findsOneWidget);
  });

  testWidgets('nothing can be changed or sent while an answer is on its way', (tester) async {
    final slow = Completer<StatementCheck>();
    var sent = 0;
    await tester.pumpWidget(reconcile(
      history: (_) async => [(id: 'p1', periodEnd: '2026-10-31', statement: 1.0, sarvixNow: 1.0, needsReview: false)],
      check: (a, d, b, {confirm = false}) {
        sent++;
        return slow.future;
      },
    ));
    await tester.enterText(find.byType(TextField), '10');
    await tester.tap(find.text('Check'));
    await tester.pump();
    expect(tester.widget<TextField>(find.byType(TextField)).enabled, isFalse);
    expect(tester.widget<DropdownButton<String>>(find.byType(DropdownButton<String>)).onChanged, isNull);
    for (final button in tester.widgetList<ButtonStyleButton>(find.byWidgetPredicate((w) => w is ButtonStyleButton))) {
      expect(button.onPressed, isNull);
    }
    slow.complete(const StatementCheck(statement: 10, sarvix: 10, difference: 0));
    await tester.pumpAndSettle();
    expect(sent, 1);
    expect(find.text('Confirm reconciled'), findsOneWidget);
  });

  testWidgets('offline, the lost confirm stays on screen beside the list that didn\'t load', (tester) async {
    await tester.pumpWidget(reconcile(
      history: (_) async => throw const FormatException('offline'),
      check: (a, d, b, {confirm = false}) async => confirm ? throw const FormatException('lost') : StatementCheck(statement: b, sarvix: b, difference: 0),
    ));
    await tester.enterText(find.byType(TextField), '10');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Confirm reconciled'));
    await tester.pumpAndSettle();
    expect(find.textContaining('may have been recorded'), findsOneWidget);
    expect(find.textContaining('didn\'t load'), findsOneWidget);
  });

  testWidgets('a slow first list never replaces a newer one, or another account\'s', (tester) async {
    final slow = Completer<List<ReconciledPeriod>>();
    await tester.pumpWidget(reconcile(history: (id) => id == 'a' ? slow.future : Future.value([(id: 'v', periodEnd: '2026-09-30', statement: 2.0, sarvixNow: 2.0, needsReview: false)])));
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Visa · USD').last);
    await tester.pumpAndSettle();
    slow.complete([(id: 'p', periodEnd: '2026-08-31', statement: 1.0, sarvixNow: 1.0, needsReview: false)]);
    await tester.pumpAndSettle();
    expect(find.textContaining('2026-09-30'), findsOneWidget);
    expect(find.textContaining('2026-08-31'), findsNothing);
  });

  testWidgets('reopening takes the Reconciled message away', (tester) async {
    await tester.pumpWidget(reconcile(history: (_) async => [(id: 'p1', periodEnd: '2026-12-01', statement: 10, sarvixNow: 10, needsReview: false)], check: (a, d, b, {confirm = false}) async => StatementCheck(statement: b, sarvix: b, difference: 0, confirmed: true)));
    await tester.enterText(find.byType(TextField), '10');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    expect(find.text('Reconciled.'), findsOneWidget);
    await tester.ensureVisible(find.text('Reopen'));
    await tester.tap(find.text('Reopen'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Reopen'));
    await tester.pumpAndSettle();
    expect(find.text('Reconciled.'), findsNothing);
  });

  testWidgets('a refresh keeps the currency that was chosen', (tester) async {
    Widget at(int version) => app(Scaffold(body: SingleChildScrollView(child: SafeUntilPaydayCard(version: version, currencies: const ['USD', 'INR'], load: (code) async => SafeUntilPayday.fromJson({...answer(safe: version.toDouble()), 'currency': code})))));
    await tester.pumpWidget(at(1));
    await tester.tap(find.text('INR'));
    await tester.pumpAndSettle();
    await tester.pumpWidget(at(2));
    await tester.pumpAndSettle();
    expect(find.text('₹2.00'), findsOneWidget);
  });

  testWidgets('a card asks for the amount owed', (tester) async {
    await tester.pumpWidget(reconcile());
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Visa · USD').last);
    await tester.pumpAndSettle();
    expect(find.text('Amount owed (USD)'), findsOneWidget);
  });
}
