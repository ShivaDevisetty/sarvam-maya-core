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
    // A deep blue (#1B447A, the default before Sarvix's accents) through ADR 0008's tonal scheme gives these.
    const blue = Color(0xFF1B447A);
    final light = AppColors.from(blue, ColourStyle.standard, Brightness.light);
    expect(light.accent, const Color(0xFF3F5F90));
    expect(light.container, const Color(0xFFD9E3F9));
    expect(light.onContainer, const Color(0xFF3E4758));
    expect(light.bg, const Color(0xFFF9F9F9));
    expect(light.surface, Colors.white);
    final dark = AppColors.from(blue, ColourStyle.standard, Brightness.dark);
    expect(dark.accent, const Color(0xFFA9C8FF));
    expect(dark.bg, const Color(0xFF131313));
    // The colourful style tints the background; full black makes it black in dark mode.
    expect(AppColors.from(blue, ColourStyle.materialYou, Brightness.light).bg, const Color(0xFFF9F9FF));
    expect(AppColors.from(blue, ColourStyle.materialYouBlack, Brightness.dark).bg, Colors.black);
    // A grey accent goes through the same scheme as any other.
    expect(AppColors.from(const Color(0xFF808080), ColourStyle.standard, Brightness.light).accent, const Color(0xFF006874));
    // The sidebar is the page colour; an old palette paints it in that palette's sidebar colours.
    expect(light.sbBg, light.bg);
    final tiffany = AppColors.from(const Color(0xFF21F1A8), ColourStyle.standard, Brightness.light);
    expect(tiffany.sbBg, const Color(0xFF171717));
    expect(tiffany.sbActiveBg, const Color(0xFF21F1A8));
    expect(AppColors.from(const Color(0xFF21F1A8), ColourStyle.standard, Brightness.dark).sbBg, const Color(0xFF21F1A8));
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
