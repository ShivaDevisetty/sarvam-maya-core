import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/data/category_look.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/widgets/category.dart';

// Category picture shapes (data/category_look.dart): the same six as the web app, drawn by CategoryTile, following the
// account's choice (ApiClient.categoryShape) unless a tile asks for one shape.
void main() {
  tearDown(() => ApiClient.instance.categoryShape.value = null);

  test('the same six shapes as the web, and unknown values are not chosen', () {
    expect(categoryShapes, ['none', 'circle', 'square', 'rounded', 'squircle', 'hexagon']);
    expect(toCategoryShape('hexagon'), 'hexagon');
    expect(toCategoryShape('star'), isNull);
    expect(toCategoryShape(null), isNull);
    expect(toCategoryShape(3), isNull);
  });

  ShapeBorder? borderOf(WidgetTester tester) {
    final box = tester.widget<Container>(find.descendant(of: find.byType(CategoryTile), matching: find.byType(Container)).first);
    final decoration = box.decoration;
    return decoration is ShapeDecoration ? decoration.shape : null;
  }

  Future<void> pump(WidgetTester tester, Widget tile) =>
      tester.pumpWidget(MaterialApp(home: Scaffold(body: Center(child: tile))));

  testWidgets('each shape draws its own border, and None draws no tile', (tester) async {
    final expected = <String, Type?>{
      'none': null,
      'circle': CircleBorder,
      'square': RoundedRectangleBorder,
      'rounded': RoundedRectangleBorder,
      'squircle': ContinuousRectangleBorder,
    };
    for (final entry in expected.entries) {
      await pump(tester, CategoryTile(icon: 'emoji:🛒', colour: Colors.teal, shape: entry.key));
      expect(borderOf(tester)?.runtimeType, entry.value, reason: entry.key);
    }
    await pump(tester, const CategoryTile(icon: 'emoji:🛒', colour: Colors.teal, shape: 'hexagon'));
    expect(borderOf(tester), isNotNull);
    expect(borderOf(tester), isNot(isA<RoundedRectangleBorder>()));
  });

  testWidgets("a tile follows the account's shape, and keeps the rounded square until one is chosen", (tester) async {
    await pump(tester, const CategoryTile(icon: 'emoji:🛒', colour: Colors.teal));
    expect(borderOf(tester), isA<RoundedRectangleBorder>());
    ApiClient.instance.categoryShape.value = 'circle';
    await tester.pump();
    expect(borderOf(tester), isA<CircleBorder>());
  });
}
