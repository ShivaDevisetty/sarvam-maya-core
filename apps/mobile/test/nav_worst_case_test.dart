import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/services/session.dart';
import 'package:sarvam_maya_core/models/shortcuts.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/shell/phone_navigation.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// The phone's Menu grid and shortcuts drawer under the worst realistic data (break-ui, ADR 0029): a 320 px phone,
// text at 200%, a long name and email, twelve favorites with 60-character names and eight recents. Nothing may overflow.
const _long = 'Cashflow › Planning & Forecasts › Bills & Subscriptions plan';

Widget _phone(Widget child) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: MediaQuery(
        data: const MediaQueryData(size: Size(320, 640), textScaler: TextScaler.linear(2)),
        child: Scaffold(body: child),
      ),
    );

void main() {
  testWidgets('the Menu grid holds eight modules at 320 px and 200% text', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final items = [for (final label in kModules) (label: label, icon: 'todo')];
    await tester.pumpWidget(_phone(MenuGrid(items: items, onSelect: (_) {}, onClose: () {})));
    await tester.pump(const Duration(seconds: 1));
    expect(tester.takeException(), isNull);
    expect(find.text('To-Do'), findsOneWidget);
  });

  testWidgets('the drawer holds a long name, twelve long favorites and eight recents', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final api = ApiClient(signedInForTest: true);
    api.account.value = const Account(role: 'ADMIN', email: 'aleksandra.wisniewska-kowalczyk@northwind-industries.example');
    api.shortcuts.value = ShortcutLists(
      favorites: [for (var i = 0; i < 12; i++) PageShortcut('/budget?tab=goals$i', '$_long $i')],
      recents: [for (var i = 0; i < 8; i++) PageShortcut('/notes$i', '$_long $i')],
    );
    ApiClient.instance = api;
    final key = GlobalKey<ScaffoldState>();
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: MediaQuery(
        data: const MediaQueryData(size: Size(320, 640), textScaler: TextScaler.linear(2)),
        child: Scaffold(key: key, drawer: ShortcutsDrawer(places: const [], onSelect: (_) {}, onAccount: () {}, onSignOut: () {}), body: const SizedBox()),
      ),
    ));
    key.currentState!.openDrawer();
    await tester.pump(const Duration(seconds: 1));
    expect(tester.takeException(), isNull);
    expect(find.textContaining('aleksandra'), findsOneWidget);
  });
}
