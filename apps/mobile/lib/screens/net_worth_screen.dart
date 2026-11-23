import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

import '../data/sample.dart';
import '../models/account.dart';
import '../models/transaction.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/expandable_card.dart';
import '../widgets/live_state.dart';
import '../widgets/merchant_avatar.dart';

/// What Wealth shows from the site.
typedef _WealthData = ({
  List<ExpenseAccount> accounts,
  List<ExpenseTransaction> txs
});

/// Net Worth: personal wallets whose cards fan out on hover/tap, stat cards that count up, and a donut breakdown.
/// Signed in it shows only the account's own balances (placeholders until they load, the last real ones if a
/// refresh fails); signed out (Look around), the sample figures.
class NetWorthScreen extends StatefulWidget {
  const NetWorthScreen({super.key});

  @override
  State<NetWorthScreen> createState() => _NetWorthScreenState();
}

class _NetWorthScreenState extends State<NetWorthScreen>
    with RebuildsOnAmountsHidden, LiveLoad<NetWorthScreen, _WealthData> {
  bool _shown = false;

  double _netWorth = netWorth.netWorth;
  double _assets = netWorth.assets;
  double _liabilities = netWorth.liabilities;
  double _investments = netWorth.investments;
  double _cash = netWorth.cash;
  double _change = netWorth.change;

  List<Wallet> _wallets = wallets;
  List<(String, double)> _moneySplit = moneySplit;
  Map<String, double> _netByCurrency = const {};
  double? _convertedNetWorth;
  String? _fxNote;
  bool _fxLoading = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => mounted ? setState(() => _shown = true) : null,
    );
    startLive(_fetch);
  }

  @override
  String get cacheKey => 'wealth';

  Future<void> _loadData() => refreshLive(_fetch);

  // Content that replaces placeholders fades in at once: a stagger would leave the lower blocks blank for a moment.
  int _e(int i) => placeholdersShown ? 0 : i;

  // Both or neither: a failure keeps the last real answer on screen.
  static Future<_WealthData> _fetch() async {
    final api = ApiClient.instance;
    final r = await Future.wait<Object>(
        [api.getAccounts(), api.getTransactions(limit: 50)]);
    return (
      accounts: r[0] as List<ExpenseAccount>,
      txs: r[1] as List<ExpenseTransaction>
    );
  }

  @override
  void applyLive(_WealthData d) => _computeNetWorth(d.accounts, d.txs);

  bool get _noAccounts => isLive && (live?.accounts.isEmpty ?? false);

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
    final netByCurrency = <String, double>{};

    final creditCards = <WalletCard>[];
    final bankCards = <WalletCard>[];
    final otherCards = <WalletCard>[];

    for (final a in accounts) {
      // The site sends no account number, and a database id's tail would only look like one.
      const String? last4 = null;
      final signedBalance = (a.kind == 'CREDIT' || a.kind == 'LOAN')
          ? -a.balance.abs()
          : a.balance;
      netByCurrency[a.currency] =
          (netByCurrency[a.currency] ?? 0) + signedBalance;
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
    for (final t in txs) {
      if (t.type == 'INCOME') change += t.amount;
      if (t.type == 'EXPENSE') change -= t.amount;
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
      Wallet('Credit cards', 'Total balance owed', creditCards, 0xFF1B1F27),
      Wallet('Debit & bank', 'Total bank balance', bankCards, 0xFF1E3326),
      Wallet('Everything else', 'Total other balance', otherCards, 0xFF3A2418),
    ];

    _netWorth = net;
    _assets = assets;
    _liabilities = liabilities;
    _investments = investTotal;
    _cash = cashTotal;
    _change = change;
    _wallets = liveWallets;
    _moneySplit = liveSplit;
    _netByCurrency = netByCurrency;
  }

  Future<void> _loadConverted() async {
    setState(() => _fxLoading = true);
    try {
      final fx = await ApiClient.instance.getFx();
      final rates = (fx['rates'] as Map).map(
          (key, value) => MapEntry(key.toString(), (value as num).toDouble()));
      var total = 0.0;
      for (final entry in _netByCurrency.entries) {
        final rate = entry.key == 'USD' ? 1.0 : rates[entry.key];
        if (rate == null || rate <= 0) {
          throw StateError('No ${entry.key} rate available');
        }
        total += entry.value / rate;
      }
      if (mounted) {
        setState(() {
          _convertedNetWorth = total;
          _fxNote =
              'Converted to USD · ${fx['stale'] == true ? 'last known rate' : 'current cached rate'} · ${fx['asOf'] ?? 'unknown date'}';
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _fxNote =
            'Conversion unavailable: ${error is StateError ? error.message : 'rate service unavailable'}');
      }
    } finally {
      if (mounted) setState(() => _fxLoading = false);
    }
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
      title: 'Wealth',
      actions: const HideAmountsButton(),
      subtitle: !isLive
          ? 'Sample figures. Sign in to see yours.'
          : awaitingFirst
              ? 'Loading your balances…'
              : loading
                  ? 'Refreshing from server…'
                  : live != null
                      ? 'From your account balances and cash flow'
                      : null,
      onRefresh: _loadData,
      children: [
        if (isLive)
          LiveStatus(
              loadedAt: loadedAt,
              failure: failure,
              loading: loading,
              onRetry: _loadData),
        if (awaitingFirst) ...[
          const SkeletonCard(block: 200, label: 'Loading your wallets')
              .enter(1),
          const SizedBox(height: 14),
          Tiles(minWidth: 190, children: [
            for (var i = 0; i < 5; i++) const SkeletonTile().enter(i + 2),
          ]),
        ] else if (failedFirst)
          LoadFailedCard(
              failure: failure!, onRetry: _loadData, what: 'your balances')
        else if (_noAccounts)
          const EmptyNote(
            icon: Icons.account_balance_wallet_rounded,
            title: 'No accounts yet',
            body:
                'Add your bank accounts, cards and investments in Budget on the web, and your net worth shows here.',
          ).enter(_e(1))
        else ...[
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
                        _WalletView(wallet: _wallets[i]).enter(_e(i + 1)),
                    ],
                  ),
                ),
              ],
            ),
          ).enter(_e(1)),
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
                ).enter(_e(i + 4)),
            ],
          ),
          if (isLive)
            SurfaceCard(
              child: Row(children: [
                Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                      Text('Converted net worth',
                          style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 4),
                      Text(
                          _convertedNetWorth == null
                              ? 'Native balances stay grouped by currency.'
                              : money(_convertedNetWorth!),
                          style: const TextStyle(
                              fontSize: 22, fontWeight: FontWeight.w800)),
                      if (_fxNote != null)
                        Text(_fxNote!,
                            style: Theme.of(context).textTheme.bodySmall),
                    ])),
                TextButton(
                    onPressed: _fxLoading ? null : _loadConverted,
                    child: Text(_fxLoading ? 'Loading…' : 'Convert to USD')),
              ]),
            ).enter(_e(9)),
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
          ).enter(_e(9)),
          const SizedBox(height: 22),
          Text('Accounts', style: Theme.of(context).textTheme.titleMedium)
              .enter(_e(10)),
          const SizedBox(height: 10),
          for (final (i, (w, card)) in [
            for (final w in _wallets)
              for (final card in w.cards) (w, card)
          ].indexed)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _AccountCard(
                wallet: w,
                card: card,
                total: w.title == 'Credit cards' ? _liabilities : _assets,
                owed: w.title == 'Credit cards',
              ).enter(_e(11 + (i < 4 ? i : 4))),
            ),
        ],
      ],
    );
  }
}

/// One account in Wealth's list: its name, group and balance; open it for what it owes or holds, its share, and its
/// id masked to the last four characters. Amounts follow the Hide amounts switch.
class _AccountCard extends StatelessWidget {
  const _AccountCard({
    required this.wallet,
    required this.card,
    required this.total,
    required this.owed,
  });
  final Wallet wallet;
  final WalletCard card;
  final double total;
  final bool owed;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final share = total > 0 ? (card.balance / total * 100).round() : 0;
    return ExpandableCard(
      header: Row(
        children: [
          MerchantAvatar(name: card.name, size: 38),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(card.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w600)),
                Text(wallet.title,
                    style: TextStyle(color: c.muted, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(money(card.balance),
              style: const TextStyle(
                  fontWeight: FontWeight.w600,
                  fontFeatures: [FontFeature.tabularFigures()])),
        ],
      ),
      details: Column(
        children: [
          DetailRow(owed ? 'Owed' : 'Balance', money(card.balance)),
          DetailRow(owed ? 'Share of what you owe' : 'Share of your assets',
              '$share%'),
          if (card.last4 != null) DetailRow('Ends in', maskTail(card.last4!)),
        ],
      ),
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
    final onBg =
        bg.computeLuminance() > .5 ? const Color(0xFF14213D) : Colors.white;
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
              card.last4 == null ? 'Account' : maskTail(card.last4!),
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
