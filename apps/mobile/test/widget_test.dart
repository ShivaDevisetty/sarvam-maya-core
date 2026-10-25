import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/main.dart';

// Smoke test: sign in, then open every screen in the shell without errors.
void main() {
  testWidgets('sign in and visit every screen', (tester) async {
    tester.view.physicalSize = const Size(1440, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    expect(find.text('Sign in'), findsWidgets);

    await tester.tap(find.byType(GestureDetector).last);
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    // Signed in: the sidebar shows Cashew's clock (today's weekday).
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    expect(find.text(days[DateTime.now().weekday - 1]), findsWidgets);

    for (final label in [
      'To-Do',
      'Spending',
      'Net Worth',
      'Appearance',
      'Home',
    ]) {
      await tester.tap(find.text(label).first);
      await tester.pump(const Duration(seconds: 2));
      expect(tester.takeException(), isNull, reason: 'opening $label');
    }
    // Let the last screen's entrance animations start before the test tears down.
    await tester.pump(const Duration(seconds: 1));
  });

  testWidgets('reduced motion shows final values without animating', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1440, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);

    await tester.pumpWidget(const SarvamApp());
    await tester.tap(find.byType(GestureDetector).last);
    await tester.pump(
      const Duration(seconds: 1),
    ); // the prototype's fake sign-in wait
    await tester.pump();
    await tester.pump();
    // With motion, the net worth would still be counting up from $0 here.
    expect(find.text(r'$65,700.23'), findsOneWidget);
    await tester.pump(const Duration(seconds: 1));
  });

  testWidgets('a touch tap opens and closes a wallet', (tester) async {
    tester.view.physicalSize = const Size(1440, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    await tester.tap(find.byType(GestureDetector).last);
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.text('Net Worth').first);
    await tester.pump(const Duration(seconds: 2));

    final wallet = find.text('Total bank balance');
    await tester.tap(wallet);
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(
      const Duration(seconds: 1),
    ); // the count-up starts on the first frame
    expect(find.text(r'$14,500.55'), findsOneWidget);

    await tester.tap(wallet);
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text(r'$14,500.55'), findsNothing);
  });
}
