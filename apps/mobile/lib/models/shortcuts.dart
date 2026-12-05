/// A favorite or recent page (ADR 0029, the web app's lib/shortcuts.ts): a web route and its name, never a record.
class PageShortcut {
  const PageShortcut(this.route, this.label);
  final String route;
  final String label;

  Map<String, String> toJson() => {'route': route, 'label': label};
  static PageShortcut? fromJson(Object? v) {
    if (v is! Map) return null;
    final route = v['route'], label = v['label'];
    return route is String && label is String ? PageShortcut(route, label) : null;
  }
}

/// This account's lists as the server sent them: cleaned and filtered by the account's role there.
class ShortcutLists {
  const ShortcutLists({this.favorites = const [], this.recents = const []});
  final List<PageShortcut> favorites;
  final List<PageShortcut> recents;

  static ShortcutLists fromJson(Object? v) {
    List<PageShortcut> list(Object? items) => items is List ? items.map(PageShortcut.fromJson).whereType<PageShortcut>().toList() : const [];
    return v is Map ? ShortcutLists(favorites: list(v['favorites']), recents: list(v['recents'])) : const ShortcutLists();
  }
}
