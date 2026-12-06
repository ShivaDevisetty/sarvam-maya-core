import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/main.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';
import 'package:sarvam_maya_core/widgets/category.dart';

// The app's style (ADR 0008): the colours match the web app's, and categories can be edited.
void main() {
  // No phone unlock in tests unless a test brings its own (lock_test.dart).
  setUp(() => LocalUnlock.instance = const NoUnlock());
  test('scheme colours worked out from one accent', () {
    double ratio(Color a, Color b) {
      final x = a.computeLuminance() + .05, y = b.computeLuminance() + .05;
      return x > y ? x / y : y / x;
    }

    // Standard is Pearl Aurora (ADR 0029): the web app's NEUTRALS and the accent itself, teal by default.
    final light = AppColors.from(defaultAccent, ColourStyle.standard, Brightness.light);
    expect(light.bg, const Color(0xFFF7FAFC));
    expect(light.surface, Colors.white);
    expect(light.text, const Color(0xFF172530));
    expect(light.accent, const Color(0xFF067F7B)); // already AA on pearl, so unchanged
    expect(light.btnBg, const Color(0xFF067F7B));
    expect(light.btnFg, Colors.white);
    expect(light.accent2, const Color(0xFF69D8C8)); // mint, a fill
    expect(light.container, Color.lerp(Colors.white, const Color(0xFF067F7B), .12));
    final dark = AppColors.from(defaultAccent, ColourStyle.standard, Brightness.dark);
    expect(dark.bg, const Color(0xFF0E161B));
    expect(dark.surface, const Color(0xFF152129));
    // Aurora Night lifts the accent until it reads on the dark page, and its buttons take near-black text.
    expect(ratio(dark.accent, dark.bg), greaterThanOrEqualTo(4.5));
    expect(dark.btnFg, const Color(0xFF141414));
    for (final c in [light, dark]) {
      expect(ratio(c.btnFg, c.btnBg), greaterThanOrEqualTo(4.5), reason: 'button');
      expect(ratio(c.onContainer, c.container), greaterThanOrEqualTo(4.5), reason: 'selected chip');
      expect(ratio(c.sbActiveText, c.sbActiveBg), greaterThanOrEqualTo(4.5), reason: 'open page');
      expect(ratio(c.muted, c.bg), greaterThanOrEqualTo(4.5), reason: 'muted text');
    }
    // Any accent works the same way; an old two-tone palette no longer repaints the sidebar (the web dropped them too).
    final blue = AppColors.from(const Color(0xFF1B447A), ColourStyle.standard, Brightness.light);
    expect(blue.btnBg, const Color(0xFF1B447A));
    final tiffany = AppColors.from(const Color(0xFF21F1A8), ColourStyle.standard, Brightness.light);
    expect(tiffany.sbBg, tiffany.surface);
    // The colourful styles keep Material's tonal scheme (ADR 0008): it tints the background; full black is black.
    expect(AppColors.from(const Color(0xFF1B447A), ColourStyle.materialYou, Brightness.light).bg, const Color(0xFFF9F9FF));
    expect(AppColors.from(const Color(0xFF1B447A), ColourStyle.materialYouBlack, Brightness.dark).bg, Colors.black);
    // A grey accent goes through the same scheme as any other.
    expect(AppColors.from(const Color(0xFF808080), ColourStyle.materialYou, Brightness.light).accent, isNot(const Color(0xFF808080)));
    // Amounts use the web app's --income / --expense.
    expect(light.income, const Color(0xFF296B2A));
    expect(dark.expense, const Color(0xFFFF9286));
  });

  test('a list gets a category picture that fits its name, and the same look every time', () {
    expect(listLook('Groceries').icon, 'groceries');
    expect(listLook('Zzqx').icon, 'clipboard');
    expect(identical(listLook('Home'), listLook('Home')), isTrue);
  });

  testWidgets('the add button adds a task', (tester) async {
    tester.view.physicalSize = const Size(1440, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    // The launch hold (_Checking) is still for its first 800 ms; let the session check finish behind it.
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(GestureDetector).last);
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.text('To-Do').first);
    await tester.pump(const Duration(seconds: 2));

    await tester.tap(find.byTooltip('New task'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await tester.enterText(find.byType(TextField).last, 'Water the plants');
    await tester.tap(find.text('Add task'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));
    expect(find.text('Water the plants'), findsOneWidget);
  });

  testWidgets('a category can be renamed in its editor', (tester) async {
    tester.view.physicalSize = const Size(1440, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    // The launch hold (_Checking) is still for its first 800 ms; let the session check finish behind it.
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(GestureDetector).last);
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.text('Cashflow').first);
    await tester.pump(const Duration(seconds: 2));

    final row = find.widgetWithText(ListTile, 'Groceries');
    await tester.scrollUntilVisible(row, 300, scrollable: find.byType(Scrollable).last);
    await tester.tap(row);
    await tester.pump(); // the sheet's open animation starts on this frame
    await tester.pump(const Duration(seconds: 1));
    await tester.enterText(find.widgetWithText(TextField, 'Groceries'), 'Food shop');
    await tester.tap(find.text('Save changes'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.widgetWithText(ListTile, 'Food shop'), findsOneWidget);
    await tester.pump(const Duration(seconds: 1));
  });
}
