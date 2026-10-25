import 'package:flutter/material.dart';

import '../screens/appearance_screen.dart';
import '../screens/home_screen.dart';
import '../screens/net_worth_screen.dart';
import '../screens/spending_screen.dart';
import '../screens/todo_screen.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.dart';

class _Dest {
  const _Dest(this.label, this.icon, this.build);
  final String label;
  final IconData icon;
  final Widget Function() build;
}

/// The signed-in frame, Cashew's way: its navigation sidebar on wide screens (the selected item is a
/// secondaryContainer pill), its Material 3 navigation bar on phones, and a fade-and-rise between screens. The modules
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
    _Dest('Home', Icons.home_rounded, () => const HomeScreen()),
    _Dest('To-Do', Icons.checklist_rounded, () => const TodoScreen()),
    _Dest('Spending', Icons.payments_rounded, () => const SpendingScreen()),
    _Dest('Net Worth', Icons.account_balance_rounded, () => const NetWorthScreen()),
    _Dest('Appearance', Icons.color_lens_rounded, () => AppearanceScreen(settings: widget.appearance)),
  ];

  /// Every module once, in the saved order (unknown names dropped, new modules at the end).
  List<_Dest> get _dests {
    final order = widget.appearance.order;
    if (order == null) return _all;
    final byLabel = {for (final d in _all) d.label: d};
    final listed = [for (final l in order) ?byLabel[l]];
    return [...listed, ..._all.where((d) => !listed.contains(d))];
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.appearance,
    builder: (context, _) => _frame(context),
  );

  Widget _frame(BuildContext context) {
    final dests = _dests;
    final index = dests.indexWhere((d) => d.label == _current).clamp(0, dests.length - 1);
    void go(int i) => setState(() => _current = dests[i].label);
    final wide = MediaQuery.sizeOf(context).width >= 900;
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
    if (wide) {
      return Scaffold(
        body: Row(
          children: [
            _Sidebar(dests: dests, index: index, onTap: go, onSignOut: widget.onSignOut),
            Expanded(child: page),
          ],
        ),
      );
    }
    return Scaffold(
      body: SafeArea(bottom: false, child: page),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(boxShadow: context.colors.sharpShadow),
        child: NavigationBar(
          selectedIndex: index,
          onDestinationSelected: go,
          destinations: [
            for (final d in dests) NavigationDestination(icon: Icon(d.icon), label: d.label),
          ],
        ),
      ),
    );
  }
}

/// Cashew's navigation sidebar: the page colour with a 3px edge, 24px icons, 16px labels and a rounded pill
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
        color: c.bg,
        border: Border(right: BorderSide(color: c.sbBorder, width: 3)),
      ),
      padding: const EdgeInsets.fromLTRB(6, 22, 6, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: c.container, shape: BoxShape.circle),
                  child: Text(
                    'S',
                    style: TextStyle(color: c.onContainer, fontWeight: FontWeight.w700, fontSize: 17),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Sarvam Maya Core', style: TextStyle(color: c.text, fontWeight: FontWeight.w700, fontSize: 16)),
                      Text('Design prototype', style: TextStyle(color: c.muted, fontSize: 13)),
                    ],
                  ),
                ),
              ],
            ),
          ),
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
                    decoration: BoxDecoration(color: c.container, borderRadius: BorderRadius.circular(Radii.pill)),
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
          Divider(color: c.sbBorder, thickness: 3, indent: 14, endIndent: 14),
          _SidebarItem(
            label: 'Sign out',
            icon: Icons.logout_rounded,
            selected: false,
            height: _itemH,
            onTap: onSignOut,
            color: AppColors.danger,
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
  final IconData icon;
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
    final fg = widget.color ?? (widget.selected ? c.onContainer : c.text);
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
              color: _hover && !widget.selected ? c.text.withValues(alpha: .06) : Colors.transparent,
              borderRadius: BorderRadius.circular(Radii.pill),
            ),
            child: Row(
              children: [
                Icon(widget.icon, size: 24, color: widget.color ?? (widget.selected ? c.onContainer : c.secondary)),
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
