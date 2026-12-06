import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/screens/logo_motion_lab.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/solar_icons.dart';
import 'package:sarvam_maya_core/widgets/logo_motion.dart';

// The startup motion concepts (ADR 0031): they animate the kit mark's own pieces, all four end on the exact mark, each
// opens differently, and the preview cleans up after itself.
Future<Uint8List> _rgba(ui.Image image) async =>
    (await image.toByteData(format: ui.ImageByteFormat.rawStraightRgba))!.buffer.asUint8List();

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late LogoMotionData data;

  setUpAll(() async {
    data = (await TestWidgetsFlutterBinding.instance.runAsync(() => LogoMotionData.load()))!;
  });
  tearDownAll(() => data.dispose());

  test('the seven layers are the Brand Kit V3.2 mark, pixel for pixel, with nothing redrawn', () async {
    await TestWidgetsFlutterBinding.instance.runAsync(() async {
      final bytes = await rootBundle.load('assets/images/sarvix-logo.png');
      final codec = await ui.instantiateImageCodec(bytes.buffer.asUint8List());
      final mark = (await codec.getNextFrame()).image;
      final source = await _rgba(mark);
      final layers = [for (final i in data.images) await _rgba(i)];
      expect(data.images.every((i) => i.width == mark.width && i.height == mark.height), isTrue);
      var visible = 0;
      for (var p = 0; p < source.length; p += 4) {
        final owners = [for (final l in layers) if (l[p + 3] > 0) l];
        if (source[p + 3] == 0) {
          expect(owners, isEmpty, reason: 'pixel ${p ~/ 4} is transparent in the kit mark');
          continue;
        }
        visible++;
        expect(owners.length, 1, reason: 'pixel ${p ~/ 4} must be in exactly one layer');
        expect(owners.single.sublist(p, p + 4), source.sublist(p, p + 4));
      }
      expect(visible, greaterThan(100000));
      mark.dispose();
    });
  });

  test('motion.json: four concepts, seven segments in turn round the mark, modules the app has icons for', () {
    expect(data.names.keys, LogoConcept.values);
    expect(data.segments, hasLength(7));
    expect(data.images, hasLength(7));
    final angles = data.segments.map((s) => s.angle).toList();
    expect(angles, [...angles]..sort());
    expect(data.modules, [SIcon.notes, SIcon.tasks, SIcon.calendar, SIcon.trips, SIcon.vault, SIcon.fitness, SIcon.cashflow]);
    expect(data.totalMs, 3200);
    expect(data.skipAfterMs, 1000);
    expect(data.markRestMs, lessThanOrEqualTo(data.lockupIn.$2));
  });

  test('every concept ends with every piece at rest and the mark square', () {
    for (final c in LogoConcept.values) {
      for (var i = 0; i < 7; i++) {
        expect(segmentPose(c, i, data.markRestMs.toDouble(), data), SegmentPose.rest, reason: '$c segment $i');
        expect(segmentPose(c, i, data.totalMs.toDouble(), data), SegmentPose.rest);
      }
      expect(markTurn(c, data.markRestMs.toDouble(), data), 0);
    }
  });

  test('the four concepts move the pieces differently', () {
    String at(LogoConcept c, double ms) =>
        [for (var i = 0; i < 7; i++) segmentPose(c, i, ms, data)].map((p) => '${p.dx},${p.dy},${p.scale},${p.alpha}').join('|');
    final mid = {for (final c in LogoConcept.values) at(c, 1500)};
    expect(mid, hasLength(4));
    // Precision Assembly's pieces arrive from outside the mark; the others grow in place.
    expect(segmentPose(LogoConcept.assembly, 3, 300, data).dx.abs() + segmentPose(LogoConcept.assembly, 3, 300, data).dy.abs(), greaterThan(.2));
    expect(markTurn(LogoConcept.continuum, 1500, data), greaterThan(0));
  });

  Widget frame(LogoConcept c, double ms, {bool dark = false}) => MaterialApp(
        theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
        home: Center(
          child: RepaintBoundary(
            key: const ValueKey('shot'),
            child: Container(
              color: (dark ? pearlDark : pearlLight).bg,
              padding: const EdgeInsets.all(60),
              child: LogoMotionFrame(data: data, concept: c, ms: ms, dark: dark),
            ),
          ),
        ),
      );

  Future<Uint8List> shot(WidgetTester tester) async {
    final boundary = tester.renderObject<RenderRepaintBoundary>(find.byKey(const ValueKey('shot')));
    return (await tester.runAsync(() async => _rgba(await boundary.toImage())))!;
  }

  testWidgets('each concept opens on its own picture, and all four finish on the same one', (tester) async {
    tester.view.physicalSize = const Size(600, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final opening = <Uint8List>[], end = <Uint8List>[];
    for (final c in LogoConcept.values) {
      await tester.pumpWidget(frame(c, 700));
      await tester.pump();
      opening.add(await shot(tester));
      await tester.pumpWidget(frame(c, 3200));
      await tester.pump();
      end.add(await shot(tester));
    }
    for (var a = 0; a < 4; a++) {
      for (var b = a + 1; b < 4; b++) {
        expect(listEquals(opening[a], opening[b]), isFalse, reason: '${LogoConcept.values[a]} and ${LogoConcept.values[b]} open alike');
      }
      expect(listEquals(end[a], end[0]), isTrue, reason: '${LogoConcept.values[a]} ends differently');
    }
  });

  testWidgets('the preview: replay, skip only after a second, reduced motion shows the end, nothing left running',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: LogoMotionLab(data: data),
    ));
    await tester.pump();
    Finder button(String label) => find.widgetWithText(OutlinedButton, label);
    bool enabled(String label) => tester.widget<OutlinedButton>(button(label)).onPressed != null;
    expect(enabled('Skip'), isFalse); // before 1 s
    await tester.pump(const Duration(milliseconds: 1200));
    expect(enabled('Skip'), isTrue);
    await tester.tap(button('Skip'));
    await tester.pump();
    final slider = tester.widget<Slider>(find.byType(Slider));
    expect(slider.value, 1);
    for (final c in LogoConcept.values) {
      await tester.tap(find.widgetWithText(ListTile, data.names[c]!));
      await tester.pump(const Duration(milliseconds: 400));
    }
    await tester.tap(find.widgetWithText(SwitchListTile, 'Reduced motion'));
    await tester.pump();
    expect(tester.widget<Slider>(find.byType(Slider)).value, 1);
    await tester.pumpWidget(const SizedBox()); // disposing with a ticker still running would fail the test
  });
}
