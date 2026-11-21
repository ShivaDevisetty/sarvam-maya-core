import 'dart:math' as math;

import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

import '../data/sample.dart';
import '../models/budget.dart';
import '../models/transaction.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import '../theme/palettes.dart';
import '../theme/tokens.dart';
import '../widgets/category.dart';
import '../widgets/common.dart';
import '../widgets/live_state.dart';

/// What Cashflow shows from the site.
typedef _SpendData = ({
  List<ExpenseTransaction> txs,
  List<Budget> budgets,
  List<Goal> goals
});

/// Spending: stat cards count up, the income/spending lines draw in, the category donut grows, budget bars fill.
/// Signed in it shows only the account's own figures (placeholders until they load, the last real ones if a refresh
/// fails); signed out (Look around), the sample figures.
class SpendingScreen extends StatefulWidget {
  const SpendingScreen({super.key});

  @override
  State<SpendingScreen> createState() => _SpendingScreenState();
}

class _SpendingScreenState extends State<SpendingScreen>
    with RebuildsOnAmountsHidden, LiveLoad<SpendingScreen, _SpendData> {
  bool _shown = false;
  late List<Category> _categories;
  List<Spend> _spendByCategory = spendByCategory;
  List<double> _incomeByMonth = incomeByMonth;
  List<double> _spendingByMonth = spendingByMonth;
  List<String> _sixMonths = sixMonths;
  double _spent = spendMonth.spent;
  double _income = spendMonth.income;
  double _saved = spendMonth.saved;
  double _rate = spendMonth.rate;
  final double _vsAverage = spendMonth.vsAverage;
  int _txCount = 9;
  // Budgets and goals from the site (ADR 0019); signed out, the sample budgets and no goals.
  List<(String, double)> _budgets = budgets;
  List<Goal>? _goals; // null: none to show, so the card stays hidden

  @override
  String get cacheKey => 'cashflow';

  @override
  void initState() {
    super.initState();
    _categories = sampleCategories();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => mounted ? setState(() => _shown = true) : null,
    );
    startLive(_fetch);
  }

  Future<void> _loadData() => refreshLive(_fetch);

  // Content that replaces placeholders fades in at once: a stagger would leave the lower blocks blank for a moment.
  int _e(int i) => placeholdersShown ? 0 : i;

  // All three or none: a failure keeps the last real answer on screen, never part old and part sample.
  static Future<_SpendData> _fetch() async {
    final api = ApiClient.instance;
    final r = await Future.wait<Object>(
        [api.getTransactions(), api.getBudgets(), api.getGoals()]);
    return (
      txs: r[0] as List<ExpenseTransaction>,
      budgets: r[1] as List<Budget>,
      goals: r[2] as List<Goal>
    );
  }

  @override
  void applyLive(_SpendData d) {
    final txs = d.txs;
    final expenseTxs = txs.where((t) => t.type == 'EXPENSE').toList();
    final incomeTxs = txs.where((t) => t.type == 'INCOME').toList();

    final spent = expenseTxs.fold(0.0, (s, t) => s + t.amount);
    final income = incomeTxs.fold(0.0, (s, t) => s + t.amount);
    final saved = income - spent;
    final rate = income > 0 ? (saved / income).clamp(0.0, 1.0) : 0.0;

    // Dynamic categories from transactions
    final Map<String, double> catTotals = {};
    for (final t in expenseTxs) {
      final catName = (t.categoryName != null && t.categoryName!.isNotEmpty)
          ? t.categoryName!
          : (t.description.isNotEmpty ? t.description : 'Other');
      catTotals[catName] = (catTotals[catName] ?? 0.0) + t.amount;
    }
    final sorted = catTotals.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    _spendByCategory = sorted.map((e) => Spend(e.key, e.value)).toList();
    for (final e in sorted) {
      if (!_categories
          .any((c) => c.name.toLowerCase() == e.key.toLowerCase())) {
        final look = listLook(e.key);
        _categories.add(Category(e.key, look.icon, look.colour));
      }
    }

    // Monthly trend (last 6 months)
    final now = DateTime.now();
    const mNames = [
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
      'Dec'
    ];
    final labels = <String>[];
    final incList = <double>[];
    final spdList = <double>[];
    for (var i = 5; i >= 0; i--) {
      final d = DateTime(now.year, now.month - i, 1);
      labels.add(mNames[d.month - 1]);
      final mInc = txs
          .where((t) =>
              t.type == 'INCOME' &&
              t.date.year == d.year &&
              t.date.month == d.month)
          .fold(0.0, (s, t) => s + t.amount);
      final mSpd = txs
          .where((t) =>
              t.type == 'EXPENSE' &&
              t.date.year == d.year &&
              t.date.month == d.month)
          .fold(0.0, (s, t) => s + t.amount);
      incList.add(mInc);
      spdList.add(mSpd);
    }
    _sixMonths = labels;
    _incomeByMonth = incList;
    _spendingByMonth = spdList;

    _spent = spent;
    _income = income;
    _saved = saved;
    _rate = rate;
    _txCount = txs.length;
    _budgets = [for (final b in d.budgets) (b.name, b.used)];
    _goals = d.goals;
  }

  Category _categoryFor(String name) => _categories.firstWhere(
        (c) => c.name.toLowerCase() == name.toLowerCase(),
        orElse: () => listLook(name),
      );

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final wide = MediaQuery.sizeOf(context).width >= 1100;
    final total = _spendByCategory.fold<double>(0, (s, x) => s + x.amount);

    final stats = [
      _Stat(
        'Spent · Total',
        _spent,
        isLive
            ? 'from your transactions'
            : '▼ ${(_vsAverage.abs() * 100).round()}% vs your average',
        c.tintMint,
      ),
      _Stat(
        'Income',
        _income,
        '$_txCount transactions logged',
        c.tintSky,
      ),
      _Stat('Net saved', _saved, 'income minus spending', c.tintMint),
    ];

    final maxVal = [..._incomeByMonth, ..._spendingByMonth].fold(0.0, math.max);
    final maxY = maxVal > 0 ? (maxVal * 1.25).clamp(1000.0, 100000.0) : 5000.0;

    final lines = SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const _CardTitle('Income vs spending', trailing: 'last 6 months'),
          const SizedBox(height: 16),
          SizedBox(
            height: 220,
            child: LineChart(
              duration: Motion.chart,
              curve: Motion.ease,
              LineChartData(
                minY: 0,
                maxY: maxY,
                gridData: FlGridData(
                  drawVerticalLine: false,
                  horizontalInterval: maxY / 5,
                  getDrawingHorizontalLine: (_) =>
                      FlLine(color: c.line, strokeWidth: 1),
                ),
                borderData: FlBorderData(show: false),
                lineTouchData: LineTouchData(enabled: !amountsHidden.value),
                titlesData: FlTitlesData(
                  topTitles: const AxisTitles(),
                  rightTitles: const AxisTitles(),
                  leftTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      reservedSize: 34,
                      interval: maxY / 2.5,
                      getTitlesWidget: (v, _) => Text(
                        amountsHidden.value
                            ? ''
                            : v >= 1000
                                ? '${(v / 1000).round()}K'
                                : '${v.round()}',
                        style: TextStyle(fontSize: 11, color: c.muted),
                      ),
                    ),
                  ),
                  bottomTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      interval: 1,
                      getTitlesWidget: (v, _) {
                        final idx = v.toInt();
                        if (idx >= 0 && idx < _sixMonths.length) {
                          return Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Text(
                              _sixMonths[idx],
                              style: TextStyle(fontSize: 11, color: c.muted),
                            ),
                          );
                        }
                        return const SizedBox.shrink();
                      },
                    ),
                  ),
                ),
                lineBarsData: [
                  _line(_incomeByMonth, AppColors.chart[1], filled: false),
                  _line(_spendingByMonth, AppColors.chart[3], filled: true),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              _Legend('Income', AppColors.chart[1]),
              const SizedBox(width: 16),
              _Legend('Spending', AppColors.chart[3]),
            ],
          ),
        ],
      ),
    );

    final donut = SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CardTitle('Spending by category', trailing: money(total)),
          const SizedBox(height: 12),
          Row(
            children: [
              SizedBox(
                width: 150,
                height: 150,
                child: PieChart(
                  duration: Motion.chart,
                  curve: Motion.ease,
                  PieChartData(
                    centerSpaceRadius: 42,
                    sectionsSpace: 2,
                    startDegreeOffset: -90,
                    sections: [
                      for (var i = 0; i < _spendByCategory.length; i++)
                        PieChartSectionData(
                          value: _shown
                              ? _spendByCategory[i].amount
                              : (i == 0 ? 1 : 0.0001),
                          color: Color(
                              _categoryFor(_spendByCategory[i].category)
                                  .colour),
                          radius: _shown ? 26 : 8,
                          showTitle: false,
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 18),
              Expanded(
                child: Column(
                  children: [
                    if (_spendByCategory.isEmpty)
                      Text('No spending yet.',
                          style: TextStyle(fontSize: 13, color: c.muted)),
                    for (var i = 0;
                        i < math.min(_spendByCategory.length, 6);
                        i++)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 3),
                        child: Row(
                          children: [
                            CategoryTile(
                              icon: _categoryFor(_spendByCategory[i].category)
                                  .icon,
                              colour: Color(_categoryFor(
                                      _spendByCategory[i].category)
                                      .colour),
                              size: 26,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _spendByCategory[i].category,
                                style: const TextStyle(fontSize: 13),
                              ),
                            ),
                            Text(
                              total > 0
                                  ? '${(_spendByCategory[i].amount / total * 100).round()}%'
                                  : '0%',
                              style:
                                  TextStyle(fontSize: 12.5, color: c.muted),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );

    final budgetCard = SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CardTitle('Budgets', trailing: '${_budgets.where((b) => b.$2 > 1).length} over'),
          const SizedBox(height: 12),
          if (_budgets.isEmpty)
            Text('No budgets yet. Add them in Budget on the web.',
                style: TextStyle(fontSize: 13.5, color: c.muted)),
          for (final (name, used) in _budgets)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 7),
              child: Row(
                children: [
                  SizedBox(
                    width: 110,
                    child: Text(name, style: const TextStyle(fontSize: 13.5)),
                  ),
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(Radii.pill),
                      child: TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0, end: _shown ? used.clamp(0.0, 1.0) : 0),
                        duration: Motion.chart,
                        curve: Motion.ease,
                        builder: (_, v, __) => LinearProgressIndicator(
                          value: v,
                          minHeight: 10,
                          backgroundColor: c.surface2,
                          color: used >= 1
                              ? AppColors.warning
                              : AppColors.success,
                        ),
                      ),
                    ),
                  ),
                  SizedBox(
                    width: 48,
                    child: Text(
                      '${(used * 100).round()}%',
                      textAlign: TextAlign.right,
                      style: TextStyle(
                        fontSize: 12.5,
                        color: used >= 1
                            ? AppColors.warning
                            : AppColors.success,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );

    return PageFrame(
      title: 'Cashflow',
      actions: const HideAmountsButton(),
      subtitle: !isLive
          ? 'Sample figures. Sign in to see yours.'
          : awaitingFirst
              ? 'Loading your figures…'
              : loading
                  ? 'Refreshing from server…'
                  : live != null
                      ? '$_txCount transactions logged'
                      : null,
      fab: Fab(label: 'Add category', onPressed: _addCategory),
      onRefresh: _loadData,
      children: [
        if (isLive)
          LiveStatus(
              loadedAt: loadedAt,
              failure: failure,
              loading: loading,
              onRetry: _loadData),
        if (awaitingFirst) ...[
          Tiles(minWidth: 230, children: [
            for (var i = 0; i < 4; i++) const SkeletonTile().enter(i + 1),
          ]),
          const SizedBox(height: 14),
          const SkeletonCard(block: 220, label: 'Loading income and spending')
              .enter(5),
          const SizedBox(height: 14),
          const SkeletonCard(rows: 3, label: 'Loading budgets').enter(6),
          const SizedBox(height: 14),
        ] else if (failedFirst) ...[
          LoadFailedCard(
              failure: failure!, onRetry: _loadData, what: 'your cashflow'),
          const SizedBox(height: 14),
        ] else ...[
          if (isLive && _txCount == 0) ...[
            const EmptyNote(
              icon: Icons.receipt_long_rounded,
              title: 'No transactions yet',
              body:
                  'Add them in Budget on the web, or import a statement there, and your cashflow shows here.',
            ).enter(_e(1)),
            const SizedBox(height: 14),
          ] else ...[
            Tiles(
              minWidth: 230,
              children: [
                for (var i = 0; i < stats.length; i++)
                  stats[i].card(context).enter(_e(i + 1)),
                _SavingsGauge(rate: _shown ? _rate : 0).enter(_e(4)),
              ],
            ),
            const SizedBox(height: 14),
            if (wide)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 3, child: lines.enter(_e(5))),
                  const SizedBox(width: 14),
                  Expanded(flex: 2, child: donut.enter(_e(6))),
                ],
              )
            else ...[
              lines.enter(_e(5)),
              const SizedBox(height: 14),
              donut.enter(_e(6)),
            ],
            const SizedBox(height: 14),
          ],
          budgetCard.enter(_e(7)),
          const SizedBox(height: 14),
          if (_goals != null) ...[
            _goalsCard(context, _goals!).enter(_e(8)),
            const SizedBox(height: 14),
          ],
        ],
        _categoriesCard(context).enter(9),
      ],
    );
  }

  Future<void> _addCategory() async {
    final cat = Category('', 'box', categoryColours.first.toARGB32());
    if (await editCategory(context, cat, title: 'Add category') == true) {
      setState(() => _categories.add(cat));
    }
  }

  Widget _goalsCard(BuildContext context, List<Goal> goals) {
    final c = context.colors;
    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CardTitle('Goals', trailing: '${goals.where((g) => g.progress >= 1).length} reached'),
          const SizedBox(height: 12),
          if (goals.isEmpty)
            Text('No goals yet. Add them in Budget on the web.',
                style: TextStyle(fontSize: 13.5, color: c.muted)),
          for (final g in goals)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 7),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(g.name,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                      ),
                      Text(
                        '${money(g.saved, symbol: g.currency == 'INR' ? '₹' : r'$')} of ${money(g.target, symbol: g.currency == 'INR' ? '₹' : r'$')}',
                        style: TextStyle(fontSize: 12.5, color: c.muted),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(Radii.pill),
                    child: TweenAnimationBuilder<double>(
                      tween: Tween(begin: 0, end: _shown ? g.progress : 0),
                      duration: Motion.chart,
                      curve: Motion.ease,
                      builder: (_, v, __) => LinearProgressIndicator(
                        value: v,
                        minHeight: 10,
                        backgroundColor: c.surface2,
                        color: AppColors.success,
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _categoriesCard(BuildContext context) => SurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const _CardTitle('Categories', trailing: 'tap one to edit'),
            const SizedBox(height: 8),
            for (final cat in _categories)
              ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Radii.chip)),
                leading: CategoryTile(
                    icon: cat.icon, colour: Color(cat.colour)),
                title: Text(cat.name, style: const TextStyle(fontSize: 16)),
                trailing: Icon(Icons.chevron_right_rounded,
                    color: context.colors.muted),
                onTap: () async {
                  if (await editCategory(context, cat) == true) setState(() {});
                },
              ),
          ],
        ),
      );

  LineChartBarData _line(
    List<double> values,
    Color color, {
    required bool filled,
  }) =>
      LineChartBarData(
        spots: [
          for (var i = 0; i < values.length; i++)
            FlSpot(i.toDouble(), _shown ? values[i] : 0),
        ],
        isCurved: true,
        curveSmoothness: .25,
        preventCurveOverShooting: true,
        color: color,
        barWidth: 2.6,
        dotData: const FlDotData(show: false),
        belowBarData: BarAreaData(
          show: filled,
          color: color.withValues(alpha: .12),
        ),
      );
}

class _Stat {
  const _Stat(this.label, this.value, this.sub, this.tint);
  final String label, sub;
  final double value;
  final Color tint;

  Widget card(BuildContext context) => SurfaceCard(
        color: tint,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: Theme.of(context).textTheme.bodySmall),
            const SizedBox(height: 10),
            CountUp(
              value,
              format: money,
              duration: Motion.chart,
              style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            Text(sub, style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      );
}

class _SavingsGauge extends StatelessWidget {
  const _SavingsGauge({required this.rate});
  final double rate;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Savings rate', style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 6),
          TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: rate),
            duration: Motion.chart,
            curve: Motion.ease,
            builder: (_, v, __) => SizedBox(
              height: 64,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  SizedBox(
                    width: 64,
                    height: 64,
                    child: CircularProgressIndicator(
                      value: v,
                      strokeWidth: 8,
                      backgroundColor: c.surface2,
                      color: AppColors.success,
                      strokeCap: StrokeCap.round,
                    ),
                  ),
                  Text(
                    '${(v * 100).round()}%',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 16,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CardTitle extends StatelessWidget {
  const _CardTitle(this.title, {required this.trailing});
  final String title, trailing;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(
            child: Text(title, style: Theme.of(context).textTheme.titleMedium),
          ),
          Text(trailing, style: Theme.of(context).textTheme.bodySmall),
        ],
      );
}

class _Legend extends StatelessWidget {
  const _Legend(this.label, this.color);
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Container(
            width: 14,
            height: 3,
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontSize: 12.5)),
        ],
      );
}
