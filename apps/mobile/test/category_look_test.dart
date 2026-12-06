import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/data/category_look.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/widgets/category.dart';

// Category picture shapes (data/category_look.dart): the same six as the web app, drawn by CategoryTile, following the
// account's choice (ApiClient.categoryShape) unless a tile asks for one shape.
void main() {
  tearDown(() {
    ApiClient.instance.categoryShape.value = null;
    ApiClient.instance.categoryPack.value = null;
  });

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

  test('the bundled pack manifest maps real pictures, and Classic or an unknown pack keeps them', () {
    CategoryPacks.read(jsonDecode(File('assets/category-packs/manifest.json').readAsStringSync()) as Map<String, dynamic>);
    expect(CategoryPacks.map, isNotEmpty);
    final picture = CategoryPacks.map.keys.first;
    expect(CategoryPacks.assetFor('fluent-flat', picture), startsWith('assets/category-packs/fluent-flat/'));
    expect(CategoryPacks.assetFor('fluent-3d', picture), endsWith('.webp'));
    expect(CategoryPacks.assetFor('fluent-color', picture), endsWith('.webp'));
    expect(File(CategoryPacks.assetFor('fluent-color', picture)!).existsSync(), isTrue);
    expect(CategoryPacks.assetFor('shopping-not-a-pack', 'shopping'), isNull);
    expect(CategoryPacks.map['shopping'], isNotNull, reason: 'the Settings chips preview shopping');
    expect(File(CategoryPacks.assetFor('twemoji', picture)!).existsSync(), isTrue);
    expect(CategoryPacks.assetFor('classic', picture), isNull);
    expect(CategoryPacks.assetFor(null, picture), isNull);
    expect(CategoryPacks.assetFor('fluent-flat', 'not-a-category'), isNull);
    expect(toCategoryPack('noto'), 'noto');
    expect(toCategoryPack('classic'), isNull);
    expect(toCategoryPack('flaticon-grocery'), isNull);
  });

  testWidgets("a chosen pack draws its picture, and a category it doesn't cover keeps Classic", (tester) async {
    CategoryPacks.read(jsonDecode(File('assets/category-packs/manifest.json').readAsStringSync()) as Map<String, dynamic>);
    final covered = CategoryPacks.map.keys.first;
    ApiClient.instance.categoryPack.value = 'twemoji';
    await pump(tester, CategoryTile(icon: covered, colour: Colors.teal));
    expect(find.byType(SvgPicture), findsOneWidget);
    await pump(tester, const CategoryTile(icon: 'not-a-category', colour: Colors.teal));
    expect(find.byType(SvgPicture), findsNothing);
    expect(find.byType(Image), findsOneWidget);
  });

  // A picture name from the site that the phone doesn't bundle falls back to one found from the category's name
  // (Home's recent transactions), never Material's generic glyph.
  test('pictureFor keeps bundled pictures and emoji, and finds one by name otherwise', () {
    expect(pictureFor('groceries', 'Food'), 'groceries');
    expect(pictureFor('emoji:🍕', 'Food'), 'emoji:🍕');
    expect(pictureFor('shopping-cart-web-only', 'groceries'), 'groceries');
    expect(pictureFor(null, 'groceries'), 'groceries');
    expect(pictureFor('unknown', 'Zzz qq'), 'clipboard');
  });
}
