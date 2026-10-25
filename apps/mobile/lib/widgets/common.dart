import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../theme/tokens.dart';

/// Cashew's container: the card colour with its soft all-round shadow (DESIGN.md §4, §6).
class SurfaceCard extends StatelessWidget {
  const SurfaceCard({
    super.key,
    required this.child,
    this.color,
    this.padding = const EdgeInsets.all(20),
  });
  final Widget child;
  final Color? color;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: color ?? c.surface,
        borderRadius: BorderRadius.circular(Radii.card),
        boxShadow: c.cardShadow,
      ),
      // A transparent Material inside, so list rows' ink splashes show on the card.
      child: Material(
        type: MaterialType.transparency,
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// A layer that floats over other content, solid like Cashew's popups (the name is kept from the earlier liquid
/// glass). Never stack two.
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = Radii.card,
    this.padding = const EdgeInsets.all(16),
  });
  final Widget child;
  final double radius;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.bg,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .18), blurRadius: 40, offset: const Offset(0, 10))],
      ),
      child: Padding(padding: padding, child: child),
    );
  }
}

/// A number that counts up from zero when it first appears, and smoothly to any new value.
class CountUp extends StatelessWidget {
  const CountUp(
    this.value, {
    super.key,
    this.format,
    this.style,
    this.duration,
  });
  final double value;
  final String Function(double)? format;
  final TextStyle? style;
  final Duration? duration;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: value),
    duration: duration ?? Motion.slow,
    curve: Motion.ease,
    builder: (_, v, _) =>
        Text(format?.call(v) ?? v.round().toString(), style: style),
  );
}

String money(double v, {String symbol = r'$'}) {
  final whole = v.abs().truncate().toString().replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+(?!\d))'),
    (_) => ',',
  );
  final cents = ((v.abs() - v.abs().truncate()) * 100)
      .round()
      .clamp(0, 99)
      .toString()
      .padLeft(2, '0');
  return '${v < 0 ? '-' : ''}$symbol$whole.$cents';
}

/// Equal-width tiles that fill the row, as many per row as fit at [minWidth] each.
class Tiles extends StatelessWidget {
  const Tiles({super.key, required this.minWidth, required this.children});
  final double minWidth;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (_, box) {
      const gap = 14.0;
      final cols = ((box.maxWidth + gap) ~/ (minWidth + gap)).clamp(
        1,
        children.length,
      );
      final width = (box.maxWidth - gap * (cols - 1)) / cols;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [for (final c in children) SizedBox(width: width, child: c)],
      );
    },
  );
}

/// The standard entrance for a block of a screen: fade in and rise a little, staggered by [index].
extension Entrance on Widget {
  Widget enter(int index) => animate(delay: Motion.stagger * index)
      .fadeIn(duration: Motion.medium, curve: Motion.ease)
      .slideY(begin: .06, end: 0, duration: Motion.medium, curve: Motion.ease);
}

/// Cashew's page title: a big bold title and a line under it (no icon tile).
class PageHeader extends StatelessWidget {
  const PageHeader({
    super.key,
    required this.title,
    required this.subtitle,
    this.trailing,
  });
  final String title, subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: t.headlineSmall),
              const SizedBox(height: 2),
              Text(subtitle, style: t.bodyMedium?.copyWith(color: c.muted)),
            ],
          ),
        ),
        ?trailing,
      ],
    ).enter(0);
  }
}
