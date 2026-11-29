/// The background shape behind category pictures, the same six as the web app's Settings › Appearance › Category
/// icons (apps/web/src/lib/categoryLook.ts), saved to the account through /api/preferences/category-icons.
/// null means not chosen: rounded squares, as before.
const categoryShapes = ['none', 'circle', 'square', 'rounded', 'squircle', 'hexagon'];
const categoryShapeLabels = {
  'none': 'None',
  'circle': 'Circle',
  'square': 'Square',
  'rounded': 'Rounded square',
  'squircle': 'Squircle',
  'hexagon': 'Hexagon',
};

/// A saved value from the server: anything unknown is "not chosen".
String? toCategoryShape(Object? value) => value is String && categoryShapes.contains(value) ? value : null;

/// The category icon packs (the web app's lib/categoryLook.ts): Classic is the app's own pictures, the others are the
/// open-licence emoji packs from apps/web/scripts/make-category-packs.mjs, bundled under assets/category-packs/.
const categoryPackNames = {
  'classic': 'Classic',
  'fluent-flat': 'Fluent Flat',
  'fluent-color': 'Fluent Color',
  'fluent-high-contrast': 'Fluent High Contrast',
  'fluent-3d': 'Fluent 3D',
  'noto': 'Noto',
  'twemoji': 'Twemoji',
};

/// A saved value from the server: only a pack this app bundles; anything else is Classic (null).
String? toCategoryPack(Object? value) =>
    value is String && value != 'classic' && categoryPackNames.containsKey(value) ? value : null;

/// Which emoji each category picture maps to, and which emoji each pack has (assets/category-packs/manifest.json).
class CategoryPacks {
  static Map<String, String> map = const {};
  static Map<String, Set<String>> available = const {};

  static void read(Map<String, dynamic> manifest) {
    map = (manifest['map'] as Map<String, dynamic>? ?? const {}).map((k, v) => MapEntry(k, v as String));
    available = (manifest['available'] as Map<String, dynamic>? ?? const {})
        .map((k, v) => MapEntry(k, (v as List<dynamic>).cast<String>().toSet()));
  }

  /// The pack's file for a category picture, or null: Classic, a category the pack doesn't draw, or an emoji it lacks.
  static String? assetFor(String? pack, String picture) {
    if (pack == null || pack == 'classic') return null;
    final code = map[picture];
    if (code == null || !(available[pack]?.contains(code) ?? false)) return null;
    // Fluent 3D is raster everywhere; Fluent Color is raster on the phone (its SVGs shade with filters flutter_svg skips).
    return 'assets/category-packs/$pack/$code.${pack == 'fluent-3d' || pack == 'fluent-color' ? 'webp' : 'svg'}';
  }
}
