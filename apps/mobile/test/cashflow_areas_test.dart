import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/screens/spending_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// Cashflow's five areas on the phone (ADR 0029): the same names as the web; they filter the cards and remove nothing.
void main() {
  testWidgets('the area chips filter Cashflow, and Debt points to the web', (tester) async {
    tester.view.physicalSize = const Size(390, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    ApiClient.instance = ApiClient(signedInForTest: false); // sample figures
    await tester.pumpWidget(MaterialApp(theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light), home: const Scaffold(body: SpendingScreen())));
    await tester.pump(const Duration(seconds: 2));
    for (final label in ['All', 'Money & Currencies', 'Planning & Forecasts', 'Bills & Subscriptions', 'Debt & Shared Money', 'Insights']) {
      expect(find.widgetWithText(ChoiceChip, label), findsOneWidget, reason: label);
    }
    expect(find.text('Budgets'), findsWidgets);

    await tester.ensureVisible(find.widgetWithText(ChoiceChip, 'Debt & Shared Money'));
    await tester.tap(find.widgetWithText(ChoiceChip, 'Debt & Shared Money'));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Loans and shared money'), findsOneWidget);
    expect(find.text('Open Loans on the web'), findsOneWidget);

    await tester.ensureVisible(find.widgetWithText(ChoiceChip, 'Insights'));
    await tester.tap(find.widgetWithText(ChoiceChip, 'Insights'));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Loans and shared money'), findsNothing);
    expect(find.text('Budgets'), findsWidgets);
    expect(find.text('Planning & Forecasts', skipOffstage: false).evaluate().where((e) => e.widget is! Text || e.findAncestorWidgetOfExactType<ChoiceChip>() == null), isEmpty,
        reason: 'the planning card is hidden under Insights');
    await tester.pump(const Duration(seconds: 2));
  });

  testWidgets('every area fits a 320 px phone at 200% text', (tester) async {
    tester.view.physicalSize = const Size(320, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    ApiClient.instance = ApiClient(signedInForTest: false);
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.dark),
      builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(2)), child: child!),
      home: const Scaffold(body: SpendingScreen()),
    ));
    await tester.pump(const Duration(seconds: 2));
    for (final label in ['Money & Currencies', 'Planning & Forecasts', 'Bills & Subscriptions', 'Debt & Shared Money', 'Insights', 'All']) {
      await tester.ensureVisible(find.widgetWithText(ChoiceChip, label));
      await tester.tap(find.widgetWithText(ChoiceChip, label));
      await tester.pump(const Duration(seconds: 1));
      expect(tester.takeException(), isNull, reason: label);
    }
    await tester.pump(const Duration(seconds: 2));
  });
}
