import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/merchant_avatar.dart';

// MerchantAvatar (ADR 0016): the letter while a logo loads and when there's none; the logo once it arrives.
void main() {
  Widget host(Widget child) => MaterialApp(
        theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light),
        home: Scaffold(body: Center(child: child)),
      );
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';

  testWidgets('no logo: the first letter, upper case', (tester) async {
    await tester.pumpWidget(host(MerchantAvatar(name: 'ramesh tailors', fetch: (_) async => null)));
    await tester.pump();
    expect(find.text('R'), findsOneWidget);
  });

  testWidgets('a name too short to look up shows its letter without asking', (tester) async {
    var asked = 0;
    await tester.pumpWidget(host(MerchantAvatar(name: 'x', fetch: (_) async { asked++; return null; })));
    await tester.pump();
    expect(find.text('X'), findsOneWidget);
    expect(asked, 0);
  });

  testWidgets('an SVG logo replaces the letter once it arrives', (tester) async {
    await tester.pumpWidget(host(MerchantAvatar(
      name: 'Netflix',
      fetch: (_) async => (bytes: Uint8List.fromList(svg.codeUnits), svg: true),
    )));
    expect(find.text('N'), findsOneWidget); // while loading
    await tester.pump();
    await tester.pump();
    expect(find.byType(SvgPicture), findsOneWidget);
    expect(find.text('N'), findsNothing);
  });

  test('initialOf skips symbols, reads any script and copes with nothing', () {
    expect(MerchantAvatar.initialOf('#7-Eleven'), '7');
    expect(MerchantAvatar.initialOf('🍕 pizza'), 'P');
    expect(MerchantAvatar.initialOf('स्विगी'), 'स');
    expect(MerchantAvatar.initialOf('متجر'), 'م');
    expect(MerchantAvatar.initialOf('—'), '');
    expect(MerchantAvatar.initialOf(''), '');
  });
}
