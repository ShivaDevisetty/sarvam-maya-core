import 'package:flutter/gestures.dart' show kTouchSlop;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../services/api_client.dart';
import '../theme/motion_state.dart';
import '../theme/tokens.dart';

/// An API failure as a Sarvix snack bar (a floating secondaryContainer pill): the server's own reason when it sent one,
/// such as the member file quota, else [fallback].
void showApiError(BuildContext context, Object error, String fallback) {
  final c = context.colors;
  final text = error is HttpException && error.code != null ? error.userMessage : fallback;
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
    behavior: SnackBarBehavior.floating,
    backgroundColor: c.container,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.card)),
    content: Text(text, style: TextStyle(color: c.onContainer)),
  ));
}

/// Sarvix's container: the card colour with its soft all-round shadow (DESIGN.md §4, §6).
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

/// A layer that floats over other content, solid like Sarvix's popups (the name is kept from the earlier liquid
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
    builder: (_, v, __) =>
        Text(format?.call(v) ?? v.round().toString(), style: style),
  );
}

/// The eye button's choice: every amount shows as [hiddenAmount], remembered on this device.
class AmountsHidden extends ValueNotifier<bool> {
  AmountsHidden() : super(false);
  static const _key = 'hide_amounts';

  Future<void> load() async {
    try {
      value = (await SharedPreferences.getInstance()).getBool(_key) ?? false;
    } catch (_) {
      // No saved choice available: amounts show.
    }
  }

  Future<void> toggle() async {
    value = !value;
    try {
      await (await SharedPreferences.getInstance()).setBool(_key, value);
    } catch (_) {
      // Not saved: the choice lasts until the app closes.
    }
  }
}

final amountsHidden = AmountsHidden();
const hiddenAmount = '••••';

/// Rebuilds a screen when amounts are hidden or shown, because [money] is a plain function.
mixin RebuildsOnAmountsHidden<T extends StatefulWidget> on State<T> {
  void _rebuild() => setState(() {});

  @override
  void initState() {
    super.initState();
    amountsHidden.addListener(_rebuild);
  }

  @override
  void dispose() {
    amountsHidden.removeListener(_rebuild);
    super.dispose();
  }
}

/// The eye that hides or shows every amount.
class HideAmountsButton extends StatelessWidget {
  const HideAmountsButton({super.key});

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
    valueListenable: amountsHidden,
    builder: (_, hidden, __) => IconButton(
      tooltip: hidden ? 'Show amounts' : 'Hide amounts',
      icon: SarvixIcon(hidden ? SIcon.eyeOff : SIcon.eye),
      onPressed: amountsHidden.toggle,
    ),
  );
}

/// The symbol for a Cashflow currency (the ExpenseCurrency enum); the code itself for any other.
String currencySymbol(String? code) => const {'INR': '₹', 'USD': r'$', 'CAD': r'C$', 'AUD': r'A$', 'GBP': '£', 'MXN': r'MX$'}[code] ?? '${code ?? ''} ';

String money(double v, {String symbol = r'$'}) {
  if (amountsHidden.value) return hiddenAmount;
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

/// M04: a press that answers the finger, shrinking [child] to 97% while it's held (Motion.press) and back. It only
/// listens, so the child's own tap, long press and semantics are untouched; with reduced motion it stays still.
class PressScale extends StatefulWidget {
  const PressScale({super.key, required this.child});
  final Widget child;
  @override
  State<PressScale> createState() => _PressScaleState();
}

class _PressScaleState extends State<PressScale> {
  bool _down = false;
  Offset _start = Offset.zero;
  void _set(bool v) {
    if (_down != v) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) {
    // One tree either way, so switching reduced motion never rebuilds the child (and loses its ink or focus).
    final still = MediaQuery.disableAnimationsOf(context);
    return Listener(
      onPointerDown: (e) {
        _start = e.position;
        _set(!still);
      },
      // A press that turns into a scroll lets go at once, so a list doesn't flicker as it starts to move.
      onPointerMove: (e) {
        if ((e.position - _start).distance > kTouchSlop) _set(false);
      },
      onPointerUp: (_) => _set(false),
      onPointerCancel: (_) => _set(false),
      child: AnimatedScale(
        scale: _down ? .97 : 1,
        duration: still ? Duration.zero : Motion.press,
        curve: Motion.ease,
        child: widget.child,
      ),
    );
  }
}

/// The standard entrance for a block of a screen: fade in and rise a little, staggered by [index]. On a device
/// measured as too slow (PerfMonitor, O38) every block arrives at once, without the stagger.
extension Entrance on Widget {
  Widget enter(int index) => animate(delay: PerfMonitor.lite.value ? Duration.zero : Motion.stagger * index)
      .fadeIn(duration: Motion.medium, curve: Motion.ease)
      .slideY(begin: .06, end: 0, duration: Motion.medium, curve: Motion.ease);
}

/// Sarvix's page (its PageFramework, the web app's PageHeader): a big centred bold title with the page's [actions] at
/// the right and an optional line under it, then [children]. Once the title scrolls away a tinted bar with the title
/// fades in at the top. [fab] floats at the bottom right (the list leaves room for it).
class PageFrame extends StatefulWidget {
  const PageFrame({
    super.key,
    required this.title,
    this.subtitle,
    this.actions,
    this.fab,
    this.onRefresh,
    required this.children,
  });
  final String title;
  final String? subtitle;
  final Widget? actions, fab;
  final Future<void> Function()? onRefresh;
  final List<Widget> children;

  @override
  State<PageFrame> createState() => _PageFrameState();
}

class _PageFrameState extends State<PageFrame> {
  bool _pinned = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final wide = MediaQuery.sizeOf(context).width >= 600;
    final header = Padding(
      padding: EdgeInsets.only(top: wide ? 16 : 6, bottom: 18),
      child: Column(
        children: [
          Stack(
            alignment: Alignment.center,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 56),
                child: Text(
                  widget.title,
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: wide ? 38 : 32, fontWeight: FontWeight.w600, height: 1.15),
                ),
              ),
              if (widget.actions != null) Align(alignment: Alignment.centerRight, child: widget.actions),
            ],
          ),
          if (widget.subtitle != null) ...[
            const SizedBox(height: 4),
            Text(widget.subtitle!, textAlign: TextAlign.center, style: TextStyle(fontSize: 14, color: c.muted)),
          ],
        ],
      ),
    ).enter(0);

    final listView = ListView(
      physics: widget.onRefresh != null ? const AlwaysScrollableScrollPhysics() : null,
      padding: EdgeInsets.fromLTRB(20, 20, 20, widget.fab == null ? 20 : 110),
      children: [header, ...widget.children],
    );

    final scrollable = widget.onRefresh != null
        ? RefreshIndicator(
            // Taps you can feel (P06): one light tap as a refresh starts, never while scrolling.
            onRefresh: () {
              HapticFeedback.lightImpact();
              return widget.onRefresh!();
            },
            color: c.accent,
            backgroundColor: c.surface,
            child: listView,
          )
        : listView;

    return Stack(
      children: [
        NotificationListener<ScrollNotification>(
          onNotification: (n) {
            final pinned = n.depth == 0 && n.metrics.pixels > 80;
            if (n.depth == 0 && pinned != _pinned) setState(() => _pinned = pinned);
            return false;
          },
          child: scrollable,
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: IgnorePointer(
            child: AnimatedOpacity(
              duration: Motion.fast,
              opacity: _pinned ? 1 : 0,
              child: Container(
                height: 64,
                alignment: Alignment.center,
                padding: const EdgeInsets.symmetric(horizontal: 64),
                decoration: BoxDecoration(color: c.container, boxShadow: c.sharpShadow),
                child: Text(
                  widget.title,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.w600, color: c.onContainer),
                ),
              ),
            ),
          ),
        ),
        if (widget.fab != null) Positioned(right: 16, bottom: 16, child: widget.fab!),
      ],
    );
  }
}

/// Sarvix's tab selector (the web app's Segmented): a light track with the chosen option in secondaryContainer.
class Segmented<T> extends StatelessWidget {
  const Segmented({super.key, required this.options, required this.value, required this.onChanged});
  final List<(T, String)> options;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      // No vertical padding: each option's 48 px tap area fills the bar's height.
      padding: const EdgeInsets.symmetric(horizontal: 4),
      decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(Radii.field)),
      child: Material(
        type: MaterialType.transparency,
        // A row while the options fit; with large text or a narrow phone the rest go underneath, none out of reach.
        child: Wrap(
          children: [
            for (final (option, label) in options)
              _SegmentOption(label: label, selected: option == value, onTap: () => onChanged(option)),
          ],
        ),
      ),
    );
  }
}

/// One choice in [Segmented]: a real button, reached with Tab and chosen with Enter or Space, ringed in the accent
/// while it has keyboard focus.
class _SegmentOption extends StatefulWidget {
  const _SegmentOption({required this.label, required this.selected, required this.onTap});
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  State<_SegmentOption> createState() => _SegmentOptionState();
}

class _SegmentOptionState extends State<_SegmentOption> {
  bool _focused = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final radius = BorderRadius.circular(12);
    return Semantics(
      button: true,
      selected: widget.selected,
      inMutuallyExclusiveGroup: true,
      child: InkWell(
        onTap: widget.onTap,
        onFocusChange: (f) => setState(() => _focused = f),
        borderRadius: radius,
        // A 48 × 48 tap area at least, with the pill centred in it at its own size.
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
          child: Align(
            widthFactor: 1,
            heightFactor: 1,
            // The focus ring sits on top and shows at once (keyboard focus never animates); only the fill eases.
            child: DecoratedBox(
              position: DecorationPosition.foreground,
              decoration: BoxDecoration(
                borderRadius: radius,
                border: _focused ? Border.all(color: c.accent, width: 2) : null,
              ),
              child: AnimatedContainer(
                duration: Motion.fast,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(
                  color: widget.selected ? c.container : Colors.transparent,
                  borderRadius: radius,
                ),
                child: Text(
                  widget.label,
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: widget.selected ? c.onContainer : c.muted),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// [text] with a break allowed after each group separator, so a number too long for its line (a large amount at
/// large text) wraps between digit groups instead of shrinking or being cut. The marks added are zero-width.
String breakableNumber(String text) => text.replaceAllMapped(RegExp('[,   \']'), (m) => '${m[0]}​');

/// Sarvix's amount with arrows (the web app's Amount): money in green with ▲, money out red with ▼, else plain.
/// With [wrap] it may take more than one line, breaking only between digit groups (give it a bounded width).
class Amount extends StatelessWidget {
  const Amount(this.text, {super.key, required this.incoming, this.style, this.wrap = false});
  final String text;
  final bool? incoming;
  final TextStyle? style;
  final bool wrap;

  /// The style the figure is drawn in, for measuring it before layout.
  static TextStyle styleFor(BuildContext context, TextStyle? style) =>
      DefaultTextStyle.of(context).style.merge(style).copyWith(fontWeight: FontWeight.w600);

  /// The arrow's size beside a figure in [style].
  static double arrowSize(TextStyle style) => (style.fontSize ?? 14) + 6;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final colour = incoming == null ? null : (incoming! ? c.income : c.expense);
    final base = (style ?? const TextStyle()).copyWith(color: colour, fontWeight: FontWeight.w600);
    final arrow = incoming == null
        ? null
        : SarvixIcon(incoming! ? SIcon.caretUp : SIcon.caretDown, color: colour, size: arrowSize(base));
    return Semantics(
      label: incoming == null ? text : '${incoming! ? 'in' : 'out'} $text',
      excludeSemantics: true,
      child: wrap
          ? Text.rich(TextSpan(children: [
              if (arrow != null) WidgetSpan(alignment: PlaceholderAlignment.middle, child: arrow),
              TextSpan(text: breakableNumber(text), style: base),
            ]))
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (arrow != null) arrow,
                Text(text, style: base),
              ],
            ),
    );
  }
}

/// Sarvix's add button (AddFAB, the web app's Fab): a rounded square in the scheme's secondary colour, 60px on phones
/// and 70px on wide screens. Pass it to [PageFrame.fab].
class Fab extends StatelessWidget {
  const Fab({super.key, required this.label, required this.onPressed});
  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final wide = MediaQuery.sizeOf(context).width >= 900;
    final radius = BorderRadius.circular(wide ? 22 : 18);
    return Tooltip(
      message: label,
      child: Semantics(
        button: true,
        label: label,
        child: Material(
          color: c.secondary,
          borderRadius: radius,
          elevation: 6,
          child: InkWell(
            borderRadius: radius,
            onTap: onPressed,
            child: SizedBox.square(
              dimension: wide ? 70 : 60,
              child: SarvixIcon(SIcon.add, color: c.onSecondary, size: 30),
            ),
          ),
        ),
      ),
    );
  }
}

/// A chart with its legend beside it, or underneath when the legend's text wouldn't have room there (large text, a
/// narrow phone).
class ChartAndLegend extends StatelessWidget {
  const ChartAndLegend({super.key, required this.chartWidth, required this.gap, required this.chart, required this.legend});
  final double chartWidth, gap;
  final Widget chart, legend;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) =>
        box.maxWidth - chartWidth - gap < MediaQuery.textScalerOf(context).scale(14) * 9
            ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Center(child: chart), SizedBox(height: gap), legend])
            : Row(children: [chart, SizedBox(width: gap), Expanded(child: legend)]),
  );
}
