import 'package:flutter/material.dart';

import '../theme/tokens.dart';
import 'common.dart';

/// A card that opens to show its details: tap, Enter or Space on the header (or a tap on the details). It only shows
/// more; it never deletes, moves or changes anything. Opens in [Motion.expand] and closes in [Motion.fast], the
/// details fading out as the card shrinks so they stay on screen until it has closed; instant under reduced motion.
class ExpandableCard extends StatefulWidget {
  const ExpandableCard({
    super.key,
    required this.header,
    required this.details,
    this.preview,
    this.color,
  });

  /// Always shown. A screen reader hears it once, as one button with its open or closed state.
  final Widget header;

  /// Shown under the header while closed (a clamped description, say); replaced by [details] when open.
  final Widget? preview;

  /// Shown only while open (and while closing), so nothing in it is read out when closed.
  final Widget details;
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
    final closed = widget.preview == null
        ? const SizedBox(width: double.infinity)
        : Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: widget.preview,
          );
    final open = Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
      child: widget.details,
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
                              Icon(Icons.expand_more_rounded, color: c.muted),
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
              // Under reduced motion it simply swaps (an animated size can't run at zero length).
              child: Motion.reduced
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
            ),
          ],
        ),
      ),
    );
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
