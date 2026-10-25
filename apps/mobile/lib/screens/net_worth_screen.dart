import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

import '../data/sample.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Net Worth: three wallets whose cards fan out on hover (or tap on a phone), stat cards that count up, and a
/// donut that grows in.
class NetWorthScreen extends StatefulWidget {
  const NetWorthScreen({super.key});

  @override
  State<NetWorthScreen> createState() => _NetWorthScreenState();
}

class _NetWorthScreenState extends State<NetWorthScreen> {
  bool _shown = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => mounted ? setState(() => _shown = true) : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final stats = [
      (
        'Net worth',
        netWorth.netWorth,
        'in 5 months',
        c.tintMint,
      ),
      ('Assets', netWorth.assets, '77% is yours after debts', c.tintSky),
      ('Liabilities', netWorth.liabilities, 'cards · loans', c.tintPink),
      ('Investments', netWorth.investments, '2 accounts', c.tintPeach),
      ('Cash on hand', netWorth.cash, 'bank + cash', c.tintYellow),
    ];
    return PageFrame(
      title: 'Net Worth',
      subtitle: 'Everything is entered by hand. Hover or tap a wallet to fan out its cards.',
      children: [
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Personal wallets',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 4),
              Text(
                'Each wallet keeps its own cards and balance.',
                style: Theme.of(context).textTheme.bodySmall,
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: Wrap(
                  spacing: 22,
                  runSpacing: 22,
                  alignment: WrapAlignment.spaceEvenly,
                  children: [
                    for (var i = 0; i < wallets.length; i++)
                      _WalletView(wallet: wallets[i]).enter(i + 1),
                  ],
                ),
              ),
            ],
          ),
        ).enter(1),
        const SizedBox(height: 14),
        Tiles(
          minWidth: 190,
          children: [
            for (var i = 0; i < stats.length; i++)
              SurfaceCard(
                color: stats[i].$4,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      stats[i].$1,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const SizedBox(height: 8),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: CountUp(
                        stats[i].$2,
                        format: money,
                        duration: Motion.chart,
                        style: const TextStyle(
                          fontSize: 24,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    // The net worth's change is money in, with Cashew's arrow (i == 0).
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 4,
                      children: [
                        if (i == 0) Amount(money(netWorth.change), incoming: netWorth.change >= 0, style: const TextStyle(fontSize: 13)),
                        Text(stats[i].$3, style: Theme.of(context).textTheme.bodySmall),
                      ],
                    ),
                  ],
                ),
              ).enter(i + 4),
          ],
        ),
        const SizedBox(height: 14),
        SurfaceCard(
          child: Row(
            children: [
              SizedBox(
                width: 160,
                height: 160,
                child: PieChart(
                  duration: Motion.chart,
                  curve: Motion.ease,
                  PieChartData(
                    centerSpaceRadius: 44,
                    sectionsSpace: 2,
                    startDegreeOffset: -90,
                    sections: [
                      for (var i = 0; i < moneySplit.length; i++)
                        PieChartSectionData(
                          value: _shown
                              ? moneySplit[i].$2
                              : (i == 0 ? 1 : .0001),
                          color: AppColors.chart[[1, 0, 2, 5][i]],
                          radius: _shown ? 28 : 8,
                          showTitle: false,
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 22),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Where the money sits',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 10),
                    for (var i = 0; i < moneySplit.length; i++)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          children: [
                            Container(
                              width: 10,
                              height: 10,
                              decoration: BoxDecoration(
                                color: AppColors.chart[[1, 0, 2, 5][i]],
                                borderRadius: BorderRadius.circular(3),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(child: Text(moneySplit[i].$1)),
                            Text(
                              '${moneySplit[i].$2.round()}%',
                              style: TextStyle(color: c.muted),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ).enter(9),
      ],
    );
  }
}

/// A leather wallet with its cards tucked in. On hover/tap the cards rise and fan out, and the total shows.
class _WalletView extends StatefulWidget {
  const _WalletView({required this.wallet});
  final Wallet wallet;

  @override
  State<_WalletView> createState() => _WalletViewState();
}

class _WalletViewState extends State<_WalletView> {
  bool _open = false, _hover = false;

  @override
  Widget build(BuildContext context) {
    final w = widget.wallet;
    final leather = Color(w.leatherValue);
    const width = 270.0, height = 210.0;
    final n = w.cards.length;
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      onEnter: (_) => setState(() => _open = _hover = true),
      onExit: (_) => setState(() => _open = _hover = false),
      child: Semantics(
        button: true,
        label: '${w.title} wallet, $n cards',
        excludeSemantics: !_open,
        child: GestureDetector(
          // A mouse already opened it on hover; touch has no hover, so a tap toggles.
          onTap: () => setState(() => _open = _hover || !_open),
          child: Column(
            children: [
              Text(
                w.title.toUpperCase(),
                style: TextStyle(
                  fontSize: 11.5,
                  letterSpacing: 1.4,
                  fontWeight: FontWeight.w700,
                  color: context.colors.muted,
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: width,
                height: height + 40,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    for (var i = 0; i < n; i++)
                      AnimatedPositioned(
                        duration: Motion.slow,
                        curve: Motion.ease,
                        left: 22 + (_open ? (i - (n - 1) / 2) * 34 : 0),
                        right: 22 - (_open ? (i - (n - 1) / 2) * 34 : 0),
                        top: _open ? 4.0 + i * 16 : 36.0 + i * 10,
                        height: 96,
                        child: AnimatedRotation(
                          duration: Motion.slow,
                          curve: Motion.ease,
                          turns: _open ? (i - (n - 1) / 2) * .018 : 0,
                          child: _CardFace(card: w.cards[i]),
                        ),
                      ),
                    // The wallet pocket, in front of the cards.
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: height - 70,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: leather,
                          borderRadius: BorderRadius.circular(26),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: .28),
                              blurRadius: 18,
                              offset: const Offset(0, 10),
                            ),
                          ],
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              AppColors.mix(leather, Colors.white, .08),
                              leather,
                            ],
                          ),
                        ),
                        child: Container(
                          margin: const EdgeInsets.all(9),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: .18),
                              width: 1.4,
                            ),
                          ),
                          alignment: Alignment.center,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              AnimatedSwitcher(
                                duration: Motion.medium,
                                child: _open
                                    ? CountUp(
                                        w.total,
                                        key: const ValueKey('total'),
                                        format: money,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 22,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      )
                                    : const Text(
                                        '• • • • • •',
                                        key: ValueKey('hidden'),
                                        style: TextStyle(
                                          color: Colors.white70,
                                          fontSize: 18,
                                          letterSpacing: 2,
                                        ),
                                      ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                w.label,
                                style: const TextStyle(
                                  color: Colors.white70,
                                  fontSize: 12.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              AnimatedOpacity(
                duration: Motion.medium,
                opacity: _open ? 0 : 1,
                child: Text(
                  'Hover or tap to reveal',
                  style: TextStyle(
                    fontSize: 12,
                    fontStyle: FontStyle.italic,
                    color: context.colors.muted,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CardFace extends StatelessWidget {
  const _CardFace({required this.card});
  final WalletCard card;

  @override
  Widget build(BuildContext context) {
    final bg = Color(card.colorValue);
    final onBg = bg.computeLuminance() > .5
        ? const Color(0xFF14213D)
        : Colors.white;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        gradient: LinearGradient(
          colors: [AppColors.mix(bg, Colors.white, .12), bg],
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: .2),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    card.name.toUpperCase(),
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: onBg,
                      fontWeight: FontWeight.w800,
                      fontSize: 12,
                      letterSpacing: .8,
                    ),
                  ),
                ),
                Container(
                  width: 26,
                  height: 18,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(color: onBg.withValues(alpha: .5)),
                  ),
                ),
              ],
            ),
            const Spacer(),
            Text(
              '•••• ${card.last4}',
              style: TextStyle(
                color: onBg.withValues(alpha: .85),
                fontSize: 12.5,
                letterSpacing: 1.2,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
