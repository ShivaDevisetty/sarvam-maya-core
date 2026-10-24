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

/// The signed-in frame: a sidebar rail on wide screens (the orange pill slides between items), a bottom bar on
/// phones, and a fade-and-rise transition between screens.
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
  int _index = 0;

  late final _dests = <_Dest>[
    _Dest('Home', Icons.home_outlined, () => const HomeScreen()),
    _Dest('To-Do', Icons.checklist_rounded, () => const TodoScreen()),
    _Dest(
      'Spending',
      Icons.account_balance_wallet_outlined,
      () => const SpendingScreen(),
    ),
    _Dest(
      'Net Worth',
      Icons.account_balance_outlined,
      () => const NetWorthScreen(),
    ),
    _Dest(
      'Appearance',
      Icons.palette_outlined,
      () => AppearanceScreen(settings: widget.appearance),
    ),
  ];

  void _go(int i) => setState(() => _index = i);

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 900;
    final page = AnimatedSwitcher(
      duration: Motion.medium,
      switchInCurve: Motion.ease,
      switchOutCurve: Curves.easeIn,
      transitionBuilder: (child, a) => FadeTransition(
        opacity: a,
        child: SlideTransition(
          position: Tween(
            begin: const Offset(0, .02),
            end: Offset.zero,
          ).animate(a),
          child: child,
        ),
      ),
      child: KeyedSubtree(key: ValueKey(_index), child: _dests[_index].build()),
    );
    if (wide) {
      return Scaffold(
        body: Row(
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: _Sidebar(
                dests: _dests,
                index: _index,
                onTap: _go,
                onSignOut: widget.onSignOut,
              ),
            ),
            Expanded(child: page),
          ],
        ),
      );
    }
    return Scaffold(
      body: SafeArea(bottom: false, child: page),
      bottomNavigationBar: _BottomBar(dests: _dests, index: _index, onTap: _go),
    );
  }
}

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
  static const _itemH = 48.0;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return AnimatedContainer(
      duration: Motion.medium,
      width: 248,
      decoration: BoxDecoration(
        color: c.sbBg,
        borderRadius: BorderRadius.circular(32),
        boxShadow: [
          BoxShadow(
            color: c.text.withValues(alpha: .16),
            blurRadius: 30,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      padding: const EdgeInsets.fromLTRB(14, 18, 14, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              for (final dot in const [
                Color(0xFFFF5F57),
                Color(0xFFFEBC2E),
                Color(0xFF28C840),
              ])
                Container(
                  width: 11,
                  height: 11,
                  margin: const EdgeInsets.only(right: 7),
                  decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
                ),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    colors: [Color(0xFFFFB340), Color(0xFFFF7A00)],
                  ),
                ),
                child: const Text(
                  'S',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 17,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Sarvam Maya Core',
                      style: TextStyle(
                        color: c.sbText,
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                      ),
                    ),
                    Text(
                      'Design prototype',
                      style: TextStyle(color: c.sbMuted, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 22),
          // The pill sits behind the items and springs to the selected one.
          SizedBox(
            height: _itemH * dests.length,
            child: Stack(
              children: [
                AnimatedPositioned(
                  duration: Motion.slow,
                  curve: Motion.pillSpring,
                  top: _itemH * index,
                  left: 0,
                  right: 0,
                  height: _itemH,
                  child: Container(
                    margin: const EdgeInsets.symmetric(vertical: 3),
                    decoration: BoxDecoration(
                      color: AppColors.pill.withValues(alpha: .16),
                      borderRadius: BorderRadius.circular(Radii.pill),
                      border: Border.all(
                        color: AppColors.pill.withValues(alpha: .7),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.pill.withValues(alpha: .28),
                          blurRadius: 16,
                        ),
                      ],
                    ),
                  ),
                ),
                Column(
                  children: [
                    for (var i = 0; i < dests.length; i++)
                      _SidebarItem(
                        dest: dests[i],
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
          Divider(color: c.sbText.withValues(alpha: .18)),
          _SidebarItem(
            dest: _Dest(
              'Sign out',
              Icons.logout_rounded,
              () => const SizedBox(),
            ),
            selected: false,
            height: _itemH,
            onTap: onSignOut,
          ),
        ],
      ),
    );
  }
}

class _SidebarItem extends StatefulWidget {
  const _SidebarItem({
    required this.dest,
    required this.selected,
    required this.height,
    required this.onTap,
  });
  final _Dest dest;
  final bool selected;
  final double height;
  final VoidCallback onTap;

  @override
  State<_SidebarItem> createState() => _SidebarItemState();
}

class _SidebarItemState extends State<_SidebarItem> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final color = widget.selected ? AppColors.pill : c.sbText;
    return MouseRegion(
      onEnter: (_) => setState(() => _hover = true),
      onExit: (_) => setState(() => _hover = false),
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        onTap: widget.onTap,
        child: AnimatedContainer(
          duration: Motion.fast,
          height: widget.height,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: _hover && !widget.selected
                ? c.sbText.withValues(alpha: .08)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(Radii.pill),
          ),
          child: Row(
            children: [
              AnimatedSlide(
                duration: Motion.fast,
                offset: Offset(_hover ? .08 : 0, 0),
                child: Icon(widget.dest.icon, size: 20, color: color),
              ),
              const SizedBox(width: 12),
              AnimatedDefaultTextStyle(
                duration: Motion.fast,
                style: TextStyle(
                  color: color,
                  fontWeight: widget.selected
                      ? FontWeight.w700
                      : FontWeight.w500,
                  fontSize: 14,
                ),
                child: Text(widget.dest.label),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BottomBar extends StatelessWidget {
  const _BottomBar({
    required this.dests,
    required this.index,
    required this.onTap,
  });
  final List<_Dest> dests;
  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      padding: EdgeInsets.fromLTRB(
        10,
        8,
        10,
        8 + MediaQuery.paddingOf(context).bottom,
      ),
      decoration: BoxDecoration(
        color: c.sbBg,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: LayoutBuilder(
        builder: (context, box) {
          final w = box.maxWidth / dests.length;
          return SizedBox(
            height: 58,
            child: Stack(
              children: [
                AnimatedPositioned(
                  duration: Motion.slow,
                  curve: Motion.pillSpring,
                  left: w * index + 6,
                  width: w - 12,
                  top: 4,
                  bottom: 4,
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppColors.pill.withValues(alpha: .16),
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: AppColors.pill.withValues(alpha: .7),
                      ),
                    ),
                  ),
                ),
                Row(
                  children: [
                    for (var i = 0; i < dests.length; i++)
                      Expanded(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(18),
                          onTap: () => onTap(i),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              AnimatedScale(
                                duration: Motion.medium,
                                curve: Motion.ease,
                                scale: i == index ? 1.12 : 1,
                                child: Icon(
                                  dests[i].icon,
                                  size: 21,
                                  color: i == index ? AppColors.pill : c.sbText,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                dests[i].label,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: i == index
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  color: i == index
                                      ? AppColors.pill
                                      : c.sbMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
