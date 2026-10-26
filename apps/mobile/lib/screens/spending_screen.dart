import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

import '../data/sample.dart';
import '../theme/palettes.dart';
import '../theme/tokens.dart';
import '../widgets/category.dart';
import '../widgets/common.dart';

/// Spending: stat cards count up, the income/spending lines draw in, the category donut grows, budget bars fill.
class SpendingScreen extends StatefulWidget {
  const SpendingScreen({super.key});

  @override
  State<SpendingScreen> createState() => _SpendingScreenState();
}

class _SpendingScreenState extends State<SpendingScreen> {
  bool _shown =
      false; // charts start empty and animate to the data on the first frame
  final _categories = sampleCategories(); // same order as spendByCategory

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
    final wide = MediaQuery.sizeOf(context).width >= 1100;
    final total = spendByCategory.fold<double>(0, (s, x) => s + x.amount);

    final stats = [
      _Stat(
        'Spent · Oct',
        spendMonth.spent,
        '▼ ${(spendMonth.vsAverage.abs() * 100).round()}% vs your average',
        c.tintMint,
      ),
      _Stat(
        'Income',
        spendMonth.income,
        '9 transactions · 4 recurring',
        c.tintSky,
      ),
      _Stat('Net saved', spendMonth.saved, 'income minus spending', c.tintMint),
    ];

    final lines = SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CardTitle('Income vs spending', trailing: 'last 6 months'),
          const SizedBox(height: 16),
          SizedBox(
            height: 220,
            child: LineChart(
              duration: Motion.chart,
              curve: Motion.ease,
              LineChartData(
                minY: 0,
                maxY: 5000,
                gridData: FlGridData(
                  drawVerticalLine: false,
                  horizontalInterval: 1000,
                  getDrawingHorizontalLine: (_) =>
                      FlLine(color: c.line, strokeWidth: 1),
                ),
                borderData: FlBorderData(show: false),
                titlesData: FlTitlesData(
                  topTitles: const AxisTitles(),
                  rightTitles: const AxisTitles(),
                  leftTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      reservedSize: 34,
                      interval: 2000,
                      getTitlesWidget: (v, _) => Text(
                        '${(v / 1000).round()}K',
                        style: TextStyle(fontSize: 11, color: c.muted),
                      ),
                    ),
                  ),
                  bottomTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      interval: 1,
                      getTitlesWidget: (v, _) => Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Text(
                          sixMonths[v.toInt()],
                          style: TextStyle(fontSize: 11, color: c.muted),
                        ),
                      ),
                    ),
                  ),
                ),
                lineBarsData: [
                  _line(incomeByMonth, AppColors.chart[1], filled: false),
                  _line(spendingByMonth, AppColors.chart[3], filled: true),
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
                      for (var i = 0; i < spendByCategory.length; i++)
                        PieChartSectionData(
                          value: _shown
                              ? spendByCategory[i].amount
                              : (i == 0 ? 1 : 0.0001),
                          color: Color(_categories[i].colour),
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
                    for (var i = 0; i < spendByCategory.length; i++)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 3),
                        child: Row(
                          children: [
                            CategoryTile(icon: _categories[i].icon, colour: Color(_categories[i].colour), size: 26),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _categories[i].name,
                                style: const TextStyle(fontSize: 13),
                              ),
                            ),
                            Text(
                              '${(spendByCategory[i].amount / total * 100).round()}%',
                              style: TextStyle(fontSize: 12.5, color: c.muted),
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
          _CardTitle('Budgets', trailing: '0 over'),
          const SizedBox(height: 12),
          for (final (name, used) in budgets)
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
                        tween: Tween(begin: 0, end: _shown ? used : 0),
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
      title: 'Spending',
      subtitle: '9 transactions logged by hand for October 2026',
      fab: Fab(label: 'Add category', onPressed: _addCategory),
      children: [
        Tiles(
          minWidth: 230,
          children: [
            for (var i = 0; i < stats.length; i++)
              stats[i].card(context).enter(i + 1),
            _SavingsGauge(rate: _shown ? spendMonth.rate : 0).enter(4),
          ],
        ),
        const SizedBox(height: 14),
        if (wide)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 3, child: lines.enter(5)),
              const SizedBox(width: 14),
              Expanded(flex: 2, child: donut.enter(6)),
            ],
          )
        else ...[
          lines.enter(5),
          const SizedBox(height: 14),
          donut.enter(6),
        ],
        const SizedBox(height: 14),
        budgetCard.enter(7),
        const SizedBox(height: 14),
        _categoriesCard(context).enter(8),
      ],
    );
  }

  // The add button: a new category through Cashew's editor (in memory, like the rest of the prototype).
  Future<void> _addCategory() async {
    final cat = Category('', 'box', categoryColours.first.toARGB32());
    if (await editCategory(context, cat, title: 'Add category') == true) setState(() => _categories.add(cat));
  }

  // Cashew's category list: tap one to open its editor.
  Widget _categoriesCard(BuildContext context) => SurfaceCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _CardTitle('Categories', trailing: 'tap one to edit'),
        const SizedBox(height: 8),
        for (final cat in _categories)
          ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 4),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.chip)),
            leading: CategoryTile(icon: cat.icon, colour: Color(cat.colour)),
            title: Text(cat.name, style: const TextStyle(fontSize: 16)),
            trailing: Icon(Icons.chevron_right_rounded, color: context.colors.muted),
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
  }) => LineChartBarData(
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
