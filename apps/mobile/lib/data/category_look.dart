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
