import 'package:flutter/material.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../models/payday.dart';
import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Safe until payday (Cashflow): the everyday accounts' balance, less what's due up to and including payday and the goal
/// money those accounts hold. The site works it out; a load that fails shows no figure rather than an old or partial one.
class SafeUntilPaydayCard extends StatefulWidget {
  const SafeUntilPaydayCard({super.key, required this.currencies, this.load, this.onSchedule, this.onReconcile, this.version = 0});

  /// Changes when the figures were reloaded or the plan saved: the card asks again, in the currency it's showing.
  final int version;

  /// The account's currencies, the first one shown to start with.
  final List<String> currencies;
  final Future<SafeUntilPayday> Function(String currency)? load;
  final VoidCallback? onSchedule;
  final VoidCallback? onReconcile;

  @override
  State<SafeUntilPaydayCard> createState() => _SafeUntilPaydayCardState();
}

class _SafeUntilPaydayCardState extends State<SafeUntilPaydayCard> with RebuildsOnAmountsHidden {
  late String _currency = widget.currencies.first;
  SafeUntilPayday? _safe;
  bool _failed = false;
  int _question = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(SafeUntilPaydayCard old) {
    super.didUpdateWidget(old);
    if (!widget.currencies.contains(_currency)) _currency = widget.currencies.first;
    if (widget.version != old.version) _load();
  }

  Future<void> _load() async {
    // Only the latest question is answered: an older one, even for the same currency, may predate a saved plan.
    final asked = ++_question;
    final currency = _currency;
    setState(() {
      _safe = null;
      _failed = false;
    });
    try {
      final safe = await (widget.load ?? ApiClient.instance.getPayday)(currency);
      if (mounted && asked == _question) setState(() => _safe = safe);
    } catch (_) {
      if (mounted && asked == _question) setState(() => _failed = true);
    }
  }

  String _money(double v) => money(v, symbol: currencySymbol(_currency));

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final safe = _safe;
    return SurfaceCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Semantics(header: true, child: const Text('Safe until payday', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
        const SizedBox(height: 4),
        Text('Your everyday accounts, less what\'s due up to payday and the goal money in them. Your pay isn\'t counted.', style: TextStyle(fontSize: 13, color: c.muted)),
        if (widget.currencies.length > 1) ...[
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 4, children: [
            for (final code in widget.currencies)
              ChoiceChip(
                label: Text(code),
                selected: code == _currency,
                onSelected: (_) {
                  _currency = code;
                  _load();
                },
              ),
          ]),
        ],
        const SizedBox(height: 12),
        if (_failed) ...[
          Semantics(liveRegion: true, child: const Text('Couldn\'t work this out: your bills or balances didn\'t load.')),
          Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: _load, child: const Text('Try again'))),
        ] else if (safe == null)
          Text('Working it out…', style: TextStyle(color: c.muted))
        else if (!safe.known)
          Text(safe.hasSchedule ? 'The payday you typed has passed. Enter the next one.' : 'Set your payday to see what\'s safe to spend until then.')
        else
          ..._sum(c, safe),
        if (safe != null) ...[
          for (final warning in safe.warnings)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const SarvixIcon(SIcon.info, size: 18, semanticLabel: 'Check this'),
                const SizedBox(width: 8),
                Expanded(child: Text(warning, style: const TextStyle(fontSize: 13))),
              ]),
            ),
          if (safe.setAsides.isNotEmpty) ...[
            const SizedBox(height: 14),
            Semantics(header: true, child: const Text('Set aside from each payday', style: TextStyle(fontWeight: FontWeight.w600))),
            for (final s in safe.setAsides)
              _Line(
                label: s.name,
                detail: s.perPayday == null ? 'Still to find: no payday is known before ${s.targetDate}' : '${s.paydays} payday${s.paydays == 1 ? '' : 's'} before ${s.targetDate}',
                value: _money(s.perPayday ?? s.left),
              ),
          ],
        ],
        const SizedBox(height: 8),
        Wrap(spacing: 8, children: [
          if (widget.onSchedule != null) TextButton(onPressed: widget.onSchedule, child: const Text('Payday and plan')),
          if (widget.onReconcile != null) TextButton(onPressed: widget.onReconcile, child: const Text('Reconcile a statement')),
        ]),
      ]),
    );
  }

  List<Widget> _sum(AppColors c, SafeUntilPayday safe) {
    final short = safe.safe < 0;
    return [
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: short ? c.tintPeach : c.tintMint, borderRadius: BorderRadius.circular(16)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(short ? 'Short before payday' : 'Safe to spend until payday', style: const TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text('${_money(safe.safe.abs())}${short ? ' short' : ''}', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text('Payday ${safe.payday} · ${safe.days} day${safe.days == 1 ? '' : 's'}', style: const TextStyle(fontSize: 13)),
        ]),
      ),
      const SizedBox(height: 8),
      _Line(label: 'Balance', detail: safe.accounts.isEmpty ? null : safe.accounts.join(', '), value: _money(safe.balance)),
      _Line(label: 'Less due by payday', detail: safe.due.length == 1 ? '1 bill or renewal' : '${safe.due.length} bills and renewals', value: _money(-safe.dueTotal)),
      _Line(label: 'Less goal money in these accounts', detail: safe.reserves.isEmpty ? null : safe.reserves.join(', '), value: _money(-safe.reserveTotal)),
      for (final d in safe.due.take(6)) _Line(label: d.name, detail: '${d.overdue ? 'Overdue' : d.renewal ? 'Renewal' : 'Bill'} · ${d.date}', value: _money(d.amount), indent: true),
      if (safe.due.length > 6) Padding(padding: const EdgeInsets.only(left: 12, top: 4), child: Text('and ${safe.due.length - 6} more', style: TextStyle(fontSize: 12.5, color: c.muted))),
    ];
  }
}

/// A label (with its detail) and its amount. Side by side while they fit; with large text the amount goes underneath, so
/// neither is cut.
class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value, this.detail, this.indent = false});
  final String label, value;
  final String? detail;
  final bool indent;

  @override
  Widget build(BuildContext context) => MergeSemantics(
        child: Padding(
          padding: EdgeInsets.only(top: 8, left: indent ? 12 : 0),
          child: LayoutBuilder(builder: (context, box) {
            final text = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label),
              if (detail != null) Text(detail!, style: TextStyle(fontSize: 12.5, color: context.colors.muted)),
            ]);
            final amount = Text(value, style: const TextStyle(fontFeatures: [FontFeature.tabularFigures()]));
            if (MediaQuery.textScalerOf(context).scale(14) > 21 || box.maxWidth < 220) {
              return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [text, amount]);
            }
            return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: text), const SizedBox(width: 12), amount]);
          }),
        ),
      );
}
