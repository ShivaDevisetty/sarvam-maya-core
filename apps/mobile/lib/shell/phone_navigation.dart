import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/shortcuts.dart';
import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/duo_icon.dart';

/// Phones (docs/mobile-ui/README.md, ADR 0029, the same rules as the web app's lib/mobileNav.ts and
/// lib/destinations.ts, compared by its check:destinations): a floating capsule with Home · Notes · Cashflow · Vault ·
/// Menu on those four pages. Menu opens the full-screen grid of the eight modules; ☰ or a swipe right from the left
/// edge opens the drawer of Search, Favorites, Recent and the account; a module and Settings open full screen.
const kPrimary = ['Home', 'Notes', 'Cashflow', 'Vault'];
const kModules = ['To-Do', 'Calendar', 'Fitness', 'My Journey', 'Wealth', 'Travel', 'Files', 'My IDs'];

/// Each place's web route (lib/destinations.ts): what Favorites and Recent store, so both apps share them.
const kRoutes = {
  'Home': '/dashboard', 'Notes': '/notes', 'Cashflow': '/budget', 'Vault': '/vault', 'To-Do': '/tasks', 'Calendar': '/calendar',
  'Fitness': '/fitness', 'My Journey': '/profile/journey', 'Wealth': '/banking', 'Travel': '/trips', 'Files': '/files', 'My IDs': '/identity',
};

/// The second line under each tile in the Menu grid (the web's blurb).
const kBlurbs = {
  'To-Do': 'Tasks & plans', 'Calendar': 'Events & reminders', 'Fitness': 'Measurements & goals', 'My Journey': 'Life milestones',
  'Wealth': 'Accounts & net worth', 'Travel': 'Trips & places', 'Files': 'Your Google Drive', 'My IDs': 'Documents & expiry',
};

/// The place a saved route belongs to (its page, ignoring a tab or section), or null.
String? labelForRoute(String route) {
  final path = route.split('?').first;
  for (final e in kRoutes.entries) {
    if (path == e.value || path.startsWith('${e.value}/')) return e.key;
  }
  return null;
}

/// The Menu mark: a diamond, a triangle, a circle and a square in a 2 by 2 grid (the web's MuseMark).
class MuseMenuIcon extends StatelessWidget {
  const MuseMenuIcon({super.key, required this.color, this.size = 24});
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _MusePainter(color));
}

class _MusePainter extends CustomPainter {
  const _MusePainter(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(Path()..moveTo(7, 2.5)..lineTo(11, 6.5)..lineTo(7, 10.5)..lineTo(3, 6.5)..close(), p);
    canvas.drawPath(Path()..moveTo(17, 3)..lineTo(21, 10)..lineTo(13, 10)..close(), p);
    canvas.drawCircle(const Offset(7, 17), 3.6, p);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(13.4, 13.4, 7.2, 7.2), const Radius.circular(1.2)), p);
  }

  @override
  bool shouldRepaint(_MusePainter old) => old.color != color;
}

/// One capsule entry: the module's label, its Two-colour icon name, and whether it's the open page.
class CapsuleItem {
  const CapsuleItem(this.label, this.icon, {required this.selected});
  final String label;
  final String icon;
  final bool selected;
}

/// The floating capsule above the home indicator. [items] are the primary pages this account may open.
class PhoneCapsule extends StatelessWidget {
  const PhoneCapsule({super.key, required this.items, required this.onSelect, required this.onMenu, required this.menuOpen});
  final List<CapsuleItem> items;
  final ValueChanged<String> onSelect;
  final VoidCallback onMenu;
  final bool menuOpen;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12),
        // heightFactor 1: Scaffold's bottom slot is loosely constrained, and a plain Center would fill the screen.
        child: Align(
          heightFactor: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 448),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: c.navBg,
                border: Border.all(color: c.line),
                borderRadius: BorderRadius.circular(Radii.pill),
                boxShadow: c.cardShadow,
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Row(children: [
                  for (final item in items)
                    Expanded(
                      child: _CapsuleButton(
                        label: item.label,
                        selected: item.selected && !menuOpen,
                        icon: DuoIcon(item.icon, accent: c.accent, selected: item.selected && !menuOpen),
                        onTap: () => onSelect(item.label),
                      ),
                    ),
                  Expanded(
                    child: _CapsuleButton(
                      label: 'Menu',
                      semantics: 'Menu: more modules',
                      selected: menuOpen,
                      // O17: the Menu mark turns into a close mark while the grid is open, and back; still under reduced
                      // motion. The label stays "Menu"; the button's action is the same toggle.
                      icon: AnimatedSwitcher(
                        duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : Motion.icon,
                        switchInCurve: Motion.ease,
                        switchOutCurve: Motion.ease,
                        transitionBuilder: (child, a) => FadeTransition(opacity: a, child: RotationTransition(turns: Tween(begin: -.125, end: 0.0).animate(a), child: child)),
                        child: menuOpen
                            ? Icon(Icons.close_rounded, key: const ValueKey('close'), size: 24, color: c.onContainer)
                            : MuseMenuIcon(key: const ValueKey('menu'), color: c.text),
                      ),
                      onTap: onMenu,
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CapsuleButton extends StatelessWidget {
  const _CapsuleButton({required this.label, required this.icon, required this.selected, required this.onTap, this.semantics});
  final String label;
  final Widget icon;
  final bool selected;
  final VoidCallback onTap;
  final String? semantics;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Semantics(
      button: true,
      selected: selected,
      label: semantics ?? label,
      excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(Radii.pill),
        onTap: onTap,
        child: SizedBox(
          height: 64,
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            AnimatedContainer(
              duration: Motion.fast,
              curve: Motion.ease,
              width: 52,
              height: 30,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected ? c.navIndicator : Colors.transparent,
                borderRadius: BorderRadius.circular(Radii.pill),
              ),
              child: icon,
            ),
            const SizedBox(height: 3),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, color: c.text, fontWeight: selected ? FontWeight.w600 : FontWeight.w400),
            ),
          ]),
        ),
      ),
    );
  }
}

/// Hold to peek (ADR 0029, P06, I11, I12, O25): a long press on a Menu tile shows what it is and the few things to do
/// with it, as an action sheet. A tap still opens it; the same actions are on the page itself (☆), so nothing lives
/// only behind the long press.
Future<void> showPeek(BuildContext context, ({String label, String icon}) item, VoidCallback onOpen) {
  HapticFeedback.selectionClick();
  final c = context.colors;
  final route = kRoutes[item.label];
  final api = ApiClient.instance;
  final messenger = ScaffoldMessenger.of(context);
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    backgroundColor: c.surface,
    builder: (sheet) => SafeArea(
      child: SingleChildScrollView( // large text: a sheet is capped at 9/16 of the screen, so its content scrolls
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Container(
              width: 56, height: 56,
              decoration: BoxDecoration(color: c.container, borderRadius: BorderRadius.circular(18)),
              child: Center(child: DuoIcon(item.icon, accent: c.accent)),
            ),
            const SizedBox(width: 14),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(item.label, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600, color: c.text)),
              Text(kBlurbs[item.label] ?? '', style: TextStyle(color: c.muted)),
            ])),
          ]),
          const SizedBox(height: 12),
          ListTile(
            leading: Icon(Icons.open_in_full_rounded, color: c.text),
            title: Text('Open', style: TextStyle(color: c.text)),
            onTap: () { Navigator.pop(sheet); onOpen(); },
          ),
          if (route != null)
            ValueListenableBuilder<ShortcutLists>(
              valueListenable: api.shortcuts,
              builder: (_, lists, __) {
                final on = lists.favorites.any((f) => f.route == route);
                return ListTile(
                  leading: Icon(on ? Icons.star_rounded : Icons.star_outline_rounded, color: on ? c.accent : c.text),
                  title: Text(on ? 'Remove from favorites' : 'Add to favorites', style: TextStyle(color: c.text)),
                  onTap: () async {
                    Navigator.pop(sheet);
                    final r = await api.toggleFavorite(PageShortcut(route, item.label));
                    if (r == 'full') messenger.showSnackBar(const SnackBar(content: Text('Favorites holds 12 pages. Remove one first.')));
                    if (r == 'failed') messenger.showSnackBar(const SnackBar(content: Text("Couldn't save. Check the connection.")));
                  },
                );
              },
            ),
        ]),
      ),
    ),
  );
}

/// The Menu tab's full-screen grid (ADR 0029, U05, U06): the eight modules this account may open, two to a row, each
/// tile the whole target. Tiles rise in turn (35 ms apart), or simply appear under reduced motion. A tile gives under
/// the finger (M04), and a long press peeks at it (showPeek).
class MenuGrid extends StatelessWidget {
  const MenuGrid({super.key, required this.items, required this.onSelect, required this.onClose, this.onOpenFrom});
  final List<({String label, String icon})> items;
  final ValueChanged<String> onSelect;
  final VoidCallback onClose;

  /// O16: where the tapped tile sits inside the grid, so the module can grow out of it. Falls back to [onSelect].
  final void Function(String label, Rect tile)? onOpenFrom;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final tints = [c.tintMint, c.tintPink, c.tintSky, c.tintYellow, c.tintPeach];
    return Semantics(
      label: 'Menu',
      explicitChildNodes: true,
      child: ColoredBox(
        color: c.bg,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 120), children: [
          Row(children: [
            Expanded(child: Text('Menu', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w600, color: c.text))),
            IconButton(tooltip: 'Close the menu', icon: Icon(Icons.close_rounded, color: c.text), onPressed: onClose),
          ]),
          Padding(padding: const EdgeInsets.only(bottom: 12), child: Text('Explore more of SARVIX', style: TextStyle(color: c.muted))),
          // Two tiles a row; each tile is as tall as its words need (at least 124), so large text never cuts a name or
          // its second line.
          LayoutBuilder(builder: (context, box) => Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              for (final (i, item) in items.indexed)
                SizedBox(width: (box.maxWidth - 12) / 2, child: ConstrainedBox(constraints: const BoxConstraints(minHeight: 124), child: PressScale(child: Material(
                    color: c.surface,
                    shadowColor: c.shadow,
                    elevation: 2,
                    borderRadius: BorderRadius.circular(Radii.card),
                    child: Builder(builder: (tileContext) => InkWell(
                      borderRadius: BorderRadius.circular(Radii.card),
                      onTap: () {
                        final grid = context.findRenderObject(), tile = tileContext.findRenderObject();
                        if (onOpenFrom != null && grid is RenderBox && tile is RenderBox && tile.hasSize) {
                          onOpenFrom!(item.label, tile.localToGlobal(Offset.zero, ancestor: grid) & tile.size);
                        } else {
                          onSelect(item.label);
                        }
                      },
                      onLongPress: () => showPeek(context, item, () => onSelect(item.label)),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(mainAxisSize: MainAxisSize.min, children: [
                          Container(
                            width: 48, height: 48,
                            decoration: BoxDecoration(color: tints[i % tints.length], borderRadius: BorderRadius.circular(16)),
                            child: Center(child: DuoIcon(item.icon, accent: c.accent)),
                          ),
                          const SizedBox(height: 8),
                          Text(item.label, textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w600, color: c.text)),
                          Text(kBlurbs[item.label] ?? '', textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: c.muted)),
                        ]),
                      ),
                    )),
                  )))),
            ],
          )),
        ]),
      ),
    );
  }
}

/// The left drawer (ADR 0029, U07, U22): Search over the places this account may open, Favorites and Recent from the
/// server (pages only, already filtered by the account's role there), then Settings, Help and Sign out. Modules live
/// in the Menu grid, so nothing here repeats them. Scaffold opens it from ☰ or an edge swipe, and closes it on Back, a
/// tap outside or a swipe left.
class ShortcutsDrawer extends StatefulWidget {
  const ShortcutsDrawer({super.key, required this.places, required this.onSelect, required this.onAccount, required this.onSignOut});
  final List<({String label, String icon})> places;
  final ValueChanged<String> onSelect;
  final VoidCallback onAccount;
  final VoidCallback onSignOut;

  @override
  State<ShortcutsDrawer> createState() => _ShortcutsDrawerState();
}

class _ShortcutsDrawerState extends State<ShortcutsDrawer> {
  String _query = '';

  @override
  void initState() {
    super.initState();
    ApiClient.instance.loadShortcuts();
  }

  void _go(String label) {
    Scaffold.of(context).closeDrawer();
    widget.onSelect(label);
  }

  Future<void> _openWeb(String route) async {
    Scaffold.of(context).closeDrawer();
    await openOnWeb(context, route, 'that page');
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final api = ApiClient.instance;
    final email = api.account.value?.email ?? '';
    Widget heading(String text, [Widget? trailing]) => Padding(
          padding: const EdgeInsets.fromLTRB(14, 16, 6, 4),
          child: Row(children: [
            Expanded(child: Text(text.toUpperCase(), style: TextStyle(fontSize: 12, letterSpacing: 1.2, fontWeight: FontWeight.w600, color: c.muted))),
            if (trailing != null) trailing,
          ]),
        );
    Widget tile(IconData icon, String label, VoidCallback onTap, {Color? color}) => ListTile(
          minTileHeight: 48,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.pill)),
          leading: Icon(icon, color: color ?? c.text),
          title: Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: color ?? c.text)),
          onTap: onTap,
        );
    // A saved page this app has a screen for opens here; any other (a Settings section, a tab) opens on the web.
    void open(String route) {
      final label = labelForRoute(route);
      if (label != null && !route.contains('?') && widget.places.any((p) => p.label == label)) {
        _go(label);
      } else {
        _openWeb(route);
      }
    }

    final matches = _query.isEmpty ? const <({String label, String icon})>[] : widget.places.where((p) => p.label.toLowerCase().contains(_query.toLowerCase())).toList();
    return Drawer(
      backgroundColor: c.surface,
      width: (MediaQuery.sizeOf(context).width - 48).clamp(260.0, 340.0),
      child: SafeArea(
        child: ValueListenableBuilder(
          valueListenable: api.shortcuts,
          builder: (context, lists, _) => ListView(padding: const EdgeInsets.symmetric(horizontal: 10), children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 12, 0, 8),
              child: Row(children: [
                CircleAvatar(radius: 24, backgroundColor: c.container, child: Text(email.isEmpty ? '?' : email[0].toUpperCase(), style: TextStyle(color: c.onContainer, fontWeight: FontWeight.w600))),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(email.isEmpty ? 'SARVIX CORE' : email, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w600, color: c.text)),
                    TextButton(style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(0, 36)), onPressed: () { Scaffold.of(context).closeDrawer(); widget.onAccount(); }, child: Text('View account', style: TextStyle(color: c.accent))),
                  ]),
                ),
                IconButton(tooltip: 'Close menu', icon: Icon(Icons.close_rounded, color: c.text), onPressed: () => Scaffold.of(context).closeDrawer()),
              ]),
            ),
            TextField(
              decoration: InputDecoration(hintText: 'Search', prefixIcon: const Icon(Icons.search_rounded), filled: true, fillColor: c.surface2, border: OutlineInputBorder(borderRadius: BorderRadius.circular(Radii.pill), borderSide: BorderSide.none)),
              onChanged: (v) => setState(() => _query = v.trim()),
            ),
            for (final p in matches) tile(Icons.arrow_forward_rounded, p.label, () => _go(p.label)),
            if (_query.isNotEmpty && matches.isEmpty) Padding(padding: const EdgeInsets.all(14), child: Text('Nothing here by that name.', style: TextStyle(color: c.muted))),
            heading('Favorites'),
            if (lists.favorites.isEmpty)
              Padding(padding: const EdgeInsets.fromLTRB(14, 4, 14, 4), child: Text('Tap ☆ at the top of a page to keep it here.', style: TextStyle(color: c.muted)))
            else
              // O27, O23, O28: drag a favorite by its handle to reorder (only the order the server confirms stays), or
              // swipe it away to remove it; screen readers get Move up and Move down from the list itself.
              ReorderableListView(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                buildDefaultDragHandles: false,
                onReorderItem: (from, to) {
                  final list = [...lists.favorites];
                  list.insert(to, list.removeAt(from));
                  api.reorderFavorites(list).then((ok) {
                    if (!ok && context.mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text("Couldn't save the new order. Check the connection.")));
                  });
                },
                children: [
                  for (final (i, f) in lists.favorites.indexed)
                    Dismissible(
                      key: ValueKey('fav-${f.route}'),
                      direction: DismissDirection.endToStart,
                      // The To-Do swipe's style: a tinted background and an icon (contrast holds in both themes).
                      background: Container(
                        alignment: AlignmentDirectional.centerEnd,
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        decoration: BoxDecoration(color: AppColors.danger.withValues(alpha: .16), borderRadius: BorderRadius.circular(Radii.pill)),
                        child: const Icon(Icons.delete_outline_rounded, color: AppColors.danger, semanticLabel: 'Remove'),
                      ),
                      onDismissed: (_) => api.toggleFavorite(f).then((r) {
                        if (r == 'failed' && context.mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text("Couldn't remove that. Check the connection.")));
                      }),
                      child: ListTile(
                        minTileHeight: 48,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.pill)),
                        leading: Icon(Icons.star_rounded, color: c.text),
                        title: Text(f.label, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: c.text)),
                        trailing: ReorderableDragStartListener(index: i, child: Tooltip(message: 'Drag to reorder', child: Icon(Icons.drag_indicator_rounded, color: c.muted))),
                        onTap: () => open(f.route),
                      ),
                    ),
                ],
              ),
            heading('Recent', lists.recents.isEmpty ? null : TextButton(onPressed: api.clearRecents, child: const Text('Clear'))),
            if (lists.recents.isEmpty)
              Padding(padding: const EdgeInsets.fromLTRB(14, 4, 14, 4), child: Text('Pages you open show up here.', style: TextStyle(color: c.muted)))
            else
              for (final r in lists.recents) tile(Icons.history_rounded, r.label, () => open(r.route)),
            Divider(color: c.line, height: 24),
            tile(Icons.settings_rounded, (api.account.value?.isAdmin ?? false) ? 'Settings' : 'Account', () { Scaffold.of(context).closeDrawer(); widget.onAccount(); }),
            tile(Icons.help_outline_rounded, 'Help & Support', () => _openWeb((api.account.value?.isAdmin ?? false) ? '/settings?section=contact' : '/account?section=help')),
            tile(Icons.logout_rounded, 'Sign out', widget.onSignOut, color: AppColors.danger),
            const SizedBox(height: 16),
          ]),
        ),
      ),
    );
  }
}

/// Opens a page of the web app in the browser, where the account signs in (and the Vault unlocks) as usual: the
/// app's session isn't shared with it, and nothing is shown inside the app.
Future<void> openOnWeb(BuildContext context, String path, String what) async {
  final uri = Uri.parse(ApiClient.instance.baseUrl).resolve(path);
  final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
  if (!ok && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text("Couldn't open $what.")));
  }
}

/// A module the phone app doesn't have yet (Notes, Vault, Calendar, Fitness, Travel): said plainly, with a button to
/// open it on the web. No sample data and no web view.
class WebModuleScreen extends StatelessWidget {
  const WebModuleScreen({super.key, required this.label, required this.icon, required this.path});
  final String label;
  final String icon;
  final String path;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 72,
              height: 72,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: c.container, borderRadius: BorderRadius.circular(Radii.card)),
              child: DuoIcon(icon, accent: c.accent, selected: true, size: 34),
            ),
            const SizedBox(height: 18),
            Text(label, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, color: c.text)),
            const SizedBox(height: 8),
            Text(
              "$label isn't in the phone app yet. Open it on the web: you sign in there as usual, and nothing from it is kept on this phone.",
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 15, height: 1.4, color: c.muted),
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: () => openOnWeb(context, path, label),
              icon: const Icon(Icons.open_in_new_rounded, size: 18),
              label: Text('Open $label on the web'),
            ),
          ]),
        ),
      ),
    );
  }
}

/// The account's photo spot at the top right of every phone page: the email's first letter (the app knows the
/// account's email and role, not its photo). Opens Settings (screens/settings).
class AccountButton extends StatelessWidget {
  const AccountButton({super.key, required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final email = ApiClient.instance.account.value?.email ?? '';
    final initial = email.isEmpty ? '?' : email.characters.first.toUpperCase();
    return Semantics(
      button: true,
      label: email.isEmpty ? 'Account' : 'Account: $email',
      excludeSemantics: true,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Container(
          width: 44,
          height: 44,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: c.container, shape: BoxShape.circle),
          child: Text(initial, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: c.onContainer)),
        ),
      ),
    );
  }
}

/// Cards that open (ADR 0029, P06, O16): a module opened from the Menu grid grows out of the tile that was tapped. The
/// page is laid out at full size from the start and shown through a window that grows from the tile's bounds (and
/// rounded corners) to the whole area over Motion.shared, so nothing inside it reflows. Under reduced motion it's
/// simply there.
class GrowFrom extends StatefulWidget {
  const GrowFrom({super.key, required this.from, required this.child});
  final Rect from;
  final Widget child;
  @override
  State<GrowFrom> createState() => _GrowFromState();
}

class _GrowFromState extends State<GrowFrom> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: Motion.shared);
  late final _t = CurvedAnimation(parent: _c, curve: Motion.ease);
  late final _fade = CurvedAnimation(parent: _c, curve: const Interval(0, .5)); // on the compositor, not a layer per frame

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _c.value = 1;
    } else if (!_c.isAnimating && _c.value == 0) {
      _c.forward();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, box) => AnimatedBuilder(
          animation: _t,
          child: widget.child,
          builder: (context, child) {
            final t = _t.value;
            if (t >= 1) return child!;
            final full = Offset.zero & box.biggest;
            return ClipRRect(
              clipper: _WindowClip(Rect.lerp(widget.from, full, t)!, Radius.circular(Radii.card * (1 - t))),
              child: FadeTransition(opacity: _fade, child: child),
            );
          },
        ),
      );
}

class _WindowClip extends CustomClipper<RRect> {
  _WindowClip(this.rect, this.radius);
  final Rect rect;
  final Radius radius;
  @override
  RRect getClip(Size size) => RRect.fromRectAndRadius(rect, radius);
  @override
  bool shouldReclip(_WindowClip old) => old.rect != rect || old.radius != radius;
}
