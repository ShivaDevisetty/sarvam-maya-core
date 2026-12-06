import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';
import 'package:sarvam_maya_core/widgets/common.dart';
import 'package:sarvam_maya_core/widgets/expandable_card.dart';

// Final UI validation: segmented options are 48 × 48 tap targets with an unchanged pill, and a Journey description
// opens as one text growing in place (no two copies crossfading), also under reduced motion.

const _long = 'Four years of circuits, late nights and a final project on '
    'low-power radios that later became the first job, then honours after a '
    'semester abroad, two internships and a student satellite team.';

Widget _wrap(Widget child) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: Scaffold(body: Center(child: SizedBox(width: 340, child: child))),
    );

Widget _card() => ExpandableCard(
      header: const Text('Engineering degree'),
      body: (open) => ExpandingText(_long, open: open),
    );

Finder get _copies => find.textContaining('Four years of circuits');

void main() {
  setUpAll(() async {
    await (FontLoader('Metropolis')
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Regular.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Medium.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-SemiBold.otf')))
        .load();
  });
  tearDown(() => Motion.reduced = false);

  testWidgets('segmented options are at least 48 × 48, the pill keeps its size',
      (tester) async {
    var value = 1;
    await tester.pumpWidget(_wrap(StatefulBuilder(
      builder: (context, setState) => Segmented<int>(
        options: const [(1, 'All'), (2, 'Career'), (3, 'Home')],
        value: value,
        onChanged: (v) => setState(() => value = v),
      ),
    )));
    for (final label in ['All', 'Career', 'Home']) {
      final target = tester.getSize(
          find.ancestor(of: find.text(label), matching: find.byType(InkWell)));
      expect(target.height, greaterThanOrEqualTo(48), reason: label);
      expect(target.width, greaterThanOrEqualTo(48), reason: label);
      final pill = tester.getSize(find.ancestor(
          of: find.text(label), matching: find.byType(AnimatedContainer)));
      expect(pill.height, lessThan(44),
          reason: '$label: the pill stays compact');
    }
    // A tap in the target but outside the pill still chooses it.
    final target =
        find.ancestor(of: find.text('Home'), matching: find.byType(InkWell));
    await tester.tapAt(tester.getTopLeft(target) + const Offset(24, 2));
    await tester.pump(const Duration(milliseconds: 300));
    expect(value, 3);
  });

  testWidgets('a description opens and closes as one text, never two',
      (tester) async {
    await tester.pumpWidget(_wrap(_card()));
    expect(_copies, findsOneWidget);
    expect(tester.widget<Text>(_copies).maxLines, 2);

    await tester.tap(find.text('Engineering degree'));
    await tester.pump();
    await tester
        .pump(const Duration(milliseconds: 100)); // part way through 220 ms
    expect(_copies, findsOneWidget); // no crossfading copy
    expect(tester.widget<Text>(_copies).maxLines, isNull);
    final growing = tester.widget<Align>(
        find.ancestor(of: _copies, matching: find.byType(Align)).first);
    expect(growing.heightFactor, inExclusiveRange(0, 1));
    await tester.pump(const Duration(milliseconds: 300));
    expect(
        tester
            .widget<Align>(
                find.ancestor(of: _copies, matching: find.byType(Align)).first)
            .heightFactor,
        1);

    await tester.tap(find.text('Engineering degree'));
    await tester.pump();
    await tester
        .pump(const Duration(milliseconds: 80)); // part way through 180 ms
    expect(_copies, findsOneWidget);
    expect(tester.widget<Text>(_copies).maxLines, isNull,
        reason: 'the full text stays while it shrinks behind the clip');
    await tester.pump(const Duration(milliseconds: 300));
    expect(_copies, findsOneWidget);
    expect(tester.widget<Text>(_copies).maxLines, 2); // the ellipsis is back
  });

  testWidgets('closing eases out: most of the way shut early, not at the end',
      (tester) async {
    await tester.pumpWidget(_wrap(_card()));
    await tester.tap(find.text('Engineering degree'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    double factor() => tester
        .widget<Align>(
            find.ancestor(of: _copies, matching: find.byType(Align)).first)
        .heightFactor!;
    final full = factor();
    await tester.tap(find.text('Engineering degree'));
    await tester.pump();
    final closing = Motion.fast.inMilliseconds; // the collapse token (lib/theme/tokens.dart, ADR 0029)
    await tester.pump(Duration(milliseconds: (closing * .3).round())); // 30% of the way
    final mid = factor();
    // Reach the closed ratio by pumping to the last frame before the clamped text returns.
    await tester.pump(Duration(milliseconds: closing - (closing * .3).round() - 1));
    final shut = factor();
    expect(full, 1);
    expect((full - mid) / (full - shut), greaterThan(.5),
        reason: 'ease-out: over half the distance in the first 30%');
    await tester.pump(const Duration(milliseconds: 100));
  });

  testWidgets('under reduced motion a description opens and closes at once',
      (tester) async {
    Motion.reduced = true;
    await tester.pumpWidget(_wrap(_card()));
    await tester.tap(find.text('Engineering degree'));
    await tester.pump();
    expect(_copies, findsOneWidget);
    expect(tester.widget<Text>(_copies).maxLines, isNull);
    await tester.tap(find.text('Engineering degree'));
    await tester.pump();
    expect(tester.widget<Text>(_copies).maxLines, 2);
  });
}
