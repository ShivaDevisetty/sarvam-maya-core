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
                // Quick Command waits for a phone search over the site's records (docs/pending.md); the drawer's
                // Search (☰) finds pages meanwhile.
                const Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [HideAmountsButton()],
                ),
                const SizedBox(height: 24),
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
                const SizedBox(height: 4),
                Text(
                  _dayLine(now),
                  style: Theme.of(context)
                      .textTheme
                      .bodyLarge
                      ?.copyWith(color: c.muted),
                )
                    .animate()
                    .fadeIn(duration: Motion.slow, delay: Motion.delay(160)),
                const SizedBox(height: 20),
                if (isLive)
                  LiveStatus(
                      loadedAt: loadedAt,
                      failure: failure,
                      loading: loading,
                      onRetry: _loadData),
                // Net worth leads; the year and reminders sit under it, smaller.
                SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Net worth',
                          style: Theme.of(context).textTheme.bodySmall),
                      const SizedBox(height: 6),
                      // Full size always: a figure too wide for the card wraps between digit groups.
                      !isLive || _liveNetWorth != null
                          ? _Hero(
                              isLive ? _liveNetWorth! : netWorth.netWorth,
                              style: _hero(c),
                            )
                          : awaitingFirst
                              ? const Shimmer(
                                  label: 'Loading net worth',
                                  child: Skeleton(width: 180, height: 34),
                                )
                              : Text('—', style: _hero(c)),
                      const SizedBox(height: 4),
                      Text(
                        !isLive || _liveNetWorth != null || awaitingFirst
                            ? 'Bank, cards, loans and investments'
                            : failedFirst
                                ? "Couldn't load"
                                : 'No accounts yet',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 16),
                        child: Divider(height: 1),
                      ),
                      _StatPair(
                            first: _Stat(
                              label: 'Days left in ${now.year}',
                              value: CountUp(
                                daysLeft.toDouble(),
                                format: (v) => '${v.round()} days',
                                style: _stat(c),
                              ),
                              sub: '${(yearDone * 100).round()}% of the year done',
                            ),
                            // The phone has no reminders from the site yet: signed in it says so instead of the sample.
                            second: _Stat(
                              label: 'Reminders',
                              value: isLive
                                  ? Text('—', style: _stat(c))
                                  : CountUp(
                                      reminders.today.toDouble(),
                                      format: (v) => '${v.round()} today',
                                      style: _stat(c),
                                    ),
                              sub: isLive
                                  ? 'Not on the phone yet'
                                  : 'Next: ${reminders.next}',
                            ),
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
                const SizedBox(height: 16),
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
                                    _SectionHeader(
                                      'Recent transactions',
                                      loading
                                          ? 'Refreshing…'
                                          : '${txs.length} recent',
                                    ),
                                    const SizedBox(height: 8),
                                    if (txs.isEmpty)
                                      Text(
                                          'No transactions yet. Add one in Budget on the web.',
                                          style: Theme.of(context)
                                              .textTheme
                                              .bodySmall),
                                    for (final tx in txs)
                                      _ListRow(
                                        leading: CategoryTile(
                                          icon: pictureFor(tx.categoryIcon,
                                              tx.categoryName ?? tx.description),
                                          colour: _parseColor(
                                            tx.categoryColor,
                                            Color(listLook(tx.categoryName ??
                                                    tx.description)
                                                .colour),
                                          ),
                                          size: 40,
                                        ),
                                        title: tx.description.isNotEmpty
                                            ? tx.description
                                            : (tx.merchant ?? 'Expense'),
                                        subtitle: [
                                          _formatTxDate(tx.date),
                                          if (tx.categoryName != null &&
                                              tx.categoryName!.isNotEmpty)
                                            tx.categoryName!,
                                        ].join(' · '),
                                        amount: money(tx.amount,
                                            symbol: currencySymbol(tx.currency)),
                                        incoming: tx.type == 'INCOME',
                                      ),
                                  ],
                                ),
                              ))
                    .animate()
                    .fadeIn(duration: Motion.slow, delay: Motion.delay(280))
                    .slideY(begin: .15, end: 0, curve: Motion.ease),
                if (subs.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  SurfaceCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _SectionHeader(
                            'Active subscriptions', '${subs.length} active'),
                        const SizedBox(height: 8),
                        for (final sub in subs.take(3))
                          _ListRow(
                            leading: MerchantAvatar(name: sub.name, size: 40),
                            title: sub.name,
                            subtitle: sub.nextRenewal != null
                                ? 'Renews ${_formatTxDate(sub.nextRenewal!)} · ${sub.billingCycle}'
                                : sub.billingCycle,
                            amount: money(sub.amount,
                                symbol: currencySymbol(sub.currency)),
                            incoming: null,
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

  /// Net worth, the one figure the page leads with.
  static TextStyle _hero(AppColors c) => TextStyle(
        fontSize: 32,
        fontWeight: FontWeight.w700,
        height: 1.15,
        color: c.text,
        fontFeatures: const [FontFeature.tabularFigures()],
      );

  /// The smaller figures under it.
  static TextStyle _stat(AppColors c) => TextStyle(
        fontSize: 20,
        fontWeight: FontWeight.w700,
        height: 1.2,
        color: c.text,
        fontFeatures: const [FontFeature.tabularFigures()],
      );

  /// Every amount at the end of a list row.
  static const _amount = TextStyle(
    fontSize: 14,
    fontFeatures: [FontFeature.tabularFigures()],
  );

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

/// Net worth, counting up to [value] at full size. Only when the whole figure is wider than the card does it get
/// breaks between digit groups ([breakableNumber]), so it wraps instead of shrinking; otherwise it's the plain text.
class _Hero extends StatelessWidget {
  const _Hero(this.value, {required this.style});
  final double value;
  final TextStyle style;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        final painter = TextPainter(
          text: TextSpan(text: money(value), style: DefaultTextStyle.of(context).style.merge(style)),
          textScaler: MediaQuery.textScalerOf(context),
          textDirection: Directionality.of(context),
          maxLines: 1,
        )..layout();
        final wraps = painter.width > box.maxWidth;
        painter.dispose();
        return Semantics(
          container: true,
          label: money(value),
          excludeSemantics: true,
          child: CountUp(
            value,
            format: (v) => wraps ? breakableNumber(money(v)) : money(v),
            style: style,
            duration: Motion.chart,
          ),
        );
      });
}

/// A smaller figure under net worth: what it is, the figure, and one line of detail.
class _Stat extends StatelessWidget {
  const _Stat({
    required this.label,
    required this.value,
    required this.sub,
  });
  final String label, sub;
  final Widget value;

  @override
  Widget build(BuildContext context) {
    final small = Theme.of(context).textTheme.bodySmall;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: small),
        const SizedBox(height: 4),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: value,
        ),
        const SizedBox(height: 2),
        Text(sub, maxLines: 2, overflow: TextOverflow.ellipsis, style: small),
      ],
    );
  }
}

/// Two [_Stat]s side by side, or one under the other when a column would be narrower than about 11 characters
/// (a narrow phone, large text).
class _StatPair extends StatelessWidget {
  const _StatPair({required this.first, required this.second});
  final Widget first, second;

  @override
  Widget build(BuildContext context) {
    final em = MediaQuery.textScalerOf(context).scale(13);
    return LayoutBuilder(
      builder: (context, box) => box.maxWidth < em * 22
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [first, const SizedBox(height: 12), second],
            )
          : Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: first),
                const SizedBox(width: 16),
                Expanded(child: second),
              ],
            ),
    );
  }
}

/// A card's title with its count at the end.
class _SectionHeader extends StatelessWidget {
  const _SectionHeader(this.title, this.note);
  final String title, note;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    // A Wrap, so with large text the count moves under the title instead of splitting its words.
    return SizedBox(
      width: double.infinity,
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 12,
        runSpacing: 2,
        children: [
          Text(title, style: t.titleMedium),
          Text(note, style: t.bodySmall),
        ],
      ),
    );
  }
}

/// One row of a Home list: a 40px picture, the name over one muted line, and the amount at the end. The row measures
/// its amount: when that leaves the name less than about 9 characters' width (a long amount, a narrow phone, large
/// text), the amount moves under the name and wraps between digit groups if it must. Amounts are never shortened.
class _ListRow extends StatelessWidget {
  const _ListRow({
    required this.leading,
    required this.title,
    required this.subtitle,
    required this.amount,
    required this.incoming,
  });
  final Widget leading;
  final String title, subtitle, amount;
  final bool? incoming;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final scaler = MediaQuery.textScalerOf(context);
    final style = Amount.styleFor(context, _HomeScreenState._amount);
    final painter = TextPainter(
      text: TextSpan(text: amount, style: style),
      textScaler: scaler,
      textDirection: Directionality.of(context),
      maxLines: 1,
    )..layout();
    final amountWidth = painter.width + (incoming == null ? 0 : Amount.arrowSize(style));
    painter.dispose();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: LayoutBuilder(builder: (context, box) {
        final nameRoom = box.maxWidth - 52 - 12 - amountWidth;
        final stacked = nameRoom < scaler.scale(14) * 9;
        return Row(
          crossAxisAlignment: stacked ? CrossAxisAlignment.start : CrossAxisAlignment.center,
          children: [
            leading,
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    maxLines: stacked ? 2 : 1,
                    overflow: TextOverflow.ellipsis,
                    style: t.bodySmall,
                  ),
                  if (stacked) ...[
                    const SizedBox(height: 4),
                    Amount(amount, incoming: incoming, style: _HomeScreenState._amount, wrap: true),
                  ],
                ],
              ),
            ),
            if (!stacked) ...[
              const SizedBox(width: 12),
              Amount(amount, incoming: incoming, style: _HomeScreenState._amount),
            ],
          ],
        );
      }),
    );
  }
}
