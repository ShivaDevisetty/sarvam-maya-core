import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/screens/journey/journey_screen.dart';
import 'package:sarvam_maya_core/screens/net_worth_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';
import 'package:sarvam_maya_core/widgets/common.dart';
import 'package:sarvam_maya_core/widgets/expandable_card.dart';

// Phase 2: Wealth's account cards and Journey's chapters open to show their details. Opening never shows more than
// the last four characters of an id, amounts follow Hide amounts, and it works by touch, keyboard and screen reader.

const _accountId = 'cm7q2x9k00001abcd1234wxyz';
const _longName = 'Aleksandra Wiśniewska-Kowalczyk Joint Savings';

Widget _wrap(Widget child, {Brightness brightness = Brightness.light}) =>
    MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, brightness),
      home: Scaffold(body: child),
    );

http.Response _json(Object body) => http.Response(jsonEncode(body), 200,
    headers: {'content-type': 'application/json'});

final _milestone = {
  'id': 'm1',
  'title': 'Engineering degree',
  'category': 'EDUCATION',
  'year': '2016',
  'institutionOrOrg': 'IIT Madras',
  'description':
      'Four years of circuits, late nights and a final project on low-power radios that later became the first job. '
          'Graduated with honours after a semester abroad, two internships and a student satellite team.',
  'skillsOrTags': ['Embedded C', 'RF design'],
};

void _signIn({String name = 'HDFC Savings'}) {
  ApiClient.instance = ApiClient(
    signedInForTest: true,
    client: MockClient((req) async => switch (req.url.path) {
          '/api/expenses/accounts' => _json([
              {
                'id': _accountId,
                'name': name,
                'kind': 'SAVINGS',
                'balance': 2400.0,
                'currency': 'USD'
              }
            ]),
          '/api/profile/journey' => _json({
              'milestones': [_milestone]
            }),
          _ => _json(<Object>[]),
        }),
  );
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}

void _size(WidgetTester tester, [double width = 390]) {
  tester.view.physicalSize = Size(width, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

Finder _shown(Finder f) => f.hitTestable();

Finder get _account => find.descendant(
    of: find.byType(ExpandableCard), matching: find.text('HDFC Savings'));

Future<void> _openWealthAccount(WidgetTester tester) async {
  await tester.pumpWidget(_wrap(const NetWorthScreen()));
  await _settle(tester);
  await tester.ensureVisible(_account);
  await tester.tap(_account);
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
  setUp(() {
    LiveCache.clear();
    amountsHidden.value = false;
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
    Motion.reduced = false;
    amountsHidden.value = false;
  });

  test('an id is masked to its last four characters at most', () {
    expect(maskTail(_accountId), '•••• wxyz');
    expect(maskTail('7890'), '•••• 7890');
    expect(maskTail('ab'), '•••• ab');
    expect(maskTail(''), '••••');
  });

  testWidgets(
      'a Wealth account opens and closes, and shows no id as an account number',
      (tester) async {
    _size(tester);
    _signIn();
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    expect(find.text('Accounts'), findsOneWidget);
    expect(_shown(find.text('Share of your assets')), findsNothing);

    await tester.ensureVisible(_account);
    await tester.tap(_account);
    await _settle(tester);
    expect(_shown(find.text('Balance')), findsOneWidget);
    expect(_shown(find.text('Share of your assets')), findsOneWidget);
    expect(find.text('100%'), findsWidgets);
    // The site sends no account number: nothing made from the record id stands in for one.
    expect(find.textContaining('wxyz'), findsNothing);
    expect(find.text('Ends in'), findsNothing);
    expect(
        find.text('Account'), findsWidgets); // the wallet card's neutral label

    await tester.tap(_account);
    await _settle(tester);
    expect(_shown(find.text('Share of your assets')), findsNothing);
  });

  testWidgets('an open account follows Hide amounts', (tester) async {
    _size(tester);
    _signIn();
    await _openWealthAccount(tester);
    expect(find.text(money(2400)), findsWidgets);

    amountsHidden.value =
        true; // what the eye button sets (its saving needs a device)
    await _settle(tester);
    expect(find.textContaining('2,400'), findsNothing);
    expect(
        find.descendant(
            of: find.byType(DetailRow), matching: find.text(hiddenAmount)),
        findsOneWidget);
    expect(_shown(find.text('Share of your assets')),
        findsOneWidget); // still open
  });

  testWidgets('Enter on a focused card opens it, and a screen reader hears it',
      (tester) async {
    _size(tester);
    _signIn();
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(_wrap(const NetWorthScreen()));
    await _settle(tester);
    await tester.ensureVisible(_account);
    final header = _account; // the header is one merged node
    expect(tester.getSemantics(header),
        isSemantics(isButton: true, hasExpandedState: true, isExpanded: false));

    Focus.of(tester.element(_account)).requestFocus();
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await _settle(tester);
    expect(_shown(find.text('Share of your assets')), findsOneWidget);
    expect(tester.getSemantics(header),
        isSemantics(isButton: true, isExpanded: true));
    semantics.dispose();
  });

  testWidgets('under reduced motion a card opens at once', (tester) async {
    _size(tester);
    _signIn();
    Motion.reduced = true;
    await _openWealthAccount(tester);
    expect(_shown(find.text('Share of your assets')), findsOneWidget);
    expect(
        find.descendant(
            of: find.byType(ExpandableCard),
            matching: find.byType(AnimatedSize)),
        findsNothing);
  });

  testWidgets('a Journey chapter shows two lines closed and everything open',
      (tester) async {
    _size(tester);
    _signIn();
    await tester.pumpWidget(_wrap(const JourneyScreen()));
    await _settle(tester);
    await tester.tap(find.text('Chronicles'));
    await _settle(tester);
    final title = find.text('Engineering degree');
    await tester.ensureVisible(title);
    final description = _shown(find.textContaining('Four years of circuits'));
    expect(tester.widget<Text>(description).maxLines, 2);
    expect(_shown(find.text('RF design')), findsNothing);

    await tester.tap(title);
    await _settle(tester);
    expect(tester.widget<Text>(description).maxLines, isNull);
    expect(_shown(find.text('RF design')), findsOneWidget);
  });

  for (final width in [320.0, 390.0, 1024.0]) {
    for (final brightness in Brightness.values) {
      testWidgets(
          'open cards fit at ${width.round()} px, ${brightness.name}, with a long name',
          (tester) async {
        _size(tester, width);
        _signIn(name: _longName);
        await tester
            .pumpWidget(_wrap(const NetWorthScreen(), brightness: brightness));
        await _settle(tester);
        final card = find.descendant(
            of: find.byType(ExpandableCard), matching: find.text(_longName));
        // Narrow, the list sits further down than the page has built yet.
        await tester.scrollUntilVisible(card, 300,
            scrollable: find.byType(Scrollable).first);
        await tester.tap(card);
        await _settle(tester);
        await tester.ensureVisible(find.text('Share of your assets'));
        await tester.pump();
        expect(_shown(find.text('Share of your assets')), findsOneWidget);

        await tester
            .pumpWidget(_wrap(const JourneyScreen(), brightness: brightness));
        await _settle(tester);
        await tester.tap(find.text('Chronicles'));
        await _settle(tester);
        await tester.ensureVisible(find.text('Engineering degree'));
        await tester.tap(find.text('Engineering degree'));
        await _settle(tester);
        expect(_shown(find.text('RF design')), findsOneWidget);
        await tester.pumpWidget(_wrap(const SizedBox()));
      });
    }
  }
}
