import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/theme/duo_icons.dart';
import 'package:sarvam_maya_core/widgets/duo_icon.dart';

// The navigation's Two-colour icons: every destination has art, an icon with details draws two layers (outline and
// accent), and turning it on sweeps the details in without errors.
void main() {
  test('every navigation icon has art', () {
    for (final name in ['home', 'todo', 'journey', 'cashflow', 'wealth', 'appearance', 'signout']) {
      expect(duoIcons[name], isNotNull, reason: name);
      expect(duoIcons[name]!.$1, isNotEmpty, reason: '$name has an outline');
    }
  });

  testWidgets('an icon with details draws an outline and an accent layer', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Center(child: DuoIcon('home', color: Colors.black, accent: Colors.teal))));
    expect(find.byType(SvgPicture), findsNWidgets(2));
  });

  testWidgets('selecting it sweeps the details in', (tester) async {
    Widget icon(bool on) => MaterialApp(home: Center(child: DuoIcon('wealth', color: Colors.black, accent: Colors.teal, selected: on)));
    await tester.pumpWidget(icon(false));
    await tester.pumpWidget(icon(true));
    await tester.pump(const Duration(milliseconds: 100));
    expect(tester.takeException(), isNull);
    await tester.pumpAndSettle();
    expect(find.byType(SvgPicture), findsNWidgets(2));
  });
}
