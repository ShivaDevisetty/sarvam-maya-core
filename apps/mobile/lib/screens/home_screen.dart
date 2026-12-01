import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../data/sample.dart';
import '../models/account.dart';
import '../models/subscription.dart';
import '../models/transaction.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import '../theme/tokens.dart';
import '../widgets/category.dart';
import '../widgets/common.dart';
import '../widgets/live_state.dart';
import '../widgets/merchant_avatar.dart';

/// What Home shows from the site: recent transactions, subscriptions, and net worth (null with no accounts).
typedef _HomeData = ({
  List<ExpenseTransaction> txs,
  List<Subscription> subs,
  double? netWorth
});

/// Home: a drifting ambient gradient behind Sarvix's info bar and live transaction/subscription cards.
/// Signed in it shows only the account's own figures (placeholders until they load); signed out, sample ones.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with
        SingleTickerProviderStateMixin,
        RebuildsOnAmountsHidden,
        LiveLoad<HomeScreen, _HomeData> {
  late final _drift = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 18),
  )..repeat();

  List<ExpenseTransaction> _transactions = const [];
  List<Subscription> _subscriptions = const [];
  double? _liveNetWorth;

  @override
  String get cacheKey => 'home';

  @override
  void applyLive(_HomeData d) {
    _transactions = d.txs;
    _subscriptions = d.subs;
    _liveNetWorth = d.netWorth;
  }

  @override
  void initState() {
    super.initState();
    startLive(_fetch);
  }

  @override
  void dispose() {
    _drift.dispose();
    super.dispose();
  }

  Future<void> _loadData() => refreshLive(_fetch);

  // All three or none: a failure keeps the last real answer on screen instead of filling a gap with nothing.
  static Future<_HomeData> _fetch() async {
    final api = ApiClient.instance;
    // Future.wait throws the first failure itself (a record's .wait would wrap it), so its cause reaches the screen.
    final r = await Future.wait<Object>([
      api.getTransactions(limit: 5),
      api.getSubscriptions(),
      api.getAccounts(),
    ]);
    final txs = r[0] as List<ExpenseTransaction>;
    final subs = r[1] as List<Subscription>;
    final accounts = r[2] as List<ExpenseAccount>;
    double? nw;
    if (accounts.isNotEmpty) {
      var assets = 0.0;
      var debts = 0.0;
      for (final a in accounts) {
        if (a.kind == 'CREDIT' || a.kind == 'LOAN') {
          debts += a.balance.abs();
        } else {
          assets += a.balance;
        }
      }
      nw = assets - debts;
    }
    return (txs: txs, subs: subs, netWorth: nw);
  }

  List<ExpenseTransaction> get _effectiveTransactions {
    if (isLive) return _transactions;
    // Sample transactions for Look around (signed out)
    final now = DateTime.now();
    return [
      ExpenseTransaction(
        id: 'fb-1',
        type: 'EXPENSE',
        description: 'Groceries · Trader Joe\'s',
        merchant: 'Trader Joe\'s',
        currency: 'USD',
        amount: 112.40,
        date: now.subtract(const Duration(hours: 3)),
        accountId: 'acc-1',
        categoryName: 'Groceries',
        categoryIcon: 'groceries',
        categoryColor: '#66BB6A',
      ),
      ExpenseTransaction(
        id: 'fb-2',
        type: 'EXPENSE',
        description: 'Lunch · Chipotle',
        merchant: 'Chipotle',
        currency: 'USD',
        amount: 14.85,
        date: now.subtract(const Duration(days: 1)),
        accountId: 'acc-1',
        categoryName: 'Restaurants',
        categoryIcon: 'cutlery',
        categoryColor: '#FFA726',
      ),
      ExpenseTransaction(
        id: 'fb-3',
        type: 'INCOME',
        description: 'Monthly Salary',
        currency: 'USD',
        amount: 4200.00,
        date: now.subtract(const Duration(days: 2)),
        accountId: 'acc-2',
        categoryName: 'Salary',
        categoryIcon: 'wallet',
        categoryColor: '#42A5F5',
      ),
      ExpenseTransaction(
        id: 'fb-4',
        type: 'EXPENSE',
        description: 'Uber Ride',
        merchant: 'Uber',
        currency: 'USD',
        amount: 24.50,
        date: now.subtract(const Duration(days: 3)),
        accountId: 'acc-1',
        categoryName: 'Transportation',
        categoryIcon: 'car',
        categoryColor: '#26C6DA',
      ),
    ];
  }

  List<Subscription> get _effectiveSubscriptions {
    if (isLive) return _subscriptions;
    final now = DateTime.now();
    return [
      Subscription(
        id: 'fb-sub-1',
        name: 'Netflix Premium',
        amount: 15.49,
        currency: 'USD',
        billingCycle: 'monthly',
        nextRenewal: now.add(const Duration(days: 6)),
      ),
      Subscription(
        id: 'fb-sub-2',
        name: 'Spotify Family',
        amount: 16.99,
        currency: 'USD',
        billingCycle: 'monthly',
        nextRenewal: now.add(const Duration(days: 14)),
      ),
    ];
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

  @override
  Widget build(BuildContext context) {
    if (Motion.reduced && _drift.isAnimating) _drift.stop();
    if (!Motion.reduced && !_drift.isAnimating) _drift.repeat();

    final c = context.colors;
    final now = DateTime.now();
    final yearEnd = DateTime(now.year, 12, 31);
    final daysLeft = yearEnd.difference(now).inDays + 1;
    final yearDone = 1 -
        daysLeft /
            (DateTime(now.year + 1).difference(DateTime(now.year)).inDays);
    final width = MediaQuery.sizeOf(context).width;
    final narrow = width < 700;

    final txs = _effectiveTransactions;
    final subs = _effectiveSubscriptions;

    return Stack(
      fit: StackFit.expand,
      children: [
        // Background: two soft drifting blobs of the palette accents
        AnimatedBuilder(
          animation: _drift,
          builder: (context, _) {
            final a = _drift.value * 2 * math.pi;
            return DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment(math.cos(a) * .6, math.sin(a) * .5),
                  radius: 1.3,
                  colors: [
                    AppColors.mix(c.bg, c.accent, .55),
                    AppColors.mix(c.bg, c.accent2, .35),
                    c.bg,
                  ],
                  stops: const [0, .45, 1],
                ),
              ),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: RadialGradient(
                    center: Alignment(math.sin(a) * -.7, math.cos(a) * .6),
                    radius: .9,
                    colors: [
                      AppColors.mix(c.bg, AppColors.chart[5], .35),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            );
          },
        ),
        RefreshIndicator(
          onRefresh: _loadData,
          color: c.accent,
          backgroundColor: c.surface,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    const HideAmountsButton(),
                    const SizedBox(width: 8),
                    Flexible(child: Glass(
                      radius: Radii.pill,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 10,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.search_rounded,
                            size: 18,
                            color: c.accent,
                          ),
                          const SizedBox(width: 8),
                          Flexible(child: Text(
                            'Quick Command',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: c.text,
                              fontWeight: FontWeight.w600,
                            ),
                          )),
                        ],
                      ),
                    )
                        .animate()
                        .fadeIn(duration: Motion.slow)
                        .slideX(begin: .1, end: 0, curve: Motion.ease)),
                  ],
                ),
                const SizedBox(height: 28),
                Text(
                  'Good ${now.hour < 12 ? 'morning' : now.hour < 17 ? 'afternoon' : 'evening'}',
                  style: Theme.of(context)
                      .textTheme
                      .displaySmall
                      ?.copyWith(color: c.text),
                )
                    .animate()
                    .fadeIn(duration: Motion.slow, delay: Motion.delay(120))
                    .slideY(begin: .2, end: 0, curve: Motion.ease),
                const SizedBox(height: 18),
                if (isLive)
                  LiveStatus(
                      loadedAt: loadedAt,
                      failure: failure,
                      loading: loading,
                      onRetry: _loadData),
                Glass(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: GridView(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    // Each cell is as tall as its three lines at this text size (four with large text, when the label wraps).
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: narrow ? 2 : 4,
                      mainAxisExtent: 30 +
                          MediaQuery.textScalerOf(context).scale(12) * (MediaQuery.textScalerOf(context).scale(1) > 1.15 ? 4.6 : 2.9) +
                          MediaQuery.textScalerOf(context).scale(26) * 1.4,
                    ),
                    children: [
                      _InfoCell(
                        label: 'Date and time',
                        value: Text(_hhmm(now), style: _big(c)),
                        sub: _dayLine(now),
                      ),
                      _InfoCell(
                        label: 'Days left in ${now.year}',
                        value: CountUp(
                          daysLeft.toDouble(),
                          format: (v) => '${v.round()} days',
                          style: _big(c),
                        ),
                        sub: '${(yearDone * 100).round()}% of ${now.year} done',
                      ),
                      // The phone has no reminders from the site yet: signed in it says so instead of the sample.
                      _InfoCell(
                        label: 'Reminders',
                        value: isLive
                            ? Text('—', style: _big(c))
                            : CountUp(
                                reminders.today.toDouble(),
                                format: (v) => '${v.round()} today',
                                style: _big(c),
                              ),
                        sub: isLive
                            ? 'Not on the phone yet'
                            : 'Next: ${reminders.next}',
                      ),
                      _InfoCell(
                        label: 'Net worth',
                        value: !isLive || _liveNetWorth != null
                            ? CountUp(
                                isLive ? _liveNetWorth! : netWorth.netWorth,
                                format: money,
                                style: _big(c),
                                duration: Motion.chart,
                              )
                            : awaitingFirst
                                ? const Shimmer(
                                    label: 'Loading net worth',
                                    child: Skeleton(width: 120, height: 26),
                                  )
                                : Text('—', style: _big(c)),
                        sub: !isLive || _liveNetWorth != null || awaitingFirst
                            ? 'Bank, cards, loans and investments'
                            : failedFirst
                                ? "Couldn't load"
                                : 'No accounts yet',
                      ),
                    ],
                  ),
                )
                    .animate()
                    .fadeIn(duration: Motion.slow, delay: Motion.delay(200))
                    .slideY(
                      begin: .25,
                      end: 0,
                      duration: Motion.slow,
                      curve: Motion.ease,
                    ),
                const SizedBox(height: 18),
                // Recent transactions: placeholders until the first answer, why it failed, or the list.
                (awaitingFirst
                        ? const SkeletonCard(
                            rows: 4, label: 'Loading recent transactions')
                        : failedFirst
                            ? LoadFailedCard(
                                failure: failure!,
                                onRetry: _loadData,
                                what: 'your transactions')
                            : SurfaceCard(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Expanded(child: Text(
                                          'Recent transactions',
                                          style: Theme.of(context)
                                              .textTheme
                                              .titleMedium,
                                        )),
                                        Text(
                                          loading
                                              ? 'Refreshing…'
                                              : '${txs.length} recent',
                                          style: TextStyle(
                                              fontSize: 12, color: c.muted),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 12),
                                    if (txs.isEmpty)
                                      Text(
                                          'No transactions yet. Add one in Budget on the web.',
                                          style: TextStyle(
                                              fontSize: 13.5, color: c.muted)),
                                    for (final tx in txs)
                                      Padding(
                                        padding: const EdgeInsets.symmetric(
                                            vertical: 6),
                                        child: Row(
                                          children: [
                                            CategoryTile(
                                              icon: tx.categoryIcon ??
                                                  listLook(tx.categoryName ??
                                                          tx.description)
                                                      .icon,
                                              colour: _parseColor(
                                                tx.categoryColor,
                                                Color(listLook(
                                                        tx.categoryName ??
                                                            tx.description)
                                                    .colour),
                                              ),
                                              size: 38,
                                            ),
                                            const SizedBox(width: 12),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    tx.description.isNotEmpty
                                                        ? tx.description
                                                        : (tx.merchant ??
                                                            'Expense'),
                                                    style: const TextStyle(
                                                      fontWeight:
                                                          FontWeight.w600,
                                                      fontSize: 14,
                                                    ),
                                                    maxLines: 1,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                  ),
                                                  const SizedBox(height: 2),
                                                  Text(
                                                    _formatTxDate(tx.date),
                                                    style: TextStyle(
                                                      color: c.muted,
                                                      fontSize: 12,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            Amount(
                                              money(tx.amount,
                                                  symbol: currencySymbol(tx.currency)),
                                              incoming: tx.type == 'INCOME',
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w600,
                                                fontSize: 14,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                  ],
                                ),
                              ))
                    .animate()
                    .fadeIn(duration: Motion.slow, delay: Motion.delay(280))
                    .slideY(begin: .15, end: 0, curve: Motion.ease),
                if (subs.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  // Active Subscriptions Card
                  SurfaceCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(child: Text(
                              'Active subscriptions',
                              style: Theme.of(context).textTheme.titleMedium,
                            )),
                            Text(
                              '${subs.length} active',
                              style: TextStyle(fontSize: 12, color: c.muted),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        for (final sub in subs.take(3))
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6),
                            child: Row(
                              children: [
                                MerchantAvatar(name: sub.name, size: 38),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        sub.name,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                          fontSize: 14,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        sub.nextRenewal != null
                                            ? 'Renews ${_formatTxDate(sub.nextRenewal!)} · ${sub.billingCycle}'
                                            : sub.billingCycle,
                                        style: TextStyle(
                                          color: c.muted,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Text(
                                  money(sub.amount,
                                      symbol:
                                          currencySymbol(sub.currency)),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    fontSize: 14,
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  )
                      .animate()
                      .fadeIn(duration: Motion.slow, delay: Motion.delay(340))
                      .slideY(begin: .15, end: 0, curve: Motion.ease),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  static TextStyle _big(AppColors c) => TextStyle(
        fontSize: 26,
        fontWeight: FontWeight.w700,
        color: c.text,
        fontFeatures: const [FontFeature.tabularFigures()],
      );

  static String _hhmm(DateTime d) =>
      '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

  static String _dayLine(DateTime d) {
    const days = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ];
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${days[d.weekday - 1]}, ${d.day} ${months[d.month - 1]}';
  }

  static String _formatTxDate(DateTime d) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${months[d.month - 1]} ${d.day}';
  }
}

class _InfoCell extends StatelessWidget {
  const _InfoCell({
    required this.label,
    required this.value,
    required this.sub,
  });
  final String label, sub;
  final Widget value;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label, style: TextStyle(fontSize: 12, color: c.muted)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: value,
          ),
          const SizedBox(height: 2),
          Text(
            sub,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 12, color: c.muted),
          ),
        ],
      ),
    );
  }
}
