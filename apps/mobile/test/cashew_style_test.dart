import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/main.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';

// Cashew's style (ADR 0008): the colours match the web app's, and categories can be edited.
void main() {
  test('Cashew colours match the web app for the default accent', () {
    // The web app's schemeVars("#1B447A", "standard", ...) gives these (apps/web/src/theme/palettes.ts).
    final light = AppColors.from(defaultAccent, ColourStyle.standard, Brightness.light);
    expect(light.accent, const Color(0xFF275EA7));
    expect(light.container, const Color(0xFFD9E3F9));
    expect(light.onContainer, const Color(0xFF121C2B));
    expect(light.bg, Colors.white);
    final dark = AppColors.from(defaultAccent, ColourStyle.standard, Brightness.dark);
    expect(dark.accent, const Color(0xFFA9C8FF));
    expect(dark.bg, Colors.black);
    // Material You tints the background; full black keeps it black in dark mode.
    expect(AppColors.from(defaultAccent, ColourStyle.materialYou, Brightness.light).bg, isNot(Colors.white));
    expect(AppColors.from(defaultAccent, ColourStyle.materialYouBlack, Brightness.dark).bg, Colors.black);
    // A grey accent uses Cashew's fixed blue-grey scheme.
    expect(AppColors.from(const Color(0xFF808080), ColourStyle.standard, Brightness.light).accent, const Color(0xFF455A64));
    // Cashew's sidebar is the page colour; an old palette paints it in that palette's sidebar colours.
    expect(light.sbBg, light.bg);
    final tiffany = AppColors.from(const Color(0xFF21F1A8), ColourStyle.standard, Brightness.light);
    expect(tiffany.sbBg, const Color(0xFF171717));
    expect(tiffany.sbActiveBg, const Color(0xFF21F1A8));
    expect(AppColors.from(const Color(0xFF21F1A8), ColourStyle.standard, Brightness.dark).sbBg, const Color(0xFF21F1A8));
  });

  testWidgets('a category can be renamed in its editor', (tester) async {
    tester.view.physicalSize = const Size(1440, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SarvamApp());
    await tester.pumpAndSettle();
    await tester.tap(find.byType(GestureDetector).last);
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.text('Spending').first);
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
