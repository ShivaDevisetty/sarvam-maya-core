import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/models/life_milestone.dart';

LifeMilestone _m(String category, {String? sub, String status = 'COMPLETED', Map<String, dynamic>? realm}) => LifeMilestone.fromJson({
      'id': '$category$sub$status',
      'title': 'x',
      'category': category,
      'subCategory': sub,
      'year': '2020',
      'status': status,
      'realmCoordinates': realm,
    });

void main() {
  group('Living Realm', () {
    test('each kind of milestone has its area, the same as on the web', () {
      expect(biomeOf(_m('EDUCATION', sub: 'SCHOOL')), 'meadows');
      expect(biomeOf(_m('EDUCATION', sub: 'DEGREE')), 'grove');
      expect(biomeOf(_m('CAREER', sub: 'JOB')), 'valley');
      expect(biomeOf(_m('ASSET_GOAL', sub: 'GOLD')), 'estate');
      expect(biomeOf(_m('SPORTS_HOBBIES', sub: 'HORSE_RIDING')), 'arena');
      expect(biomeOf(_m('ACHIEVEMENT')), 'citadel');
      expect(biomeOf(_m('CAREER', status: 'WISHLIST')), 'peaks');
    });

    test('a saved position and area win', () {
      final saved = _m('CAREER', realm: {'x': 10, 'y': 20, 'biome': 'arena'});
      expect(biomeOf(saved), 'arena');
      expect(markerPosition(saved, 'arena', 3), (x: 10.0, y: 20.0));
      expect(biomeOf(_m('CAREER', realm: {'x': 1, 'y': 1, 'biome': 'moon'})), 'valley', reason: 'an unknown area is ignored');
    });

    test('markers stay on the map and apart', () {
      for (final b in realmBiomes) {
        for (var n = 0; n < 40; n++) {
          final p = markerPosition(_m('CAREER'), b.id, n);
          expect(p.x >= 20 && p.x <= realmSize.width - 20 && p.y >= 20 && p.y <= realmSize.height - 20, isTrue, reason: 'marker $n of ${b.id}');
        }
      }
      expect(markerPosition(_m('ASSET_GOAL'), 'estate', 0) == markerPosition(_m('ASSET_GOAL'), 'estate', 1), isFalse);
    });
  });
}
