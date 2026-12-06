import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../screens/appearance_screen.dart';
import '../screens/files_screen.dart';
import '../screens/home_screen.dart';
import '../screens/ids_screen.dart';
import '../screens/journey/journey_screen.dart';
import '../screens/net_worth_screen.dart';
import '../screens/spending_screen.dart';
import '../screens/todo_screen.dart';
import '../models/shortcuts.dart';
import '../services/api_client.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.dart';
import '../widgets/duo_icon.dart';
import 'phone_navigation.dart';
import '../screens/settings/settings_screen.dart';

class _Dest {
  const _Dest(this.label, this.icon, this.build, {this.adminOnly = false, this.inSample = true, this.phoneOnly = false});
  final String label;
  final String icon; // a Two-colour icon (lib/theme/duo_icons.dart)
  final Widget Function() build;

  /// Signed in, only the admin sees it (the site refuses members on its routes: lib/admins.ts memberCanOpen).
  final bool adminOnly;

  /// Shown in Look around (signed out), with sample data; false where there's no sample (My IDs, Files).
  final bool inSample;

  /// A phone capsule or drawer entry the app has no screen for yet: it opens the web page (WebModuleScreen). Wide
  /// screens keep their sidebar as it was, without these.
  final bool phoneOnly;

  /// Whether this account may open it. While the role isn't known yet, only what every account may open shows.
  bool get visible {
    final api = ApiClient.instance;
    if (!api.isSignedIn) return inSample; // Look around: the modules that have sample data
    return !adminOnly || (api.account.value?.isAdmin ?? false);
  }
}

/// The signed-in frame, Sarvix's way: its navigation sidebar on wide screens (the selected item is a
/// secondaryContainer pill), its navigation bar on phones, and a fade-and-rise between screens. The modules
/// follow the order set in Appearance › Sidebar.
class AppShell extends StatefulWidget {
  const AppShell({
    super.key,
    required this.appearance,
    required this.onSignOut,
  });
  final AppearanceSettings appearance;
  final VoidCallback onSignOut;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  String _current = 'Home';

  late final _all = <_Dest>[
    _Dest('Home', 'home', () => const HomeScreen()),
    _Dest('To-Do', 'todo', () => const TodoScreen(), adminOnly: true),
    _Dest('My Journey', 'journey', () => const JourneyScreen()),
    _Dest('Cashflow', 'cashflow', () => const SpendingScreen()),
    _Dest('Wealth', 'wealth', () => const NetWorthScreen()),
    _Dest('My IDs', 'ids', () => const IdsScreen(), adminOnly: true, inSample: false),
    _Dest('Files', 'files', () => const FilesScreen(), adminOnly: true, inSample: false),
    _Dest('Appearance', 'appearance', () => AppearanceScreen(settings: widget.appearance, onSignOut: widget.onSignOut)),
    // Phones: the capsule's and drawer's modules the app doesn't have yet, each a labelled way to the web page.
    for (final (label, icon, path, admin) in const [
      ('Notes', 'notes', '/notes', true),
      ('Vault', 'vault', '/vault', true),
      ('Calendar', 'calendar', '/calendar', true),
      ('Fitness', 'fitness', '/fitness', false),
      ('Travel', 'travel', '/trips', true),
    ])
      _Dest(label, icon, () => WebModuleScreen(label: label, icon: icon, path: path), adminOnly: admin, inSample: false, phoneOnly: true),
  ];

  /// Every module once, in the saved order (unknown names dropped, new modules at the end).
  List<_Dest> _dests(bool wide) {
    final all = _all.where((d) => d.visible && !(wide && d.phoneOnly)).toList();
    final order = widget.appearance.order;
    if (order == null) return all;
    final byLabel = {for (final d in all) d.label: d};
    final listed = [for (final l in order) if (byLabel[l] != null) byLabel[l]!];
    return [...listed, ...all.where((d) => !listed.contains(d))];
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    // The role can arrive after the frame first shows (sign-in couldn't reach the site): the modules follow it.
    listenable: Listenable.merge([widget.appearance, ApiClient.instance.account]),
    builder: (context, _) => _frame(context),
  );

  Widget _frame(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= kWideLayout;
    final dests = _dests(wide);
    final index = dests.indexWhere((d) => d.label == _current).clamp(0, dests.length - 1);
    void go(int i) {
      setState(() {
        if (!_menuGrid) _openFrom = null; // only a tile in the open grid grows its module
        _current = dests[i].label;
        _menuGrid = false;
        if (kPrimary.contains(_current)) _lastPrimary = _current;
      });
      // This account's Recent (ADR 0029): the place's web route, so the web and the phone share the list.
      final route = kRoutes[dests[i].label];
      if (route != null && route != '/vault' && ApiClient.instance.isSignedIn) ApiClient.instance.addRecent(PageShortcut(route, dests[i].label));
    }
    final page = AnimatedSwitcher(
      duration: Motion.medium,
      switchInCurve: Motion.ease,
      switchOutCurve: Curves.easeIn,
      transitionBuilder: (child, a) => FadeTransition(
        opacity: a,
        child: SlideTransition(
          position: Tween(begin: const Offset(0, .02), end: Offset.zero).animate(a),
          child: child,
        ),
      ),
      child: KeyedSubtree(key: ValueKey(dests[index].label), child: dests[index].build()),
    );
    final home = dests.indexWhere((d) => d.label == 'Home');
    // Back: on a phone, a full-screen module returns to the capsule page it came from, then to Home; wide screens go
    // straight to Home. An open drawer closes first (the Scaffold handles that).
    final last = dests.indexWhere((d) => d.label == _lastPrimary);
    final secondary = !wide && !kPrimary.contains(dests[index].label);
    return PopScope(
      canPop: index == home && !_menuGrid,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        if (_menuGrid) return setState(() => _menuGrid = false); // the Menu grid closes first
        go(secondary && last >= 0 ? last : home);
      },
      child: wide
          ? Scaffold(
              body: Row(
                children: [
                  _Sidebar(dests: dests, index: index, onTap: go, onSignOut: widget.onSignOut),
                  Expanded(child: page),
                ],
              ),
            )
          : _phone(context, dests, index, go, page),
    );
  }

  final _scaffold = GlobalKey<ScaffoldState>();
  String _lastPrimary = 'Home';
  bool _menuGrid = false;
  Rect? _openFrom; // O16: the Menu tile the current module grew out of, until another place opens
  // U04: the four tab pages, once opened, stay alive (scroll position, loaded data) while another tab shows; they
  // switch without animation (used too often for one, M18).
  final _tabPages = <String, Widget>{};

  // Phones (phone_navigation.dart, ADR 0029): the capsule on the four primary pages, Menu's full-screen grid of the eight
  // modules, the drawer of Search, Favorites and Recent, and a slim bar with ☰ (or a way back on a full-screen module),
  // the page's star and the account at the right.
  Widget _phone(BuildContext context, List<_Dest> dests, int index, void Function(int) go, Widget page) {
    final c = context.colors;
    final current = dests[index].label;
    final primary = kPrimary.contains(current);
    void open(String label) {
      final i = dests.indexWhere((d) => d.label == label);
      if (i >= 0) go(i);
    }

    final back = dests.any((d) => d.label == _lastPrimary) ? _lastPrimary : 'Home';
    return Scaffold(
      key: _scaffold,
      drawer: ShortcutsDrawer(
        places: [for (final d in dests) if (kRoutes.containsKey(d.label)) (label: d.label, icon: d.icon)],
        onSelect: open,
        onAccount: () => _openAccount(context),
        onSignOut: widget.onSignOut,
      ),
      // A swipe right from the left edge opens it on the capsule pages only (Scaffold's own edge strip).
      drawerEnableOpenDragGesture: primary && !_menuGrid,
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          SizedBox(
            height: 52,
            child: Row(children: [
              if (!primary)
                IconButton(tooltip: 'Back to $back', icon: Icon(Icons.arrow_back_rounded, color: c.text), onPressed: () => open(back))
              else
                IconButton(tooltip: 'Open the menu: search, favorites, recent, account', icon: Icon(Icons.menu_rounded, color: c.text), onPressed: () => _scaffold.currentState?.openDrawer()),
              const Spacer(),
              if (kRoutes[current] != null && current != 'Vault' && ApiClient.instance.isSignedIn) _FavoriteStar(page: PageShortcut(kRoutes[current]!, current)),
              Padding(padding: const EdgeInsets.only(right: 12), child: AccountButton(onTap: () => _openAccount(context))),
            ]),
          ),
          Expanded(
            child: _menuGrid
                ? MenuGrid(
                    items: [for (final label in kModules) for (final d in dests) if (d.label == label) (label: d.label, icon: d.icon)],
                    onSelect: open,
                    onOpenFrom: (label, tile) {
                      _openFrom = tile;
                      open(label);
                    },
                    onClose: () => setState(() => _menuGrid = false),
                  )
                : primary
                    ? _tabStack(dests, current)
                    : _openFrom != null
                        ? GrowFrom(key: ValueKey('grow-$current'), from: _openFrom!, child: page)
                        : page,
          ),
        ]),
      ),
      bottomNavigationBar: primary
          ? PhoneCapsule(
              items: [for (final label in kPrimary) for (final d in dests) if (d.label == label) CapsuleItem(d.label, d.icon, selected: !_menuGrid && d.label == current)],
              menuOpen: _menuGrid,
              onSelect: (label) => label == current && _menuGrid ? setState(() => _menuGrid = false) : open(label),
              onMenu: () => setState(() => _menuGrid = !_menuGrid),
            )
          : null,
    );
  }

  // The four tab pages in one stack: each is built the first time it opens and then kept.
  Widget _tabStack(List<_Dest> dests, String current) {
    for (final d in dests) {
      if (d.label == current && kPrimary.contains(d.label)) _tabPages.putIfAbsent(d.label, d.build);
    }
    final labels = [for (final l in kPrimary) if (_tabPages.containsKey(l)) l];
    return IndexedStack(index: labels.indexOf(current).clamp(0, labels.length - 1), children: [for (final l in labels) KeyedSubtree(key: ValueKey('tab-$l'), child: _tabPages[l]!)]);
  }

  // Settings, full screen (screens/settings): the account, then a page per section, the same as the web app's Settings.
  void _openAccount(BuildContext context) => Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => SettingsScreen(appearance: widget.appearance, onSignOut: widget.onSignOut),
      ));
}

/// Sarvix's navigation sidebar: the page colour with a 3px edge, 24px icons, 16px labels and a rounded pill
/// behind the selected item that glides to it (ease-out, no spring).
class _Sidebar extends StatelessWidget {
  const _Sidebar({
    required this.dests,
    required this.index,
    required this.onTap,
    required this.onSignOut,
  });
  final List<_Dest> dests;
  final int index;
  final ValueChanged<int> onTap;
  final VoidCallback onSignOut;
  static const _itemH = 50.0;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      width: 280,
      decoration: BoxDecoration(
        color: c.sbBg,
        border: Border(right: BorderSide(color: c.sbBorder, width: 3)),
      ),
      padding: const EdgeInsets.fromLTRB(6, 22, 6, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const _SidebarClock(),
          const SizedBox(height: 22),
          SizedBox(
            height: _itemH * dests.length,
            child: Stack(
              children: [
                AnimatedPositioned(
                  duration: Motion.medium,
                  curve: Motion.ease,
                  top: _itemH * index,
                  left: 0,
                  right: 0,
                  height: _itemH,
                  child: Container(
                    margin: const EdgeInsets.symmetric(vertical: 1),
                    decoration: BoxDecoration(color: c.sbActiveBg, borderRadius: BorderRadius.circular(Radii.pill)),
                  ),
                ),
                Column(
                  children: [
                    for (var i = 0; i < dests.length; i++)
                      _SidebarItem(
                        label: dests[i].label,
                        icon: dests[i].icon,
                        selected: i == index,
                        height: _itemH,
                        onTap: () => onTap(i),
                      ),
                  ],
                ),
              ],
            ),
          ),
          const Spacer(),
          Divider(color: c.sbDivider, thickness: 3, indent: 14, endIndent: 14),
          _SidebarItem(
            label: 'Sign out',
            icon: 'signout',
            selected: false,
            height: _itemH,
            onTap: onSignOut,
            color: c.sbDanger,
          ),
        ],
      ),
    );
  }
}

class _SidebarItem extends StatefulWidget {
  const _SidebarItem({
    required this.label,
    required this.icon,
    required this.selected,
    required this.height,
    required this.onTap,
    this.color,
  });
  final String label;
  final String icon; // a Two-colour icon (lib/theme/duo_icons.dart)
  final bool selected;
  final double height;
  final VoidCallback onTap;
  final Color? color;

  @override
  State<_SidebarItem> createState() => _SidebarItemState();
}

class _SidebarItemState extends State<_SidebarItem> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final fg = widget.color ?? (widget.selected ? c.sbActiveText : c.sbText);
    return MouseRegion(
      onEnter: (_) => setState(() => _hover = true),
      onExit: (_) => setState(() => _hover = false),
      cursor: SystemMouseCursors.click,
      child: Semantics(
        button: true,
        selected: widget.selected,
        child: GestureDetector(
          onTap: widget.onTap,
          child: AnimatedContainer(
            duration: Motion.fast,
            height: widget.height,
            padding: const EdgeInsets.symmetric(horizontal: 20),
            decoration: BoxDecoration(
              color: _hover && !widget.selected ? c.sbHover : Colors.transparent,
              borderRadius: BorderRadius.circular(Radii.pill),
            ),
            child: Row(
              children: [
                DuoIcon(
                  widget.icon,
                  color: widget.color ?? (widget.selected ? c.sbActiveText : c.sbIcon),
                  // A coloured (branded) sidebar keeps one colour, so the accent can't vanish into it; Sign out stays red.
                  accent: widget.color ?? ((c.sbBg.computeLuminance() - c.bg.computeLuminance()).abs() < .08 ? c.accent : (widget.selected ? c.sbActiveText : c.sbIcon)),
                  selected: widget.selected,
                ),
                const SizedBox(width: 15),
                Text(
                  widget.label,
                  style: TextStyle(
                    color: fg,
                    fontWeight: widget.selected ? FontWeight.w600 : FontWeight.w400,
                    fontSize: 16,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Sarvix's sidebar clock (the web app's SidebarClock): the time large, then the weekday and the date. Ticks on the
/// minute.
class _SidebarClock extends StatefulWidget {
  const _SidebarClock();

  @override
  State<_SidebarClock> createState() => _SidebarClockState();
}

class _SidebarClockState extends State<_SidebarClock> {
  static const _days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  static const _months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  DateTime _now = DateTime.now();
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer(Duration(seconds: 60 - _now.second), () {
      _tick();
      _timer = Timer.periodic(const Duration(minutes: 1), (_) => _tick());
    });
  }

  void _tick() => setState(() => _now = DateTime.now());

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final hour = _now.hour % 12 == 0 ? 12 : _now.hour % 12;
    return SizedBox(
      width: double.infinity,
      child: Column(
        children: [
          Text.rich(
            TextSpan(
              text: '$hour:${_now.minute.toString().padLeft(2, '0')}',
              children: [TextSpan(text: _now.hour < 12 ? ' AM' : ' PM', style: const TextStyle(fontSize: 24))],
            ),
            style: TextStyle(color: c.sbText, fontSize: 50, fontWeight: FontWeight.w600, height: 1.05),
          ),
          const SizedBox(height: 4),
          Text(_days[_now.weekday - 1], style: TextStyle(color: c.sbMuted, fontSize: 20, fontWeight: FontWeight.w600)),
          Text('${_months[_now.month - 1]} ${_now.day}, ${_now.year}', style: TextStyle(color: c.sbMuted, fontSize: 15)),
        ],
      ),
    );
  }
}

/// The slim bar's star (ADR 0029, U19): adds the open place to Favorites, or takes it out (shown at once, put back if the
/// server refuses).
class _FavoriteStar extends StatelessWidget {
  const _FavoriteStar({required this.page});
  final PageShortcut page;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
        valueListenable: ApiClient.instance.shortcuts,
        builder: (context, lists, _) {
          final on = lists.favorites.any((f) => f.route == page.route);
          return IconButton(
            tooltip: on ? 'Remove ${page.label} from Favorites' : 'Add ${page.label} to Favorites',
            isSelected: on,
            // Filled in the accent: shape and colour, not colour alone. It answers the tap (P06 icons that react): the new
            // star settles from 96% (M04, within 4%) with a selection tick.
            icon: AnimatedSwitcher(
              duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : Motion.icon,
              transitionBuilder: (child, a) => FadeTransition(opacity: a, child: ScaleTransition(scale: Tween(begin: .96, end: 1.0).animate(CurvedAnimation(parent: a, curve: Motion.ease)), child: child)),
              child: Icon(on ? Icons.star_rounded : Icons.star_outline_rounded, key: ValueKey(on), color: on ? context.colors.accent : context.colors.text),
            ),
            onPressed: () async {
              HapticFeedback.selectionClick();
              final result = await ApiClient.instance.toggleFavorite(page);
              if (!context.mounted || (result != 'full' && result != 'failed')) return;
              ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(result == 'full' ? 'Favorites is full (12). Remove one first.' : "Couldn't save that. Try again.")));
            },
          );
        },
      );
}
