import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lottie/lottie.dart';
import 'package:sarvam_maya_core/theme/solar_icons.dart';
import 'package:sarvam_maya_core/widgets/sarvix_icon.dart';
import 'package:sarvam_maya_core/shell/phone_navigation.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/motion_state.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/celebration.dart';

// The motion details of ADR 0029 on the phone: overlay states (O05), the slow-device verdict (O38), goal celebrations
// (M19), list moves (O27), hold to peek (P06, I11, O25), cards that open (O16) and the original Lottie (O19).
Widget app(Widget child, {bool reduce = false}) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: MediaQuery(
        data: MediaQueryData(size: const Size(390, 844), disableAnimations: reduce),
        child: Scaffold(body: child),
      ),
    );

void main() {
  test('an overlay moves through explicit states and an exit never runs twice', () {
    var s = OverlayPhase.idle;
    for (final (event, want) in [
      (OverlayEvent.open, OverlayPhase.opening),
      (OverlayEvent.opened, OverlayPhase.open),
      (OverlayEvent.close, OverlayPhase.closing),
      (OverlayEvent.close, OverlayPhase.closing),
      (OverlayEvent.closed, OverlayPhase.idle),
    ]) {
      s = overlayStep(s, event);
      expect(s, want);
    }
    expect(overlayStep(OverlayPhase.closing, OverlayEvent.open), OverlayPhase.opening);
    expect(overlayStep(OverlayPhase.open, OverlayEvent.closed), OverlayPhase.open);
  });

  test('the slow-device verdict needs enough frames and real slowness', () {
    expect(perfVerdict(List.filled(29, 50)), isNull);
    expect(perfVerdict(List.filled(60, 16.7)), 'full');
    expect(perfVerdict(List.filled(60, 8.3)), 'full');
    expect(perfVerdict(List.filled(60, 40)), 'lite');
    expect(perfVerdict([...List.filled(40, 16.7), ...List.filled(20, 50.0)]), 'lite');
    expect(perfVerdict([...List.filled(40, 16.7), 5000, 5000]), 'full');
  });

  test('a goal is celebrated once, only after being seen short of its target', () {
    expect(newlyReached({}, [(id: 'a', reached: true)]).celebrate, isEmpty);
    expect(newlyReached({'a': false}, [(id: 'a', reached: true)]).celebrate, ['a']);
    expect(newlyReached({'a': true}, [(id: 'a', reached: true)]).celebrate, isEmpty);
    final two = newlyReached({'a': false, 'b': false}, [(id: 'a', reached: true), (id: 'b', reached: true)]);
    expect(two.celebrate, ['a']);
    expect(two.next, {'a': true, 'b': false});
    expect(newlyReached({'a': false, 'gone': false}, [(id: 'a', reached: false)]).next, {'a': false});
  });

  test('moving a list item stays inside the list', () {
    expect(moveBy([1, 2, 3], 0, 1), [2, 1, 3]);
    expect(moveBy([1, 2, 3], 2, -1), [1, 3, 2]);
    final same = [1, 2, 3];
    expect(identical(moveBy(same, 0, -1), same), isTrue);
  });

  test('the goal-reached Lottie is a valid, original 1.2 s animation with the named layers', () async {
    final composition = await LottieComposition.fromBytes(File('assets/lottie/goal-reached.json').readAsBytesSync());
    expect(composition.duration, const Duration(milliseconds: 1200));
    expect(composition.layers.map((l) => l.name), containsAll(['check', 'ring', 'disc', 'dot0', 'dot7']));
  });

  testWidgets('with reduced motion the celebration is a still card with a check', (tester) async {
    await tester.pumpWidget(app(const CelebrationCard(title: 'Goal reached', line: 'New laptop'), reduce: true));
    expect(find.text('Goal reached'), findsOneWidget);
    expect(find.text('New laptop'), findsOneWidget);
    expect(find.byWidgetPredicate((w) => w is SarvixIcon && w.icon == SIcon.check), findsOneWidget);
    expect(find.byType(LottieBuilder), findsNothing);
  });

  testWidgets('otherwise it plays the Lottie and the words follow', (tester) async {
    await tester.pumpWidget(app(const CelebrationCard(title: 'Goal reached', line: 'New laptop')));
    expect(find.byType(LottieBuilder), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.text('Goal reached'), findsOneWidget);
  });

  testWidgets('holding a Menu tile peeks at it; a tap still opens it', (tester) async {
    final opened = <String>[];
    await tester.pumpWidget(app(MenuGrid(
      items: const [(label: 'Calendar', icon: 'calendar'), (label: 'Travel', icon: 'trips')],
      onSelect: opened.add,
      onClose: () {},
    )));
    await tester.longPress(find.text('Calendar'));
    await tester.pumpAndSettle();
    expect(find.text('Open'), findsOneWidget);
    expect(find.text('Add to favorites'), findsOneWidget);
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(opened, ['Calendar']);

    await tester.tap(find.text('Travel'));
    await tester.pumpAndSettle();
    expect(opened, ['Calendar', 'Travel']);
  });

  testWidgets('a tile reports where it sits so its module can grow out of it', (tester) async {
    Rect? from;
    await tester.pumpWidget(app(MenuGrid(
      items: const [(label: 'Calendar', icon: 'calendar')],
      onSelect: (_) {},
      onClose: () {},
      onOpenFrom: (_, tile) => from = tile,
    )));
    await tester.tap(find.text('Calendar'));
    expect(from, isNotNull);
    expect(from!.width, greaterThan(100));
  });

  testWidgets('a module grows from the tile and ends full size', (tester) async {
    await tester.pumpWidget(app(const GrowFrom(from: Rect.fromLTWH(20, 100, 160, 124), child: SizedBox.expand(child: Text('Calendar page')))));
    expect(find.byType(ClipRRect), findsOneWidget, reason: 'shown through a growing window first');
    await tester.pumpAndSettle();
    expect(find.byType(ClipRRect), findsNothing);
    expect(find.text('Calendar page'), findsOneWidget);
  });

  testWidgets('with reduced motion the module is simply there', (tester) async {
    await tester.pumpWidget(app(const GrowFrom(from: Rect.fromLTWH(20, 100, 160, 124), child: Text('Calendar page')), reduce: true));
    await tester.pump();
    expect(find.byType(ClipRRect), findsNothing);
  });

  // Worst case (break-ui): a 320 x 568 phone with text at 200%, the longest goal name (60 characters) and a peek.
  Widget small(Widget child, {bool reduce = false}) => MaterialApp(
        theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
        home: MediaQuery(
          data: MediaQueryData(size: const Size(320, 568), textScaler: const TextScaler.linear(2), disableAnimations: reduce),
          child: Scaffold(body: child),
        ),
      );

  testWidgets('the celebration holds a 60-character goal name at 320 px and 200% text', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(small(const CelebrationCard(title: 'Goal reached', line: 'Kilimanjaro expedition fund for the family trip in July 2027'), reduce: true));
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(find.textContaining('Kilimanjaro'), findsOneWidget);
  });

  testWidgets('the peek sheet holds at 320 px and 200% text', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(small(MenuGrid(items: const [(label: 'My Journey', icon: 'journey')], onSelect: (_) {}, onClose: () {})));
    await tester.longPress(find.text('My Journey'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Open'), findsOneWidget);
  });

  // T34: turning reduced motion on halfway through a transition ends it at once, full size; leaving mid-way throws nothing.
  testWidgets('reduced motion switched on mid-transition finishes at once', (tester) async {
    final reduce = ValueNotifier(false);
    await tester.pumpWidget(ValueListenableBuilder<bool>(
      valueListenable: reduce,
      builder: (_, r, __) => app(const GrowFrom(from: Rect.fromLTWH(20, 100, 160, 124), child: Text('Calendar page')), reduce: r),
    ));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.byType(ClipRRect), findsOneWidget, reason: 'mid-way');
    reduce.value = true;
    await tester.pump();
    expect(find.byType(ClipRRect), findsNothing, reason: 'done at once');
  });

  testWidgets('a transition left mid-way is disposed cleanly', (tester) async {
    await tester.pumpWidget(app(const GrowFrom(from: Rect.fromLTWH(20, 100, 160, 124), child: Text('Calendar page'))));
    await tester.pump(const Duration(milliseconds: 80));
    await tester.pumpWidget(app(const Text('Somewhere else')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
