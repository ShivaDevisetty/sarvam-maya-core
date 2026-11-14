import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

import '../data/sample.dart';
import '../models/account.dart';
import '../models/transaction.dart';
import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/merchant_avatar.dart';

/// Net Worth: personal wallets whose cards fan out on hover/tap, stat cards that count up, and a donut breakdown.
/// Connected to live accounts and cash flow via ApiClient with graceful offline fallback.
class NetWorthScreen extends StatefulWidget {
  const NetWorthScreen({super.key});

  @override
  State<NetWorthScreen> createState() => _NetWorthScreenState();
}

class _NetWorthScreenState extends State<NetWorthScreen>
    with RebuildsOnAmountsHidden {
  bool _shown = false;
  bool _loading = false;

  double _netWorth = netWorth.netWorth;
  double _assets = netWorth.assets;
  double _liabilities = netWorth.liabilities;
  double _investments = netWorth.investments;
  double _cash = netWorth.cash;
  double _change = netWorth.change;

  List<Wallet> _wallets = wallets;
  List<(String, double)> _moneySplit = moneySplit;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => mounted ? setState(() => _shown = true) : null,
    );
    _loadData();
  }

  Future<void> _loadData() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final accountsFuture = ApiClient.instance.getAccounts();
      final txsFuture = ApiClient.instance.getTransactions(limit: 50);

      final results = await Future.wait([
        accountsFuture.catchError((_) => <ExpenseAccount>[]),
        txsFuture.catchError((_) => <ExpenseTransaction>[]),
      ]);

      final accounts = results[0] as List<ExpenseAccount>;
      final txs = results[1] as List<ExpenseTransaction>;

      if (accounts.isNotEmpty && mounted) {
        _computeNetWorth(accounts, txs);
      }
    } catch (_) {
      // Graceful fallback to initial values
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Color _parseColor(String? hex, Color fallback) {
    if (hex == null || hex.isEmpty) return fallback;
    final clean = hex.replaceAll('#', '');
    if (clean.length == 6) {
      final v = int.tryParse('FF$clean', radix: 16);
      if (v != null) return Color(v);
    }
    return fallback;
  }

  void _computeNetWorth(
      List<ExpenseAccount> accounts, List<ExpenseTransaction> txs) {
    var bankTotal = 0.0;
    var investTotal = 0.0;
    var cashTotal = 0.0;
    var debtTotal = 0.0;
    var otherTotal = 0.0;

    final creditCards = <WalletCard>[];
    final bankCards = <WalletCard>[];
    final otherCards = <WalletCard>[];

    for (final a in accounts) {
      final last4 =
          a.id.length >= 4 ? a.id.substring(a.id.length - 4) : '0000';
      if (a.kind == 'CREDIT' || a.kind == 'LOAN') {
        final bal = a.balance.abs();
        debtTotal += bal;
        creditCards.add(WalletCard(a.name, last4, bal,
            _parseColor(a.color, const Color(0xFF2563EB)).toARGB32()));
      } else if (a.kind == 'INVESTMENT') {
        investTotal += a.balance;
        otherCards.add(WalletCard(a.name, last4, a.balance,
            _parseColor(a.color, const Color(0xFF1D4ED8)).toARGB32()));
      } else if (a.kind == 'CASH') {
        cashTotal += a.balance;
        bankCards.add(WalletCard(a.name, last4, a.balance,
            _parseColor(a.color, const Color(0xFF14B8A6)).toARGB32()));
      } else if (a.kind == 'SAVINGS' || a.kind == 'DEBIT') {
        bankTotal += a.balance;
        bankCards.add(WalletCard(a.name, last4, a.balance,
            _parseColor(a.color, const Color(0xFF30A46C)).toARGB32()));
      } else {
        otherTotal += a.balance;
        otherCards.add(WalletCard(a.name, last4, a.balance,
            _parseColor(a.color, const Color(0xFF0E7C66)).toARGB32()));
      }
    }

    final assets = bankTotal + investTotal + cashTotal + otherTotal;
    final liabilities = debtTotal;
    final net = assets - liabilities;

    var change = 0.0;
    if (txs.isNotEmpty) {
      for (final t in txs) {
        if (t.type == 'INCOME') change += t.amount;
        if (t.type == 'EXPENSE') change -= t.amount;
      }
    } else {
      change = netWorth.change;
    }

    final totalAssetsForSplit = assets > 0 ? assets : 1.0;
    final liveSplit = [
      (
        'Bank accounts',
        (bankTotal / totalAssetsForSplit * 100).clamp(0.0, 100.0)
      ),
      (
        'Investments',
        (investTotal / totalAssetsForSplit * 100).clamp(0.0, 100.0)
      ),
      ('Cash', (cashTotal / totalAssetsForSplit * 100).clamp(0.0, 100.0)),
      ('Other', (otherTotal / totalAssetsForSplit * 100).clamp(0.0, 100.0)),
    ];

    final liveWallets = <Wallet>[
      Wallet(
          'Credit cards',
          'Total balance owed',
          creditCards.isNotEmpty ? creditCards : wallets[0].cards,
          0xFF1B1F27),
      Wallet(
          'Debit & bank',
          'Total bank balance',
          bankCards.isNotEmpty ? bankCards : wallets[1].cards,
          0xFF1E3326),
      Wallet(
          'Everything else',
          'Total other balance',
          otherCards.isNotEmpty ? otherCards : wallets[2].cards,
          0xFF3A2418),
    ];

    setState(() {
      _netWorth = net;
      _assets = assets;
      _liabilities = liabilities;
      _investments = investTotal;
      _cash = cashTotal;
      _change = change;
      _wallets = liveWallets;
      _moneySplit = liveSplit;
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final stats = [
      (
        'Net worth',
        _netWorth,
        'calculated live',
        c.tintMint,
      ),
      ('Assets', _assets, 'total across accounts', c.tintSky),
      ('Liabilities', _liabilities, 'cards · loans', c.tintPink),
      ('Investments', _investments, 'active portfolio', c.tintPeach),
      ('Cash on hand', _cash, 'bank + cash', c.tintYellow),
    ];

    return PageFrame(
      title: 'Net Worth',
      actions: const HideAmountsButton(),
      subtitle: _loading
          ? 'Refreshing from server…'
          : 'Computed dynamically from live account balances and cash flow',
      onRefresh: _loadData,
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
                    for (var i = 0; i < _wallets.length; i++)
                      _WalletView(wallet: _wallets[i]).enter(i + 1),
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
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 4,
                      children: [
                        if (i == 0)
                          Amount(money(_change),
                              incoming: _change >= 0,
                              style: const TextStyle(fontSize: 13)),
                        Text(stats[i].$3,
                            style: Theme.of(context).textTheme.bodySmall),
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
                      for (var i = 0; i < _moneySplit.length; i++)
                        PieChartSectionData(
                          value: _shown
                              ? _moneySplit[i].$2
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
                    for (var i = 0; i < _moneySplit.length; i++)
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
                            Expanded(child: Text(_moneySplit[i].$1)),
                            Text(
                              '${_moneySplit[i].$2.round()}%',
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
                MerchantAvatar(name: card.name, size: 22),
                const SizedBox(width: 8),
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
