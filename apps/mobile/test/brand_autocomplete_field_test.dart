import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/brand_autocomplete_field.dart';

// BrandAutocompleteField (ADR 0016): "swi" suggests Swiggy; picking it fills in the name and hands back the domain;
// a name with no suggestion keeps what was typed and its letter.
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
