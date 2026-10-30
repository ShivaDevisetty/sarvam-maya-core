import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/screens/home_screen.dart';
import 'package:sarvam_maya_core/screens/net_worth_screen.dart';
import 'package:sarvam_maya_core/screens/spending_screen.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/common.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    amountsHidden.value = false;
  });
  tearDown(() => amountsHidden.value = false);

  bool shownMoney(WidgetTester tester) => tester
      .widgetList<Text>(find.byType(Text))
      .any((t) => RegExp(r'[$₹]\d').hasMatch(t.data ?? ''));

  Widget app(Widget screen) => MaterialApp(
    theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
    home: Scaffold(body: screen),
  );

  test('money shows dots while hidden, and the amount again after', () {
    expect(money(1234.5), r'$1,234.50');
    amountsHidden.value = true;
    expect(money(1234.5), hiddenAmount);
    expect(money(-9, symbol: '₹'), hiddenAmount);
    amountsHidden.value = false;
    expect(money(-9, symbol: '₹'), '-₹9.00');
  });

  test('the choice is saved and read back', () async {
    await amountsHidden.toggle();
    expect(amountsHidden.value, isTrue);
    amountsHidden.value = false;
    await amountsHidden.load();
    expect(amountsHidden.value, isTrue);
    await amountsHidden.toggle();
    await amountsHidden.load();
    expect(amountsHidden.value, isFalse);
  });

  for (final (name, screen) in [
    ('Home', const HomeScreen()),
    ('Spending', const SpendingScreen()),
    ('Net Worth', const NetWorthScreen()),
  ]) {
    testWidgets('$name hides and shows every amount from its eye button', (tester) async {
      tester.view.physicalSize = const Size(1440, 2400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(app(screen));
      await tester.pump(const Duration(seconds: 3));
      expect(shownMoney(tester), isTrue, reason: 'amounts show to start with');

      await tester.tap(find.byType(HideAmountsButton));
      await tester.pump(const Duration(seconds: 3));
      expect(shownMoney(tester), isFalse, reason: 'no amount shows while hidden');
      expect(find.text(hiddenAmount), findsWidgets);

      await tester.tap(find.byType(HideAmountsButton));
      await tester.pump(const Duration(seconds: 3));
      expect(shownMoney(tester), isTrue, reason: 'amounts come back');
    });
  }
}
