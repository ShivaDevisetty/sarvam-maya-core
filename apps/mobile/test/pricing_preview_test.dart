import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/screens/settings/info_pages.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// Pricing and the paywall are a prototype (ADR 0029, P03, P04): example prices, no card field, and the last step says
// nothing was charged.
void main() {
  testWidgets('the upgrade walks Plan, Review, Done without a payment', (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: const Scaffold(body: SingleChildScrollView(child: PricingPreview())),
    ));
    expect(find.text('₹199 / month'), findsOneWidget);
    await tester.tap(find.text('Yearly'));
    await tester.pumpAndSettle();
    expect(find.text('₹1,999 / year'), findsOneWidget);
    expect(find.text('Example price, not a real offer'), findsOneWidget);

    await tester.tap(find.text('See the upgrade (simulated)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue (simulated)'));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsNothing, reason: 'no card or payment field anywhere');
    await tester.tap(find.text('Confirm (simulated)'));
    await tester.pumpAndSettle();
    expect(find.text('Nothing was charged'), findsOneWidget);
    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();
    expect(find.text('Nothing was charged'), findsNothing);
  });

  testWidgets('every step fits a 320 x 568 phone at 200% text', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.dark),
      builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(2)), child: child!),
      home: const Scaffold(body: SingleChildScrollView(child: PricingPreview())),
    ));
    await tester.tap(find.text('See the upgrade (simulated)'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.ensureVisible(find.text('Continue (simulated)'));
    await tester.tap(find.text('Continue (simulated)'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.ensureVisible(find.text('Confirm (simulated)'));
    await tester.tap(find.text('Confirm (simulated)'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Nothing was charged'), findsOneWidget);
  });
}
