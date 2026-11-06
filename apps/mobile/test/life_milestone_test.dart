import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/models/life_milestone.dart';

void main() {
  final gold = LifeMilestone.fromJson({
    'id': 'm1',
    'title': 'Gold treasury',
    'category': 'ASSET_GOAL',
    'subCategory': 'GOLD',
    'year': '2024-2030',
    'status': 'IN_PROGRESS',
    'description': '',
    'metrics': {'currentGrams': 140, 'targetGrams': 250, 'note': 'kept', 'bad': {'x': 1}},
    'skillsOrTags': ['24K'],
    'sortOrder': 0,
  });

  group('LifeMilestone', () {
    test('reads the API and keeps only plain metric values', () {
      expect(gold.title, 'Gold treasury');
      expect(gold.metrics, {'currentGrams': 140, 'targetGrams': 250, 'note': 'kept'});
      expect(gold.skillsOrTags, ['24K']);
      expect(gold.startYear, 2024);
    });

    test('writes what the API takes', () {
      final json = gold.toJson();
      expect(json['category'], 'ASSET_GOAL');
      expect(json['metrics'], gold.metrics);
      expect(json.containsKey('id'), isFalse);
    });

    test('progress comes from the kind\'s current and target', () {
      final p = gold.progress!;
      expect(p.current, 140);
      expect(p.target, 250);
      expect(p.ratio, closeTo(0.56, 1e-9));
      expect(LifeMilestone.fromJson({'id': 'h', 'title': 'Home', 'category': 'ASSET_GOAL', 'subCategory': 'HOME', 'year': '2028', 'metrics': {'stage': 9, 'totalStages': 6}}).progress!.ratio, 1, reason: 'stops at 100%');
      expect(LifeMilestone.fromJson({'id': 'j', 'title': 'Job', 'category': 'CAREER', 'subCategory': 'JOB', 'year': '2020'}).progress, isNull);
      expect(LifeMilestone.fromJson({'id': 'g', 'title': 'Gold', 'category': 'ASSET_GOAL', 'subCategory': 'GOLD', 'year': '2020', 'metrics': {'currentGrams': 5}}).progress, isNull, reason: 'no target yet');
    });

    test('filters group the categories', () {
      expect(JourneyFilter.assets.matches(gold), isTrue);
      expect(JourneyFilter.career.matches(gold), isFalse);
      final wish = LifeMilestone.fromJson({'id': 'w', 'title': 'Villa', 'category': 'ASSET_GOAL', 'year': '2035+', 'status': 'WISHLIST'});
      expect(JourneyFilter.horizons.matches(wish), isTrue, reason: 'wishlist goals are horizons too');
      expect(wish.startYear, 2035);
    });
  });
}
