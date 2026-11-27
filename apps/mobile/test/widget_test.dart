import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/main.dart';
import 'package:sarvam_maya_core/shell/phone_navigation.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/services/api_client.dart';

// Smoke test: sign in, then open every screen in the shell without errors.
void main() {
  // No phone unlock in tests unless a test brings its own (lock_test.dart).
  setUp(() => LocalUnlock.instance = const NoUnlock());
  // No secure store in tests: the app's own client would wait on a platform channel that isn't there.
  setUp(() => ApiClient.instance = ApiClient());

  testWidgets('sign in and visit every screen', (tester) async {
    tester.view.physicalSize = const Size(1440, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    expect(find.text('Sign in'), findsWidgets);

    await tester.tap(find.text('Look around with sample data'));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    // Signed in: the sidebar shows Sarvix's clock (today's weekday).
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    expect(find.text(days[DateTime.now().weekday - 1]), findsWidgets);

    for (final label in [
      'To-Do',
      'Cashflow',
      'Wealth',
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

  testWidgets('signing in with empty fields says what is missing and stays', (tester) async {
    tester.view.physicalSize = const Size(400, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign in'));
    await tester.pump();
    expect(find.text('Enter your email and password.'), findsOneWidget);
    expect(find.text('Look around with sample data'), findsOneWidget);
  });

  testWidgets("Android's back goes to Home before it leaves the app", (tester) async {
    // A phone layout wide enough for the test font (Ahem, every letter a square): at 400 px its Home headings can't
    // fit once the sample data has loaded, which real fonts do.
    tester.view.physicalSize = const Size(600, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Look around with sample data'));
    await tester.pump(const Duration(seconds: 2));
    // Menu, then To-Do: the module opens full screen, without the capsule.
    await tester.tap(find.descendant(of: find.byType(PhoneCapsule), matching: find.text('Menu')));
    for (var i = 0; i < 12; i++) { await tester.pump(const Duration(milliseconds: 100)); }
    await tester.tap(find.descendant(of: find.byType(ModuleDrawer), matching: find.text('To-Do')));
    for (var i = 0; i < 12; i++) { await tester.pump(const Duration(milliseconds: 100)); }
    expect(find.byType(PhoneCapsule), findsNothing);

    // Back returns to the capsule page it came from (Home), and the capsule is back.
    await tester.binding.handlePopRoute();
    for (var i = 0; i < 12; i++) { await tester.pump(const Duration(milliseconds: 100)); }
    expect(find.byType(PhoneCapsule), findsOneWidget);
    expect(find.byTooltip('Back to Home'), findsNothing);
    for (var i = 0; i < 12; i++) { await tester.pump(const Duration(milliseconds: 100)); }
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
    await tester.pump(); // the launch check of a kept session (none here) finishes
    await tester.tap(find.text('Look around with sample data'));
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
    await tester.tap(find.text('Look around with sample data'));
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.text('Wealth').first);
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

  testWidgets('sign-in offers Forgot password and the invite link', (tester) async {
    tester.view.physicalSize = const Size(400, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    expect(find.text('Create your account'), findsOneWidget);
    await tester.tap(find.text('Forgot password?'));
    await tester.pumpAndSettle();
    expect(find.text('Forgot your password?'), findsOneWidget);
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
    expect(find.text('Forgot your password?'), findsNothing);
  });
}
