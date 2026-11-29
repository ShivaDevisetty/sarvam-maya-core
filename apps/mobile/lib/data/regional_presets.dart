import 'dart:convert';

import 'package:flutter/services.dart' show rootBundle;

/// Regional presets (B2): payment-method labels, payment apps and bill names to suggest, chosen by the account's
/// currency. The same file as the web app's apps/web/src/data/regionalPresets.json (check:presets keeps the copies
/// identical). Tracking labels only: nothing is ever paid from the app.
class Region {
  final String code;
  final String name;
  final String? currency;
  final List<String> methods;
  final Map<String, List<String>> apps;
  final List<String> bills;

  const Region({required this.code, required this.name, this.currency, required this.methods, this.apps = const {}, this.bills = const []});

  factory Region.fromJson(Map<String, dynamic> json) => Region(
        code: json['code'] as String,
        name: json['name'] as String,
        currency: json['currency'] as String?,
        methods: [for (final m in json['methods'] as List) m as String],
        apps: {
          for (final e in (json['apps'] as Map<String, dynamic>).entries) e.key: [for (final a in e.value as List) a as String],
        },
        bills: [for (final b in json['bills'] as List) b as String],
      );

  /// The payment apps for [method] in this region ("UPI" in India); none for most methods.
  List<String> appsFor(String? method) => method == null ? const [] : apps[method] ?? const [];
}

class RegionalPresets {
  final List<Region> regions;
  const RegionalPresets(this.regions);

  factory RegionalPresets.parse(String source) {
    final json = jsonDecode(source) as Map<String, dynamic>;
    return RegionalPresets([for (final r in json['regions'] as List) Region.fromJson(r as Map<String, dynamic>)]);
  }

  static Future<RegionalPresets> load() async => RegionalPresets.parse(await rootBundle.loadString('assets/regional_presets.json'));

  /// The region whose currency the account uses; the generic set for any other.
  Region forCurrency(String? currency) =>
      regions.firstWhere((r) => r.currency != null && r.currency == currency, orElse: () => regions.firstWhere((r) => r.code == 'OTHER'));
}
