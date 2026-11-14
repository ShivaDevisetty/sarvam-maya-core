import 'brands.g.dart';

/// Brand suggestions from the app's own list for what someone has typed so far ("sw" → Swiggy), at once and without
/// any network call: the same ranking as the web app's searchBrands (apps/web/src/lib/brandLogos.ts). Names starting
/// with it first, then names with a word starting with it, then (from 4 letters, so "qua" isn't Square Enix but "trip"
/// is MakeMyTrip) names containing it; one per brand, shortest name first, shown under the brand's own name.
List<({String name, String domain})> searchLocalBrands(String query, {int limit = 6}) {
  final q = query.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');
  if (q.runes.length < 2) return const [];
  final best = <String, ({int rank, int len, int order, String name})>{};
  for (var order = 0; order < kBrands.length; order++) {
    final entry = kBrands[order];
    final keys = {entry[0].toLowerCase(), for (final alias in entry.skip(3)) alias.toLowerCase()};
    for (final key in keys) {
      final rank = key.startsWith(q)
          ? 0
          : key.split(_wordBreak).any((w) => w.startsWith(q))
              ? 1
              : q.length >= 4 && key.contains(q)
                  ? 2
                  : -1;
      if (rank < 0) continue;
      final had = best[entry[1]];
      if (had == null || rank < had.rank || (rank == had.rank && key.length < had.len)) {
        best[entry[1]] = (rank: rank, len: key.length, order: order, name: entry[0]);
      }
    }
  }
  final ranked = best.entries.toList()
    ..sort((a, b) {
      final x = a.value, y = b.value;
      if (x.rank != y.rank) return x.rank - y.rank;
      if (x.len != y.len) return x.len - y.len;
      return x.order - y.order;
    });
  return [for (final e in ranked.take(limit)) (name: e.value.name, domain: e.key)];
}

final _wordBreak = RegExp(r"[\s&+.\-']+");
