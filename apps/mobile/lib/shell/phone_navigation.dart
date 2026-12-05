import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_client.dart';
import '../theme/tokens.dart';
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
                      icon: MuseMenuIcon(color: menuOpen ? c.onContainer : c.text),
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

/// The Menu tab's full-screen grid (ADR 0029, U05, U06): the eight modules this account may open, two to a row, each
/// tile the whole target. Tiles rise in turn (35 ms apart), or simply appear under reduced motion.
class MenuGrid extends StatelessWidget {
  const MenuGrid({super.key, required this.items, required this.onSelect, required this.onClose});
  final List<({String label, String icon})> items;
  final ValueChanged<String> onSelect;
  final VoidCallback onClose;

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
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.25,
            children: [
              for (final (i, item) in items.indexed)
                TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: 1),
                  duration: Motion.tab + Motion.delay(Motion.staggerMs * (i < 6 ? i : 5)),
                  curve: Motion.ease,
                  builder: (context, t, child) => Opacity(opacity: t, child: Transform.translate(offset: Offset(0, 8 * (1 - t)), child: child)),
                  child: Material(
                    color: c.surface,
                    borderRadius: BorderRadius.circular(Radii.card),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(Radii.card),
                      onTap: () => onSelect(item.label),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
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
                    ),
                  ),
                ),
            ],
          ),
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
          title: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: color ?? c.text)),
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
              for (final f in lists.favorites) tile(Icons.star_rounded, f.label, () => open(f.route), color: null),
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
