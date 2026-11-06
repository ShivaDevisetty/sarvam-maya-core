import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/models/life_milestone.dart';
import 'package:sarvam_maya_core/screens/journey/realm_map.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

final _sample = [
  {'id': '1', 'title': 'Village school', 'category': 'EDUCATION', 'subCategory': 'SCHOOL', 'year': '2004'},
  {'id': '2', 'title': 'Engineer', 'category': 'CAREER', 'subCategory': 'JOB', 'year': '2020'},
  {'id': '3', 'title': 'Gold', 'category': 'ASSET_GOAL', 'subCategory': 'GOLD', 'year': '2024-2030', 'status': 'IN_PROGRESS', 'metrics': {'currentGrams': 140, 'targetGrams': 250}},
  {'id': '4', 'title': 'Observatory', 'category': 'FUTURE_HORIZON', 'year': '2035+', 'status': 'HORIZON'},
].map(LifeMilestone.fromJson).toList();

Widget _app(Atmosphere a, Brightness b) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, b),
      home: Scaffold(body: SizedBox(width: 400, child: RealmMap(milestones: _sample, atmosphere: a, onChanged: () {}))),
    );

void main() {
  testWidgets('the realm draws every area in every atmosphere, light and dark', (tester) async {
    for (final b in Brightness.values) {
      for (final a in Atmosphere.values) {
        await tester.pumpWidget(_app(a, b));
        expect(tester.takeException(), isNull, reason: '$a $b');
        for (final biome in realmBiomes) {
          expect(find.text(biome.name), findsOneWidget);
        }
      }
    }
  });

  testWidgets('tapping a goal opens its landmark with a progress slider', (tester) async {
    await tester.pumpWidget(_app(Atmosphere.dawn, Brightness.light));
    await tester.tap(find.bySemanticsLabel('Gold, 2024-2030'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(find.text('Save progress'), findsOneWidget);
    expect(find.byType(Slider), findsOneWidget);
    expect(find.text('140 g of 250 g'), findsOneWidget);
  });

  testWidgets('tapping an area lists what it holds', (tester) async {
    await tester.pumpWidget(_app(Atmosphere.day, Brightness.light));
    await tester.tap(find.text('The Estate'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(find.text('Dream home, cars, gold and savings'), findsOneWidget);
    expect(find.widgetWithText(ListTile, 'Gold'), findsOneWidget);
  });
}
