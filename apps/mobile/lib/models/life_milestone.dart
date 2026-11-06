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
