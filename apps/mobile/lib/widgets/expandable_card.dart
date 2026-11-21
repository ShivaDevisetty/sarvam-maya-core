import 'package:flutter/material.dart';

import '../theme/tokens.dart';
import 'common.dart';

/// A card that opens to show its details: tap, Enter or Space on the header. It only shows more; it never deletes,
/// moves or changes anything. Opens in [Motion.expand] and closes in [Motion.fast]; instant under reduced motion.
class ExpandableCard extends StatefulWidget {
  const ExpandableCard({
    super.key,
    required this.label,
    required this.header,
    this.details,
    this.color,
  });

  /// What a screen reader hears for the header, e.g. "HDFC Savings, Debit & bank".
  final String label;

  /// Always shown; told whether the card is open (to unclamp a preview, say).
  final Widget Function(bool open) header;

  /// Shown only while open, so nothing in it is reachable or read out when closed. None: opening only changes the
  /// header (a clamped preview shown in full).
  final Widget? details;
  final Color? color;

  @override
  State<ExpandableCard> createState() => _ExpandableCardState();
}

class _ExpandableCardState extends State<ExpandableCard> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final body = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          button: true,
          expanded: _open,
          label: widget.label,
          hint: _open ? 'Hide details' : 'Show details',
          child: InkWell(
            onTap: () => setState(() => _open = !_open),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 14, 16),
              child: Row(
                children: [
                  Expanded(child: widget.header(_open)),
                  const SizedBox(width: 8),
                  AnimatedRotation(
                    turns: _open ? .5 : 0,
                    duration: _open ? Motion.expand : Motion.fast,
                    curve: Motion.ease,
                    child: Icon(Icons.expand_more_rounded, color: c.muted),
                  ),
                ],
              ),
            ),
          ),
        ),
        if (_open && widget.details != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
            child: widget.details,
          ),
      ],
    );
    return SurfaceCard(
      color: widget.color,
      padding: EdgeInsets.zero,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(Radii.card),
        // Under reduced motion it simply changes size (an AnimatedSize can't run at zero length).
        child: Motion.reduced
            ? body
            : AnimatedSize(
                duration: Motion.expand,
                reverseDuration: Motion.fast,
                curve: Motion.ease,
                alignment: Alignment.topCenter,
                child: body,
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
