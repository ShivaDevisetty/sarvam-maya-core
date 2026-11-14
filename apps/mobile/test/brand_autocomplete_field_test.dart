import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/data/brand_search.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/brand_autocomplete_field.dart';

// BrandAutocompleteField (ADR 0016): "sw" suggests Swiggy at once from the app's own list, the site's answer is added
// below it later; picking fills in the name and hands back the domain; a name with no suggestion keeps what was typed.
void main() {
  Widget host(Widget child) => MaterialApp(
        theme: buildTheme(const Color(0xFF3F5F90), ColourStyle.standard, Brightness.light),
        home: Scaffold(body: Padding(padding: const EdgeInsets.all(16), child: child)),
      );

  Future<List<({String name, String domain})>> fakeSearch(String q) async =>
      q.toLowerCase().startsWith('swi') ? [(name: 'Swiggy', domain: 'swiggy.com'), (name: 'SwimOutlet', domain: 'swimoutlet.com')] : [];

  testWidgets('typing "swi" suggests Swiggy, and picking it fills the field', (tester) async {
    final controller = TextEditingController();
    String? pickedDomain;
    await tester.pumpWidget(host(BrandAutocompleteField(
      controller: controller,
      search: fakeSearch,
      logoFetch: (_) async => null,
      onPicked: (name, domain) => pickedDomain = domain,
    )));
    await tester.enterText(find.byType(TextField), 'swi');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(find.text('Swiggy'), findsOneWidget);
    expect(find.text('swiggy.com'), findsOneWidget);

    await tester.tap(find.text('Swiggy'));
    await tester.pumpAndSettle();
    expect(controller.text, 'Swiggy');
    expect(pickedDomain, 'swiggy.com');
    expect(find.text('swimoutlet.com'), findsNothing); // the list closed
  });

  testWidgets('editing after a pick tells the parent the pick is gone', (tester) async {
    final controller = TextEditingController();
    var unpicked = 0;
    await tester.pumpWidget(host(BrandAutocompleteField(
      controller: controller,
      search: fakeSearch,
      logoFetch: (_) async => null,
      onUnpicked: () => unpicked++,
    )));
    await tester.enterText(find.byType(TextField), 'swi');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Swiggy'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Swim Club');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(unpicked, 1);
  });

  testWidgets('a name with no suggestion keeps what was typed and shows its letter', (tester) async {
    final controller = TextEditingController();
    await tester.pumpWidget(host(BrandAutocompleteField(controller: controller, search: fakeSearch, logoFetch: (_) async => null)));
    await tester.enterText(find.byType(TextField), 'Ramesh Tailors');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(controller.text, 'Ramesh Tailors');
    expect(find.text('R'), findsOneWidget);
    expect(find.byType(ListTile), findsNothing);
  });

  test("the app's own list answers every group of brands", () {
    expect(searchLocalBrands('sw').first, (name: 'Swiggy', domain: 'swiggy.com'));
    String? top(String q) => searchLocalBrands(q).firstOrNull?.domain;
    expect(top('insta'), 'instagram.com');
    expect(top('valor'), 'riotgames.com');
    expect(top('notio'), 'notion.so');
    expect(top('tind'), 'tinder.com');
    expect(top('headsp'), 'headspace.com');
    expect(top('chas'), 'chase.com');
    expect(top('geic'), 'geico.com');
    expect(top('mmtc'), 'mmtcpamp.com');
    expect(searchLocalBrands('instamart').first.name, 'Swiggy');
    expect(searchLocalBrands('s'), isEmpty);
    expect(searchLocalBrands('qua').any((b) => b.domain == 'square-enix.com'), isFalse); // not inside a word under 4 letters
    expect(top('enix'), 'square-enix.com');
    expect(searchLocalBrands('trip').any((b) => b.domain == 'makemytrip.com'), isTrue); // inside a word from 4 letters
    expect(top('basket'), 'bigbasket.com');
    expect(searchLocalBrands('ban').length, 6);
  });

  testWidgets('"sw" shows Swiggy at once, before the site answers', (tester) async {
    final never = Completer<List<({String name, String domain})>>();
    await tester.pumpWidget(host(BrandAutocompleteField(
      controller: TextEditingController(),
      search: (_) => never.future,
      logoFetch: (_) async => null,
    )));
    await tester.enterText(find.byType(TextField), 'sw');
    await tester.pump();
    expect(find.text('Swiggy'), findsOneWidget);
    expect(find.text('swiggy.com'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 300)); // the site's search never answers: the list stays
    expect(find.text('Swiggy'), findsOneWidget);
  });

  testWidgets("the site's suggestions are added below the list's, once per domain", (tester) async {
    await tester.pumpWidget(host(BrandAutocompleteField(controller: TextEditingController(), search: fakeSearch, logoFetch: (_) async => null)));
    await tester.enterText(find.byType(TextField), 'swi');
    await tester.pump();
    expect(find.text('Swiggy'), findsOneWidget);
    expect(find.text('SwimOutlet'), findsNothing);
    await tester.pump(const Duration(milliseconds: 250));
    await tester.pumpAndSettle();
    expect(find.text('Swiggy'), findsOneWidget); // not twice
    expect(find.text('SwimOutlet'), findsOneWidget);
    final swiggyTop = tester.getTopLeft(find.text('Swiggy')).dy;
    expect(tester.getTopLeft(find.text('SwimOutlet')).dy, greaterThan(swiggyTop));
  });

  testWidgets('with nothing on the list, the site answers alone', (tester) async {
    await tester.pumpWidget(host(BrandAutocompleteField(
      controller: TextEditingController(),
      search: (q) async => [(name: 'Qzx Studio', domain: 'qzx.studio')],
      logoFetch: (_) async => null,
    )));
    await tester.enterText(find.byType(TextField), 'qzx');
    await tester.pump();
    expect(find.text('Qzx Studio'), findsNothing);
    await tester.pump(const Duration(milliseconds: 250));
    await tester.pumpAndSettle();
    expect(find.text('Qzx Studio'), findsOneWidget);
  });

  testWidgets("typing past the list's matches hides the old rows until the site answers", (tester) async {
    final answer = Completer<List<({String name, String domain})>>();
    await tester.pumpWidget(host(BrandAutocompleteField(
      controller: TextEditingController(),
      search: (q) => q == 'swizx' ? answer.future : Future.value(const []),
      logoFetch: (_) async => null,
    )));
    await tester.enterText(find.byType(TextField), 'swi');
    await tester.pump();
    expect(find.text('Swiggy'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'swizx');
    await tester.pump();
    expect(find.text('Swiggy'), findsNothing); // not offered for text it no longer matches
    await tester.testTextInput.receiveAction(TextInputAction.next); // Enter can't pick the hidden row either
    await tester.pump();
    expect((tester.widget(find.byType(TextField)) as TextField).controller!.text, 'swizx');
    await tester.pump(const Duration(milliseconds: 250));
    answer.complete([(name: 'Swizx Labs', domain: 'swizx.dev')]);
    await tester.pumpAndSettle();
    expect(find.text('Swizx Labs'), findsOneWidget);
  });

  testWidgets('one letter asks for nothing', (tester) async {
    var asked = 0;
    await tester.pumpWidget(host(BrandAutocompleteField(
      controller: TextEditingController(),
      search: (q) async { asked++; return []; },
      logoFetch: (_) async => null,
    )));
    await tester.enterText(find.byType(TextField), 's');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(asked, 0);
  });
}
