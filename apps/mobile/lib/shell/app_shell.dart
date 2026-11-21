import 'dart:async';

import 'package:flutter/material.dart';

import '../screens/appearance_screen.dart';
import '../screens/files_screen.dart';
import '../screens/home_screen.dart';
import '../screens/ids_screen.dart';
import '../screens/journey/journey_screen.dart';
import '../screens/net_worth_screen.dart';
import '../screens/spending_screen.dart';
import '../screens/todo_screen.dart';
import '../services/api_client.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.dart';
import '../widgets/duo_icon.dart';

class _Dest {
  const _Dest(this.label, this.icon, this.build, {this.adminOnly = false, this.inSample = true});
  final String label;
  final String icon; // a Two-colour icon (lib/theme/duo_icons.dart)
  final Widget Function() build;

  /// Signed in, only the admin sees it (the site refuses members on its routes: lib/admins.ts memberCanOpen).
  final bool adminOnly;

  /// Shown in Look around (signed out), with sample data; false where there's no sample (My IDs, Files).
  final bool inSample;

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
  ];

  /// Every module once, in the saved order (unknown names dropped, new modules at the end).
  List<_Dest> get _dests {
    final all = _all.where((d) => d.visible).toList();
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
    final dests = _dests;
    final index = dests.indexWhere((d) => d.label == _current).clamp(0, dests.length - 1);
    void go(int i) => setState(() => _current = dests[i].label);
    final wide = MediaQuery.sizeOf(context).width >= kWideLayout;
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
    return PopScope(
      canPop: index == home,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) go(home);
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

  // A phone's bar holds six at most; past that the first five stay and the rest sit behind More.
  static const _barMax = 6;

  Widget _phone(BuildContext context, List<_Dest> dests, int index, void Function(int) go, Widget page) {
    final overflow = dests.length > _barMax;
    final inBar = overflow ? dests.take(_barMax - 1).toList() : dests;
    final more = overflow ? dests.skip(_barMax - 1).toList() : const <_Dest>[];
    final accent = context.colors.accent;
    return Scaffold(
      body: SafeArea(bottom: false, child: page),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(boxShadow: context.colors.sharpShadow),
        child: NavigationBar(
          selectedIndex: index < inBar.length ? index : inBar.length,
          onDestinationSelected: (i) => i < inBar.length ? go(i) : _showMore(context, dests, more, index, go),
          destinations: [
            for (final d in inBar)
              NavigationDestination(
                icon: DuoIcon(d.icon, accent: accent),
                selectedIcon: DuoIcon(d.icon, accent: accent, selected: true),
                label: d.label,
              ),
            if (overflow)
              NavigationDestination(
                icon: DuoIcon('more', accent: accent),
                selectedIcon: DuoIcon('more', accent: accent, selected: true),
                label: 'More',
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _showMore(BuildContext context, List<_Dest> dests, List<_Dest> more, int index, void Function(int) go) =>
      showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        builder: (sheet) => SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final d in more)
                ListTile(
                  leading: DuoIcon(d.icon, accent: context.colors.accent, selected: dests.indexOf(d) == index),
                  title: Text(d.label),
                  selected: dests.indexOf(d) == index,
                  onTap: () {
                    Navigator.pop(sheet);
                    go(dests.indexOf(d));
                  },
                ),
            ],
          ),
        ),
      );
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
                    fontWeight: widget.selected ? FontWeight.w700 : FontWeight.w400,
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
            style: TextStyle(color: c.sbText, fontSize: 50, fontWeight: FontWeight.w700, height: 1.05),
          ),
          const SizedBox(height: 4),
          Text(_days[_now.weekday - 1], style: TextStyle(color: c.sbMuted, fontSize: 20, fontWeight: FontWeight.w700)),
          Text('${_months[_now.month - 1]} ${_now.day}, ${_now.year}', style: TextStyle(color: c.sbMuted, fontSize: 15)),
        ],
      ),
    );
  }
}
