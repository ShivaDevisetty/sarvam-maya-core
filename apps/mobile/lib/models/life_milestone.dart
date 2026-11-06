import 'dart:math' as math;

/// One chapter of My Journey, as /api/profile/journey sends it. Categories, kinds, metrics and the progress rules
/// mirror the web app's apps/web/src/lib/journey.ts; keep them in step.
class LifeMilestone {
  const LifeMilestone({
    required this.id,
    required this.title,
    required this.category,
    this.subCategory,
    required this.year,
    this.status = 'COMPLETED',
    this.institutionOrOrg,
    this.location,
    this.description = '',
    this.metrics = const {},
    this.skillsOrTags = const [],
    this.driveFileId,
    this.driveFileName,
    this.sortOrder = 0,
    this.realm,
  });

  final String id;
  final String title;
  final String category;
  final String? subCategory;
  final String year;
  final String status;
  final String? institutionOrOrg;
  final String? location;
  final String description;
  final Map<String, Object> metrics;
  final List<String> skillsOrTags;
  final String? driveFileId;
  final String? driveFileName;
  final int sortOrder;

  /// A position saved on the Living Realm map ({x, y, biome}), or null to place it by category.
  final ({double x, double y, String biome})? realm;

  factory LifeMilestone.fromJson(Map<String, dynamic> json) => LifeMilestone(
        id: json['id'] as String,
        title: json['title'] as String? ?? '',
        category: json['category'] as String? ?? 'ACHIEVEMENT',
        subCategory: json['subCategory'] as String?,
        year: json['year'] as String? ?? '',
        status: json['status'] as String? ?? 'COMPLETED',
        institutionOrOrg: json['institutionOrOrg'] as String?,
        location: json['location'] as String?,
        description: json['description'] as String? ?? '',
        metrics: {
          for (final e in ((json['metrics'] as Map?) ?? const {}).entries)
            if (e.value is num || e.value is String) e.key as String: e.value as Object,
        },
        skillsOrTags: [for (final t in (json['skillsOrTags'] as List?) ?? const []) t.toString()],
        driveFileId: json['driveFileId'] as String?,
        driveFileName: json['driveFileName'] as String?,
        sortOrder: (json['sortOrder'] as num?)?.toInt() ?? 0,
        realm: switch (json['realmCoordinates']) {
          {'x': final num x, 'y': final num y} && final Map r => (x: x.toDouble(), y: y.toDouble(), biome: '${r['biome'] ?? ''}'),
          _ => null,
        },
      );

  /// What POST /api/profile/journey takes (files are attached on the web app).
  Map<String, dynamic> toJson() => {
        'title': title,
        'category': category,
        'subCategory': subCategory,
        'year': year,
        'status': status,
        'institutionOrOrg': institutionOrOrg,
        'location': location,
        'description': description,
        'metrics': metrics.isEmpty ? null : metrics,
        'skillsOrTags': skillsOrTags,
        'sortOrder': sortOrder,
      };

  /// The [current, target] metric pair a progress bar is drawn from, per kind (null: no bar).
  static const progressKeys = {
    'GOLD': ('currentGrams', 'targetGrams'),
    'HOME': ('stage', 'totalStages'),
    'CAR': ('saved', 'target'),
    'SAVINGS': ('saved', 'target'),
    'OTHER_ASSET': ('saved', 'target'),
  };

  /// How far a goal has come, or null when it has no target yet.
  ({double current, double target, double ratio})? get progress {
    final keys = progressKeys[subCategory];
    if (keys == null) return null;
    final current = _number(metrics[keys.$1]) ?? 0;
    final target = _number(metrics[keys.$2]);
    if (target == null || target <= 0) return null;
    return (current: current, target: target, ratio: (current / target).clamp(0.0, 1.0));
  }

  /// The first year it covers ("2016-2020" → 2016, "2030+" → 2030), for ordering.
  int get startYear => int.tryParse(RegExp(r'\d{4}').firstMatch(year)?.group(0) ?? '') ?? 9999;

  static double? _number(Object? v) => v is num ? v.toDouble() : double.tryParse('$v');
}

/// The categories and the kinds each holds, with the labels the app shows.
const journeyCategories = <String, (String, List<(String, String)>)>{
  'EDUCATION': ('Education', [('SCHOOL', 'School'), ('DEGREE', 'Degree'), ('CERTIFICATION', 'Certification'), ('COURSE', 'Course')]),
  'CAREER': ('Career', [('JOB', 'Job'), ('PROMOTION', 'Promotion'), ('PROJECT', 'Project'), ('BUSINESS', 'Business')]),
  'ASSET_GOAL': ('Home, car & gold', [('HOME', 'Dream home'), ('CAR', 'Car'), ('GOLD', 'Gold'), ('SAVINGS', 'Savings'), ('OTHER_ASSET', 'Other asset')]),
  'SPORTS_HOBBIES': ('Sports & hobbies', [('HORSE_RIDING', 'Horse riding'), ('RUNNING', 'Running'), ('HIKING', 'Hiking'), ('SPORT', 'Sport'), ('HOBBY', 'Hobby')]),
  'ACHIEVEMENT': ('Achievement', [('AWARD', 'Award'), ('MILESTONE', 'Milestone'), ('PERSONAL', 'Personal')]),
  'FUTURE_HORIZON': ('Future horizon', [('GOAL', 'Goal'), ('DREAM', 'Dream')]),
};

const journeyStatuses = [('COMPLETED', 'Completed'), ('IN_PROGRESS', 'In progress'), ('HORIZON', 'On the horizon'), ('WISHLIST', 'Wishlist')];

/// The phone's filter: a few wide groups instead of the web's six tabs.
enum JourneyFilter {
  all('All'),
  career('Career & School'),
  assets('Home & Assets'),
  life('Sports & Life'),
  horizons('Horizons');

  const JourneyFilter(this.label);
  final String label;

  bool matches(LifeMilestone m) => switch (this) {
        JourneyFilter.all => true,
        JourneyFilter.career => m.category == 'EDUCATION' || m.category == 'CAREER' || m.category == 'ACHIEVEMENT',
        JourneyFilter.assets => m.category == 'ASSET_GOAL',
        JourneyFilter.life => m.category == 'SPORTS_HOBBIES',
        JourneyFilter.horizons => m.category == 'FUTURE_HORIZON' || m.status == 'HORIZON' || m.status == 'WISHLIST',
      };
}

/// The Living Realm: one 1000 x 600 map, seven areas along a winding path from first school to the far future. The
/// web app draws the same layout (apps/web/src/lib/journey.ts, BIOMES); keep them in step.
const realmSize = (width: 1000.0, height: 600.0);

class RealmBiome {
  const RealmBiome(this.id, this.name, this.blurb, this.x, this.y);
  final String id, name, blurb;
  final double x, y;
}

const realmBiomes = [
  RealmBiome('meadows', 'Childhood Meadows', 'First school and family roots', 120, 470),
  RealmBiome('grove', 'Academy Grove', 'School, college and every degree', 270, 320),
  RealmBiome('arena', 'Gallop Arena & Highlands', 'Horse riding, running, hiking and hobbies', 400, 140),
  RealmBiome('valley', 'Innovation Valley', 'Jobs, projects and the work you lead', 500, 440),
  RealmBiome('citadel', 'The Sarvix Citadel', 'Where you stand today: awards and achievements', 630, 270),
  RealmBiome('estate', 'The Estate', 'Dream home, cars, gold and savings', 800, 450),
  RealmBiome('peaks', 'Celestial Peaks', 'Horizons for the next 1, 3 and 10 years', 860, 120),
];

/// Which area a milestone lives in: its saved area first, else by status and category.
String biomeOf(LifeMilestone m) {
  final saved = m.realm?.biome;
  if (saved != null && realmBiomes.any((b) => b.id == saved)) return saved;
  if (m.category == 'FUTURE_HORIZON' || m.status == 'HORIZON' || m.status == 'WISHLIST') return 'peaks';
  return switch (m.category) {
    'EDUCATION' => m.subCategory == 'SCHOOL' ? 'meadows' : 'grove',
    'CAREER' => 'valley',
    'ASSET_GOAL' => 'estate',
    'SPORTS_HOBBIES' => 'arena',
    _ => 'citadel',
  };
}

/// Where the n-th marker of an area sits: a saved position, else a small spiral around the area, kept on the map.
({double x, double y}) markerPosition(LifeMilestone m, String biome, int n) {
  final saved = m.realm;
  if (saved != null) return (x: saved.x, y: saved.y);
  final b = realmBiomes.firstWhere((a) => a.id == biome);
  final angle = n * 2.4, r = 46 + 14 * (n ~/ 5);
  double clamp(double v, double max) => v.roundToDouble().clamp(20, max - 20);
  return (x: clamp(b.x + math.cos(angle) * r, realmSize.width), y: clamp(b.y + 30 + math.sin(angle) * r * 0.6, realmSize.height));
}