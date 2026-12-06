import 'package:flutter/material.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../theme/tokens.dart';
import 'common.dart';

/// A card that opens to show more: tap, Enter or Space on the header (or a tap below it). It only shows more; it
/// never deletes, moves or changes anything. Opens in [Motion.expand] and closes in [Motion.fast]; instant under
/// reduced motion.
class ExpandableCard extends StatefulWidget {
  const ExpandableCard({
    super.key,
    required this.header,
    this.body,
    this.details,
    this.color,
  });

  /// Always shown. A screen reader hears it once, as one button with its open or closed state.
  final Widget header;

  /// Always shown under the header, told whether the card is open: an [ExpandingText], say, that grows in place.
  final Widget Function(bool open)? body;

  /// Shown only while open, fading out as the card shrinks so it stays on screen until the card has closed. Not
  /// read out when closed.
  final Widget? details;
  final Color? color;

  @override
  State<ExpandableCard> createState() => _ExpandableCardState();
}

class _ExpandableCardState extends State<ExpandableCard> {
  bool _open = false;

  void _toggle() => setState(() => _open = !_open);

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final details = widget.details;
    final body = widget.body;
    const closed = SizedBox(width: double.infinity);
    final open = details == null
        ? closed
        : Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
            child: details,
          );
    return SurfaceCard(
      color: widget.color,
      padding: EdgeInsets.zero,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(Radii.card),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // One node: the header's own text is its label, so nothing is announced twice.
            MergeSemantics(
              child: Semantics(
                button: true,
                expanded: _open,
                hint: _open ? 'Hide details' : 'Show details',
                child: InkWell(
                  onTap: _toggle,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(20, 16, 14, 16),
                    child: Row(
                      children: [
                        Expanded(child: widget.header),
                        const SizedBox(width: 8),
                        AnimatedRotation(
                          turns: _open ? .5 : 0,
                          duration: _open ? Motion.expand : Motion.fast,
                          curve: Motion.ease,
                          child:
                              SarvixIcon(SIcon.chevronDown, color: c.muted),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              excludeFromSemantics: true, // the header is the control
              onTap: _toggle,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (body != null)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
                      child: body(_open),
                    ),
                  if (details != null)
                    // Under reduced motion it simply swaps (an animated size can't run at zero length).
                    Motion.reduced
                        ? (_open ? open : closed)
                        : AnimatedCrossFade(
                            firstChild: closed,
                            secondChild: open,
                            crossFadeState: _open
                                ? CrossFadeState.showSecond
                                : CrossFadeState.showFirst,
                            duration: Motion.expand,
                            reverseDuration: Motion.fast,
                            sizeCurve: Motion.ease,
                            firstCurve: Motion.ease,
                            secondCurve: Motion.ease,
                            alignment: Alignment.topLeft,
                          ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A text shown in [lines] lines (with an ellipsis) while closed and in full while [open]. It is one text that grows
/// and shrinks in place behind a clip, so nothing is drawn twice: open, the full text shows at once and its height
/// grows; closing, the height shrinks over the full text and only then does the ellipsis come back.
class ExpandingText extends StatefulWidget {
  const ExpandingText(this.text,
      {super.key, required this.open, this.lines = 2, this.style});
  final String text;
  final bool open;
  final int lines;
  final TextStyle? style;

  @override
  State<ExpandingText> createState() => _ExpandingTextState();
}

class _ExpandingTextState extends State<ExpandingText>
    with SingleTickerProviderStateMixin {
  late final _grow = AnimationController(
    vsync: this,
    duration: Motion.expand,
    reverseDuration: Motion.fast,
    value: widget.open ? 1 : 0,
  )..addStatusListener((_) => setState(() {}));
  // Ease-out both ways: closing must start fast too, not run the opening curve backwards (an ease-in).
  late final _height = CurvedAnimation(
      parent: _grow, curve: Motion.ease, reverseCurve: Motion.ease.flipped);

  @override
  void didUpdateWidget(ExpandingText old) {
    super.didUpdateWidget(old);
    if (widget.open == old.open) return;
    // Motion.reduced may have changed since the controller was made.
    _grow
      ..duration = Motion.expand
      ..reverseDuration = Motion.fast;
    widget.open ? _grow.forward() : _grow.reverse();
  }

  @override
  void dispose() {
    _height.dispose();
    _grow.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_grow.isDismissed) {
      return Text(widget.text,
          style: widget.style,
          maxLines: widget.lines,
          overflow: TextOverflow.ellipsis);
    }
    return LayoutBuilder(builder: (context, box) {
      TextPainter paint(int? maxLines) => TextPainter(
            text: TextSpan(
                text: widget.text,
                style: DefaultTextStyle.of(context).style.merge(widget.style)),
            maxLines: maxLines,
            textDirection: Directionality.of(context),
            textScaler: MediaQuery.textScalerOf(context),
          )..layout(maxWidth: box.maxWidth);
      final short = paint(widget.lines), full = paint(null);
      final from = full.height > 0 ? short.height / full.height : 1.0;
      short.dispose();
      full.dispose();
      return ClipRect(
        child: AnimatedBuilder(
          animation: _height,
          builder: (context, child) => Align(
            alignment: Alignment.topLeft,
            heightFactor: from + (1 - from) * _height.value,
            child: child,
          ),
          child: Text(widget.text, style: widget.style),
        ),
      );
    });
  }
}

/// An identifier as its last four characters at most, behind dots: "•••• 7890". The rest never reaches the screen.
String maskTail(String id) {
  final t = id.trim();
  return t.length <= 4
      ? '•••• $t'.trimRight()
      : '•••• ${t.substring(t.length - 4)}';
}

/// One label and value line in a card's details.
class DetailRow extends StatelessWidget {
  const DetailRow(this.label, this.value, {super.key});
  final String label, value;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child:
                  Text(label, style: TextStyle(color: c.muted, fontSize: 13))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: TextStyle(
                color: c.text,
                fontSize: 13,
                fontWeight: FontWeight.w600,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
