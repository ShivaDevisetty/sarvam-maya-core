import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/theme/solar_icons.dart';
import 'package:sarvam_maya_core/widgets/sarvix_icon.dart';
import 'package:sarvam_maya_core/data/sample.dart';
import 'package:sarvam_maya_core/screens/home_screen.dart';
import 'package:sarvam_maya_core/screens/journey/journey_screen.dart';
import 'package:sarvam_maya_core/screens/net_worth_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';
import 'package:sarvam_maya_core/widgets/common.dart';
import 'package:sarvam_maya_core/widgets/expandable_card.dart';
import 'package:sarvam_maya_core/widgets/live_state.dart';

// The stabilization pass: one announcement per Wealth card, a keyboard-usable segmented control, no Add milestone
// without a session, no account suffix made from a record id, no sample reminders when signed in, no open arrow on a
// chapter with nothing more, details that stay while a card closes, and placeholders in the theme's own tokens.

Widget _wrap(Widget child) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: Scaffold(body: child),
    );

http.Response _json(Object body) => http.Response(jsonEncode(body), 200,
    headers: {'content-type': 'application/json'});

Map<String, Object> _chapter(String id, String title,
        {String description = '', List<String> tags = const []}) =>
    {
      'id': id,
      'title': title,
      'category': 'EDUCATION',
      'year': '2016',
      'description': description,
      'skillsOrTags': tags,
    };

void _signIn({bool signedIn = true, List<Object> milestones = const []}) {
  ApiClient.instance = ApiClient(
    signedInForTest: signedIn,
    client: MockClient((req) async => switch (req.url.path) {
          '/api/expenses/accounts' => _json([
              {
                'id': 'cm7q2x9k00001abcd1234wxyz',
                'name': 'HDFC Savings',
                'kind': 'SAVINGS',
                'balance': 2400.0,
                'currency': 'USD'
              }
            ]),
          '/api/profile/journey' => _json({'milestones': milestones}),
          _ => _json(<Object>[]),
        }),
  );
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}

void _size(WidgetTester tester) {
  tester.view.physicalSize = const Size(390, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

Finder get _hdfc => find.descendant(
    of: find.byType(ExpandableCard), matching: find.text('HDFC Savings'));

Future<void> _openChronicles(WidgetTester tester) async {
  await tester.pumpWidget(_wrap(const JourneyScreen()));
  await _settle(tester);
  await tester.tap(find.text('Chronicles'));
  await _settle(tester);
}

void main() {
  setUpAll(() async {
    await (FontLoader('Metropolis')
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Regular.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Medium.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-SemiBold.otf')))
        .load();
  });
  setUp(LiveCache.clear);
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
    Motion.reduced = false;
    amountsHidden.value = false;
  });

  testWidgets('1. a Wealth card is one button that says its name once',
      (tester) async {
    _size(tester);
    _signIn();
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    await tester.ensureVisible(_hdfc);
    final node = tester.getSemantics(_hdfc);
    expect(node.label.split('HDFC Savings').length, 2, reason: node.label);
    expect(node.label, contains('Debit & bank'));
    expect(node.label, contains(money(2400)));
    expect(node.flagsCollection.isButton, isTrue);
    semantics.dispose();
  });

  testWidgets('2. the segmented control works from the keyboard',
      (tester) async {
    var value = 1;
    await tester.pumpWidget(_wrap(StatefulBuilder(
      builder: (context, setState) => Segmented<int>(
        options: const [(1, 'One'), (2, 'Two'), (3, 'Three')],
        value: value,
        onChanged: (v) => setState(() => value = v),
      ),
    )));
    // The ring is a foreground decoration, not animated.
    Border? ring(String label) => (tester
            .widgetList<DecoratedBox>(find.ancestor(
                of: find.text(label), matching: find.byType(DecoratedBox)))
            .firstWhere((w) => w.position == DecorationPosition.foreground)
            .decoration as BoxDecoration)
        .border as Border?;
    final accent = tester.element(find.text('Two')).colors.accent;

    Focus.of(tester.element(find.text('Two'))).requestFocus();
    await tester.pump();
    expect(ring('Two')!.top.color, accent); // visible focus, at once
    expect(ring('One'), isNull);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pump();
    expect(value, 2);

    Focus.of(tester.element(find.text('Three'))).requestFocus();
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pump();
    expect(value, 3);
    await tester.pump(const Duration(milliseconds: 300));
  });

  testWidgets('3. signed out, Journey offers no Add milestone', (tester) async {
    _size(tester);
    _signIn(signedIn: false);
    await tester.pumpWidget(_wrap(const JourneyScreen()));
    await _settle(tester);
    expect(find.text('Add milestone'), findsNothing);
    expect(find.byType(Fab), findsNothing);

    _signIn();
    await tester.pumpWidget(_wrap(const SizedBox()));
    await tester.pumpWidget(_wrap(const JourneyScreen()));
    await _settle(tester);
    expect(find.byType(Fab), findsOneWidget);
  });

  testWidgets(
      '4. live accounts show a neutral label, the sample keeps its own suffixes',
      (tester) async {
    _size(tester);
    _signIn();
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    expect(find.textContaining('••••'), findsNothing);
    expect(find.text('Account'), findsWidgets);
    await tester.ensureVisible(_hdfc);
    await tester.tap(_hdfc);
    await _settle(tester);
    expect(find.text('Ends in'), findsNothing);

    _signIn(signedIn: false);
    await tester.pumpWidget(_wrap(const SizedBox()));
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    final sampleLast4 = wallets.first.cards.first.last4!;
    expect(find.text(maskTail(sampleLast4)), findsWidgets);
  });

  testWidgets('5. signed in, Home shows no sample reminders', (tester) async {
    _size(tester);
    _signIn();
    await tester.pumpWidget(_wrap(const HomeScreen()));
    await _settle(tester);
    expect(find.text('Not on the phone yet'), findsOneWidget);
    expect(find.text('Next: ${reminders.next}'), findsNothing);

    _signIn(signedIn: false);
    await tester.pumpWidget(_wrap(const SizedBox()));
    await tester.pumpWidget(_wrap(const HomeScreen()));
    await _settle(tester);
    expect(find.text('Next: ${reminders.next}'), findsOneWidget);
  });

  testWidgets('6. a chapter with nothing more has no open arrow',
      (tester) async {
    _size(tester);
    _signIn(milestones: [
      _chapter('a', 'First school', description: 'Kendriya Vidyalaya.'),
      _chapter('b', 'Degree',
          description: 'Four years of circuits, late nights and a final '
              'project on low-power radios that became the first job, then '
              'honours after a semester abroad and two internships.'),
      _chapter('c', 'Internship', tags: ['RF design']),
    ]);
    await _openChronicles(tester);
    Finder card(String title) => find.ancestor(
        of: find.text(title),
        matching: find
            .byWidgetPredicate((w) => w is ExpandableCard || w is SurfaceCard));
    Finder arrow(String title) => find.descendant(
        of: card(title).first,
        matching: find.byWidgetPredicate((w) => w is SarvixIcon && w.icon == SIcon.chevronDown));
    expect(arrow('First school'), findsNothing); // short: nothing hidden
    expect(arrow('Degree'), findsOneWidget); // clipped at two lines
    expect(arrow('Internship'), findsOneWidget); // has tags
  });

  testWidgets('7. details stay on screen, fading, while a card closes',
      (tester) async {
    _size(tester);
    _signIn();
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    await tester.ensureVisible(_hdfc);
    await tester.tap(_hdfc);
    await _settle(tester);

    double opacity() => tester
        .widget<FadeTransition>(find
            .ancestor(
                of: find.text('Share of your assets'),
                matching: find.byType(FadeTransition))
            .first)
        .opacity
        .value;
    expect(opacity(), 1);
    await tester.tap(_hdfc);
    await tester.pump();
    await tester
        .pump(const Duration(milliseconds: 60)); // part way through 180 ms
    expect(find.text('Share of your assets'), findsOneWidget);
    expect(opacity(), inExclusiveRange(0, 1));
    await _settle(tester);
    expect(opacity(), 0);
    expect(find.text('Share of your assets').hitTestable(), findsNothing);
  });

  testWidgets('8. placeholders use the track token and sweep the card colour',
      (tester) async {
    await tester.pumpWidget(_wrap(const Shimmer(child: Skeleton())));
    final colors = tester.element(find.byType(Skeleton)).colors;
    final box = tester.widget<Container>(find.descendant(
        of: find.byType(Skeleton), matching: find.byType(Container)));
    expect((box.decoration! as BoxDecoration).color, colors.surface3);
    expect(Skeleton.base(colors), colors.surface3);
    expect(Shimmer.sweep(colors), colors.surface);
    await _settle(tester);
  });
}
