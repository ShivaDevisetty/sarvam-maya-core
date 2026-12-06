import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../data/category_icons.dart';
import '../data/category_look.dart';
import '../services/api_client.dart';
import '../data/sample.dart';
import '../theme/palettes.dart';
import '../theme/tokens.dart';

/// A category icon: the picture (or emoji) on a tile in a light shade of the category colour (HCT tone 90; tone 30 in
/// dark mode), like the web app's `Chip`. The tile's shape is the account's choice (Settings › Appearance › Category
/// icons, data/category_look.dart), or a rounded square until one is chosen; [shape] draws one shape regardless.
class CategoryTile extends StatelessWidget {
  const CategoryTile({super.key, required this.icon, required this.colour, this.size = 44, this.shape, this.pack});
  final String icon;
  final Color colour;
  final double size;
  final String? shape;

  /// Draw this tile from one pack whatever the setting is ('classic' for the app's own; Settings' pack previews).
  final String? pack;

  @override
  Widget build(BuildContext context) {
    final api = ApiClient.instance;
    return ListenableBuilder(
      listenable: Listenable.merge([api.categoryShape, api.categoryPack]),
      builder: (context, _) => _tile(context, shape ?? api.categoryShape.value, pack ?? api.categoryPack.value),
    );
  }

  Widget _tile(BuildContext context, String? chosen, String? chosenPack) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final inner = size * .6;
    final fill = atTone(colour, dark ? 30 : 90);
    final classic = Image.asset(
      'assets/categories/$icon.png',
      width: inner,
      height: inner,
      excludeFromSemantics: true,
      errorBuilder: (_, __, ___) => SarvixIcon(SIcon.category, size: inner, color: colour),
    );
    final asset = icon.startsWith('emoji:') ? null : CategoryPacks.assetFor(chosenPack, icon);
    final Widget picture = icon.startsWith('emoji:')
        ? Text(icon.substring(6), style: TextStyle(fontSize: inner * .9, height: 1))
        : asset == null
            ? classic
            : asset.endsWith('.svg')
                ? SvgPicture.asset(
                    asset,
                    width: inner,
                    height: inner,
                    excludeFromSemantics: true,
                    placeholderBuilder: (_) => classic,
                    errorBuilder: (_, __, ___) => classic,
                    // Fluent High Contrast is near-black only: drawn in the text colour so it shows in dark mode.
                    colorFilter: chosenPack == 'fluent-high-contrast'
                        ? ColorFilter.mode(Theme.of(context).colorScheme.onSurface, BlendMode.srcIn)
                        : null,
                  )
                : Image.asset(asset, width: inner, height: inner, excludeFromSemantics: true, errorBuilder: (_, __, ___) => classic);
    final ShapeBorder? border = switch (chosen) {
      'none' => null,
      'circle' => const CircleBorder(),
      'square' => const RoundedRectangleBorder(),
      'rounded' => RoundedRectangleBorder(borderRadius: BorderRadius.circular(size * .28)),
      'squircle' => ContinuousRectangleBorder(borderRadius: BorderRadius.circular(size * .9)),
      'hexagon' => const _HexagonBorder(),
      _ => RoundedRectangleBorder(borderRadius: BorderRadius.circular(size * .3)),
    };
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: border == null ? null : ShapeDecoration(color: fill, shape: border),
      child: picture,
    );
  }
}

/// A flat-sided hexagon filling the tile, the same points as the web app's (theme/sarvix.css): the picture is 60% of
/// the tile, so the corners never reach it.
class _HexagonBorder extends ShapeBorder {
  const _HexagonBorder();
  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.zero;
  Path _path(Rect r) => Path()
    ..moveTo(r.left + r.width * .25, r.top + r.height * .03)
    ..lineTo(r.left + r.width * .75, r.top + r.height * .03)
    ..lineTo(r.right, r.top + r.height * .5)
    ..lineTo(r.left + r.width * .75, r.top + r.height * .97)
    ..lineTo(r.left + r.width * .25, r.top + r.height * .97)
    ..lineTo(r.left, r.top + r.height * .5)
    ..close();
  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) => _path(rect);
  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) => _path(rect);
  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {}
  @override
  ShapeBorder scale(double t) => this;
}

/// Each To-Do list's picture and colour (the web app's item looks), in memory like the rest of the prototype. Until one
/// is picked: a category picture named or tagged like the list, else a clipboard, and a colour that follows the name.
final _listLooks = <String, Category>{};
Category listLook(String name) => _listLooks.putIfAbsent(name, () {
  final lower = name.toLowerCase();
  final picture = categoryIcons.where((i) => i.$1 == lower || i.$2.contains(lower)).firstOrNull?.$1 ?? 'clipboard';
  var hash = 0;
  for (final unit in lower.codeUnits) {
    hash = (hash * 31 + unit) & 0x7fffffff;
  }
  return Category(name, picture, categoryColours[hash % categoryColours.length].toARGB32());
});

final _bundled = {for (final (name, _) in categoryIcons) name};

/// The picture to draw for a record's [icon] (a category from the site): the icon itself when this app bundles it or
/// it's an emoji, else one found from [name] like [listLook], so a picture name the phone doesn't have never shows as
/// a generic glyph.
String pictureFor(String? icon, String name) =>
    icon != null && (icon.startsWith('emoji:') || _bundled.contains(icon)) ? icon : listLook(name).icon;

/// Sarvix's add/edit category page as a bottom sheet: the icon beside a big name field (tap it to pick a picture or
/// type an emoji), Sarvix's colours and a full-width save button. Returns true when saved. With [nameEditable] false
/// only the picture and colour change (a list's look).
Future<bool?> editCategory(BuildContext context, Category category, {String title = 'Edit category', bool nameEditable = true}) =>
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: context.colors.bg,
      builder: (_) => _CategorySheet(category: category, title: title, nameEditable: nameEditable),
    );

class _CategorySheet extends StatefulWidget {
  const _CategorySheet({required this.category, required this.title, required this.nameEditable});
  final Category category;
  final String title;
  final bool nameEditable;

  @override
  State<_CategorySheet> createState() => _CategorySheetState();
}

class _CategorySheetState extends State<_CategorySheet> {
  late final _name = TextEditingController(text: widget.category.name);
  late String _icon = widget.category.icon;
  late int _colour = widget.category.colour;
  bool _picking = false;
  String _query = '';
  final _emoji = TextEditingController();

  @override
  void dispose() {
    _name.dispose();
    _emoji.dispose();
    super.dispose();
  }

  void _save() {
    if (_name.text.trim().isEmpty) return;
    widget.category
      ..name = _name.text.trim()
      ..icon = _icon
      ..colour = _colour;
    Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    final q = _query.trim().toLowerCase();
    final names = [
      for (final (name, tags) in categoryIcons)
        if (q.isEmpty || name.contains(q) || tags.any((x) => x.contains(q))) name,
    ];
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(_picking ? 'Choose icon' : widget.title, style: t.titleLarge),
          const SizedBox(height: 16),
          if (_picking) ...[
            TextField(
              autofocus: true,
              decoration: const InputDecoration(hintText: 'Search pictures'),
              onChanged: (v) => setState(() => _query = v),
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 300,
              child: GridView.builder(
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 64, mainAxisSpacing: 8, crossAxisSpacing: 8),
                itemCount: names.length,
                itemBuilder: (_, i) => Semantics(
                  button: true,
                  label: names[i],
                  child: InkWell(
                    borderRadius: BorderRadius.circular(Radii.chip),
                    onTap: () => setState(() {
                      _icon = names[i];
                      _picking = false;
                    }),
                    child: Ink(
                      decoration: BoxDecoration(
                        color: _icon == names[i] ? c.container : c.surface2,
                        borderRadius: BorderRadius.circular(Radii.chip),
                      ),
                      child: Center(child: Image.asset('assets/categories/${names[i]}.png', width: 34, height: 34)),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(controller: _emoji, maxLength: 16, decoration: const InputDecoration(hintText: 'Or type one emoji', counterText: '')),
                ),
                const SizedBox(width: 10),
                FilledButton(
                  onPressed: () {
                    final e = _emoji.text.trim();
                    // ponytail: any non-ASCII text counts as an emoji here; the web API checks it properly.
                    if (e.isEmpty || e.codeUnits.every((u) => u < 128)) return;
                    setState(() {
                      _icon = 'emoji:$e';
                      _picking = false;
                    });
                  },
                  child: const Text('Use emoji'),
                ),
              ],
            ),
          ] else ...[
            Row(
              children: [
                Semantics(
                  button: true,
                  label: 'Choose icon',
                  child: GestureDetector(
                    onTap: () => setState(() => _picking = true),
                    child: CategoryTile(icon: _icon, colour: Color(_colour), size: 72),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: widget.nameEditable
                      ? TextField(
                          controller: _name,
                          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
                          decoration: const InputDecoration(hintText: 'Name'),
                        )
                      : Text(widget.category.name, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
                ),
              ],
            ),
            const SizedBox(height: 18),
            Text('Colour', style: t.labelSmall),
            const SizedBox(height: 8),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final colour in categoryColours)
                  Semantics(
                    button: true,
                    selected: colour.toARGB32() == _colour,
                    label: 'Colour ${colour.toARGB32().toRadixString(16).substring(2).toUpperCase()}',
                    child: GestureDetector(
                      onTap: () => setState(() => _colour = colour.toARGB32()),
                      child: Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          color: colour,
                          shape: BoxShape.circle,
                          border: Border.all(color: colour.toARGB32() == _colour ? c.text : Colors.transparent, width: 3),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 22),
            SizedBox(width: double.infinity, child: FilledButton(onPressed: _save, child: const Text('Save changes'))),
          ],
        ],
      ),
    );
  }
}
