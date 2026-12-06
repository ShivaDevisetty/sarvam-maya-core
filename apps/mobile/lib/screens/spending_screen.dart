import 'dart:convert';
import 'dart:math' as math;

import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../data/sample.dart';
import '../models/budget.dart';
import '../models/payday.dart';
import '../models/account.dart';
import '../models/subscription.dart';
import '../models/remittance.dart';
import '../models/transaction.dart';
import '../data/finance_math.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import 'payday_card.dart';
import 'quick_expense_screen.dart';
import 'reconcile_screen.dart';
import '../theme/motion_state.dart';
import '../theme/palettes.dart';
import '../shell/phone_navigation.dart';
import '../theme/tokens.dart';
import '../widgets/category.dart';
import '../widgets/celebration.dart';
import '../widgets/common.dart';
import '../widgets/live_state.dart';

/// What Cashflow shows from the site.
typedef _SpendData = ({
  List<ExpenseTransaction> txs,
  List<Budget> budgets,
  List<Goal> goals,
  List<ExpenseAccount> accounts,
  List<Subscription> subscriptions,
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
  List<ExpenseAccount> _accounts = const [];
  List<Subscription> _subscriptions = const [];
  List<Remittance> _remittances = const [];
  List<ExpenseTransaction> _transactions = const [];
  List<Map<String, dynamic>> _salaryPlans = const [];
  int _paydayVersion = 0; // a saved plan or reloaded figures make the payday card ask again
  final _affordController = TextEditingController(text: '250');

  @override
  String get cacheKey => 'cashflow';

  @override
  void initState() {
    super.initState();
    _categories = sampleCategories();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) {
        if (!mounted) return;
        setState(() => _shown = true);
        if (isLive) _loadSalaryPlans();
      },
    );
    startLive(_fetch);
  }

  @override
  void dispose() {
    _affordController.dispose();
    super.dispose();
  }

  Future<void> _loadData() => refreshLive(_fetch);

  Future<void> _loadSalaryPlans() async {
    try {
      final plans = await ApiClient.instance.getSalaryPlans();
      if (mounted) setState(() => _salaryPlans = plans);
    } catch (_) {
      // Planning is supplementary to the atomic Cashflow load; keep its error isolated.
    }
  }

  Future<void> _showRemittanceHistory() async {
    try {
      final rows = await ApiClient.instance.getRemittances();
      if (!mounted) return;
      setState(() => _remittances = rows);
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Remittance history'),
          content: SizedBox(
            width: 420,
            child: rows.isEmpty
                ? const Text('No manual remittance records yet.')
                : ListView.separated(
                    shrinkWrap: true,
                    itemCount: rows.length,
                    separatorBuilder: (_, __) => const Divider(height: 16),
                    itemBuilder: (_, index) {
                      final row = rows[index];
                      return ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(row.recipientAlias),
                        subtitle: Text(
                            '${row.status[0]}${row.status.substring(1).toLowerCase()} · ${_cash(row.sourceAmount, row.sourceCurrency)} → ${_cash(row.destinationAmount, row.destinationCurrency)}'),
                        trailing: row.effectiveRate == null
                            ? null
                            : Text(row.effectiveRate!.toStringAsFixed(2)),
                      );
                    },
                  ),
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: const Text('Close'))
          ],
        ),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
            content: Text(
                'Remittance history is unavailable until the finance migration is active')));
      }
    }
  }

  Future<void> _checkInSubscription(Subscription subscription) async {
    final note = TextEditingController(text: subscription.usageNote ?? '');
    try {
      final save = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text('Check in: ${subscription.name}'),
          content: TextField(
              controller: note,
              maxLines: 2,
              decoration:
                  const InputDecoration(labelText: 'Optional usage note')),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(dialogContext, false),
                child: const Text('Cancel')),
            FilledButton(
                onPressed: () => Navigator.pop(dialogContext, true),
                child: const Text('Save check-in')),
          ],
        ),
      );
      if (save != true || !mounted) return;
      final updated = await ApiClient.instance.updateSubscriptionCheckIn(
          id: subscription.id,
          lastUsedAt: DateTime.now(),
          usageNote: note.text.trim());
      setState(() => _subscriptions = [
            for (final item in _subscriptions)
              item.id == updated.id ? updated : item
          ]);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
            content: Text('Subscription check-in could not be saved')));
      }
    } finally {
      note.dispose();
    }
  }

  Future<void> _showSalaryPlanning() async {
    final current = _salaryPlans.isNotEmpty
        ? _salaryPlans.first
        : const <String, dynamic>{};
    final saved = PaySchedule.ofPlan(current);
    var cadence = saved.cadence;
    var payDate = saved.anchor;
    String? problem;
    var saving = false;
    final firstDay = TextEditingController(text: '${saved.days.firstOrNull ?? 1}');
    final secondDay = TextEditingController(text: '${saved.days.length > 1 ? saved.days[1] : 15}');
    final bills = TextEditingController(
        text: '${(current['allocations'] as Map?)?['bills'] ?? 50}');
    final savings = TextEditingController(
        text: '${(current['allocations'] as Map?)?['savings'] ?? 20}');
    final discretionary = TextEditingController(
        text: '${(current['allocations'] as Map?)?['discretionary'] ?? 30}');
    final purchase = TextEditingController(text: '0');
    try {
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => StatefulBuilder(
          builder: (dialogContext, setDialogState) {
            final total = (double.tryParse(bills.text) ?? 0) +
                (double.tryParse(savings.text) ?? 0) +
                (double.tryParse(discretionary.text) ?? 0);
            final datedGoals = _goals
                    ?.where((g) => g.currency == 'USD' && g.targetDate != null)
                    .toList() ??
                const <Goal>[];
            final goal = datedGoals.isEmpty ? null : datedGoals.first;
            final monthly = _saved > 0 ? _saved : 0;
            final cost = double.tryParse(purchase.text) ?? 0;
            final delay =
                monthly > 0 && cost > 0 ? (cost / monthly).ceil() : null;
            PaySchedule typed() => PaySchedule(
                  cadence,
                  anchor: cadence == 'monthly' || cadence == 'twice-monthly' ? null : payDate,
                  days: switch (cadence) {
                    'monthly' => [int.tryParse(firstDay.text) ?? 0],
                    'twice-monthly' => [int.tryParse(firstDay.text) ?? 0, int.tryParse(secondDay.text) ?? 0]..sort(),
                    _ => const [],
                  },
                );
            return AlertDialog(
              scrollable: true,
              title: const Text('Planning & forecasts'),
              content: Column(mainAxisSize: MainAxisSize.min, children: [
                const Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                        'Salary allocation is a planning rule only; it does not move money.')),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: cadence,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'You\'re paid'),
                  items: [
                    for (final MapEntry(:key, :value) in PaySchedule.labels.entries)
                      DropdownMenuItem(value: key, child: Text(value))
                  ],
                  onChanged: (v) => setDialogState(() => cadence = v!),
                ),
                if (cadence == 'monthly' || cadence == 'twice-monthly')
                  TextField(
                      controller: firstDay,
                      keyboardType: TextInputType.number,
                      onChanged: (_) => setDialogState(() {}),
                      decoration: InputDecoration(
                          labelText: cadence == 'monthly' ? 'Day of the month (1–31)' : 'First day (1–31)')),
                if (cadence == 'twice-monthly')
                  TextField(
                      controller: secondDay,
                      keyboardType: TextInputType.number,
                      onChanged: (_) => setDialogState(() {}),
                      decoration: const InputDecoration(labelText: 'Second day (1–31)')),
                if (cadence != 'monthly' && cadence != 'twice-monthly')
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: () async {
                        final now = DateTime.now();
                        final picked = await showDatePicker(
                            context: dialogContext,
                            initialDate: now,
                            firstDate: DateTime(now.year - 1),
                            lastDate: DateTime(now.year + 1, 12, 31));
                        if (picked != null) setDialogState(() => payDate = dayKey(picked));
                      },
                      child: Text(payDate == null
                          ? (cadence == 'irregular' ? 'Choose your next payday' : 'Choose any one of your paydays')
                          : (cadence == 'irregular' ? 'Next payday: $payDate' : 'A payday: $payDate')),
                    ),
                  ),
                Row(children: [
                  Expanded(
                      child: TextField(
                          controller: bills,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setDialogState(() {}),
                          decoration:
                              const InputDecoration(labelText: 'Bills %'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: TextField(
                          controller: savings,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setDialogState(() {}),
                          decoration:
                              const InputDecoration(labelText: 'Savings %'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: TextField(
                          controller: discretionary,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setDialogState(() {}),
                          decoration:
                              const InputDecoration(labelText: 'Flexible %')))
                ]),
                Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                        '${total.toStringAsFixed(0)}% allocated${total == 100 ? '' : ' · must equal 100%'}')),
                const Divider(height: 24),
                const Align(
                    alignment: Alignment.centerLeft,
                    child: Text('Goal impact estimate',
                        style: TextStyle(fontWeight: FontWeight.w600))),
                TextField(
                    controller: purchase,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setDialogState(() {}),
                    decoration: const InputDecoration(
                        labelText: 'Purchase amount (USD)')),
                Align(
                    alignment: Alignment.centerLeft,
                    child: Text(goal == null
                        ? 'Add a dated USD goal to model its delay.'
                        : delay == null
                            ? 'Add observed monthly savings to estimate delay.'
                            : 'Estimated delay: $delay month${delay == 1 ? '' : 's'} for ${goal.name}.')),
                if (problem != null)
                  Align(
                      alignment: Alignment.centerLeft,
                      child: Semantics(liveRegion: true, child: Text(problem!))),
              ]),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(dialogContext),
                    child: const Text('Close')),
                FilledButton(
                    onPressed: total != 100 || !typed().valid || saving
                        ? null
                        : () async {
                            final schedule = typed();
                            final allocations = {
                              'bills': double.parse(bills.text),
                              'savings': double.parse(savings.text),
                              'discretionary': double.parse(discretionary.text)
                            };
                            setDialogState(() {
                              saving = true;
                              problem = null;
                            });
                            final Map<String, dynamic> plan;
                            try {
                              plan = await ApiClient.instance.saveSalaryPlan(
                                  id: current['id']?.toString(),
                                  schedule: schedule,
                                  allocations: allocations);
                            } catch (e) {
                              if (dialogContext.mounted) {
                                setDialogState(() {
                                  saving = false;
                                  problem = e is HttpException ? e.message : 'Couldn\'t save the plan. Check your connection and try again.';
                                });
                              }
                              return;
                            }
                            if (mounted) {
                              setState(() {
                                _salaryPlans = [plan];
                                _paydayVersion++;
                              });
                            }
                            if (dialogContext.mounted) {
                              Navigator.pop(dialogContext);
                            }
                          },
                    child: const Text('Save plan'))
              ],
            );
          },
        ),
      );
    } finally {
      firstDay.dispose();
      secondDay.dispose();
      bills.dispose();
      savings.dispose();
      discretionary.dispose();
      purchase.dispose();
    }
  }

  // The loan payoff estimate: the shared rules (data/finance_math.dart, checked against the web's cases), in whole
  // cents; the APR is a percentage (24 = 24%).
  PayoffResult _payoff(List<Map<String, dynamic>> rows, double extra, {required bool avalanche}) => simulatePayoff([
        for (final row in rows)
          Debt(
            balanceCents: (_number(row['currentBalance']) * 100).round(),
            aprBps: (_number(row['interestRate']) * 100).round(),
            minimumCents: (_number(row['monthlyPayment']) * 100).round(),
          ),
      ], (extra * 100).round(), avalanche: avalanche);

  String _payoffLine(String name, PayoffResult r, String? currency) => r.months >= 600
      ? '$name: over 50 years'
      : '$name: ${r.months} month${r.months == 1 ? '' : 's'} · ${_cash(r.interestCents / 100, currency)} interest';

  // Money in the app's format, with its currency's symbol; follows Hide amounts (money() in widgets/common.dart).
  String _cash(double value, String? currency) => money(value, symbol: currencySymbol(currency));

  double _number(Object? value) => value is num
      ? value.toDouble()
      : double.tryParse(value?.toString() ?? '') ?? 0;

  Future<void> _showDebt() async {
    try {
      final result = await Future.wait(
          [ApiClient.instance.getBankLoans(), ApiClient.instance.getIous()]);
      if (!mounted) return;
      final loans = result[0];
      final ious = result[1];
      final extra = TextEditingController(text: '0');
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => StatefulBuilder(
            builder: (context, setDialogState) => AlertDialog(
                  title: const Text('Debt & IOUs'),
                  content: SizedBox(
                    width: 480,
                    child: SingleChildScrollView(
                        child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                          if (loans.isEmpty && ious.isEmpty)
                            const Text('No loans or IOUs recorded.'),
                          if (loans.isNotEmpty) ...[
                            const Text('Loans',
                                style: TextStyle(fontWeight: FontWeight.w600)),
                            for (final loan in loans)
                              ListTile(
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(
                                      loan['lender']?.toString() ?? 'Loan'),
                                  subtitle: Text(
                                      '${_cash(_number(loan['currentBalance']), loan['currency']?.toString())} · ${_number(loan['interestRate']).toStringAsFixed(2)}% APR')),
                            TextField(
                                controller: extra,
                                keyboardType:
                                    const TextInputType.numberWithOptions(
                                        decimal: true),
                                onChanged: (_) => setDialogState(() {}),
                                decoration: const InputDecoration(
                                    labelText: 'Extra monthly payment')),
                            const SizedBox(height: 8),
                            Text(_payoffLine('Snowball', _payoff(loans, _number(extra.text), avalanche: false), loans.first['currency']?.toString())),
                            Text(_payoffLine('Avalanche', _payoff(loans, _number(extra.text), avalanche: true), loans.first['currency']?.toString())),
                            const Text(
                                'Uses recorded balances, APRs, minimums and the extra amount; planning only.',
                                style: TextStyle(fontSize: 12)),
                          ],
                          if (ious.isNotEmpty) ...[
                            const SizedBox(height: 14),
                            const Text('IOUs',
                                style: TextStyle(fontWeight: FontWeight.w600)),
                            for (final iou in ious)
                              ListTile(
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(
                                      iou['person']?.toString() ?? 'Person'),
                                  subtitle: Text(
                                      _cash(_number(iou['amount']), iou['currency']?.toString())),
                                  trailing: IconButton(
                                      tooltip: 'Copy reminder draft',
                                      icon: const SarvixIcon(SIcon.copy),
                                      onPressed: () {
                                        final draft =
                                            'Hi ${iou['person'] ?? 'there'}, a reminder about ${iou['currency'] ?? 'USD'} ${_number(iou['amount']).toStringAsFixed(2)}. Could you let me know when you expect to settle it?';
                                        Clipboard.setData(
                                            ClipboardData(text: draft));
                                        ScaffoldMessenger.of(context)
                                            .showSnackBar(const SnackBar(
                                                content: Text(
                                                    'Reminder draft copied')));
                                      })),
                          ],
                        ])),
                  ),
                  actions: [
                    TextButton(
                        onPressed: () => Navigator.pop(dialogContext),
                        child: const Text('Close'))
                  ],
                )),
      );
      extra.dispose();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Debt data is unavailable')));
      }
    }
  }

  Future<void> _addRemittance() async {
    final recipient = TextEditingController();
    final source = TextEditingController();
    final destination = TextEditingController();
    final fee = TextEditingController(text: '0');
    var status = 'SENT';
    try {
      final save = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
                title: const Text('Track money home'),
                content: Column(mainAxisSize: MainAxisSize.min, children: [
                  TextField(
                      controller: recipient,
                      decoration:
                          const InputDecoration(labelText: 'Recipient')),
                  TextField(
                      controller: source,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration: const InputDecoration(labelText: 'USD sent')),
                  TextField(
                      controller: destination,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration:
                          const InputDecoration(labelText: 'INR received')),
                  TextField(
                      controller: fee,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration:
                          const InputDecoration(labelText: 'Fee (USD)')),
                  // Only Sent and Settled count toward the year's total (web's Remittances tab).
                  StatefulBuilder(
                      builder: (context, setLocal) => DropdownButtonFormField<String>(
                            initialValue: status,
                            decoration: const InputDecoration(labelText: 'Status'),
                            items: const [
                              DropdownMenuItem(value: 'PLANNED', child: Text('Planned')),
                              DropdownMenuItem(value: 'SENT', child: Text('Sent')),
                              DropdownMenuItem(value: 'SETTLED', child: Text('Settled')),
                            ],
                            onChanged: (value) => setLocal(() => status = value ?? status),
                          )),
                ]),
                actions: [
                  TextButton(
                      onPressed: () => Navigator.pop(dialogContext, false),
                      child: const Text('Cancel')),
                  FilledButton(
                      onPressed: () => Navigator.pop(dialogContext, true),
                      child: const Text('Save'))
                ],
              ));
      if (save != true || !mounted) return;
      final sourceAmount = double.tryParse(source.text),
          destinationAmount = double.tryParse(destination.text),
          feeAmount = double.tryParse(fee.text) ?? 0;
      if (recipient.text.trim().isEmpty ||
          sourceAmount == null ||
          destinationAmount == null ||
          sourceAmount <= 0 ||
          destinationAmount <= 0 ||
          feeAmount < 0) {
        return;
      }
      await ApiClient.instance.createRemittance(
          recipientAlias: recipient.text.trim(),
          sourceAmount: sourceAmount,
          destinationAmount: destinationAmount,
          feeAmount: feeAmount,
          status: status);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Remittance tracking record saved')));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
            content: Text("Couldn't save the remittance. Try again.")));
      }
    } finally {
      recipient.dispose();
      source.dispose();
      destination.dispose();
      fee.dispose();
    }
  }

  // Content that replaces placeholders fades in at once: a stagger would leave the lower blocks blank for a moment.
  // Cards rise in turn on the first load; after an area switch (frequent, M18) they appear together.
  int _e(int i) => placeholdersShown || _areaChanged ? 0 : i;
  bool _areaChanged = false;

  // All three or none: a failure keeps the last real answer on screen, never part old and part sample.
  static Future<_SpendData> _fetch() async {
    final api = ApiClient.instance;
    final r = await Future.wait<Object>([
      api.getTransactions(),
      api.getBudgets(),
      api.getGoals(),
      api.getAccounts(),
      api.getSubscriptions(),
    ]);
    return (
      txs: r[0] as List<ExpenseTransaction>,
      budgets: r[1] as List<Budget>,
      goals: r[2] as List<Goal>,
      accounts: r[3] as List<ExpenseAccount>,
      subscriptions: r[4] as List<Subscription>,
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
    _celebrateReached(d.goals);
    _accounts = d.accounts;
    _subscriptions = d.subscriptions;
    _transactions = d.txs;
    _paydayVersion++;
  }

  /// M19: a goal this phone saw short of its target and now sees reached gets one celebration; one that was already
  /// reached when first seen never does (the web's rule, lib/motionState.ts). Only goal ids are kept, on this phone.
  Future<void> _celebrateReached(List<Goal> goals) async {
    if (!ApiClient.instance.isSignedIn) return;
    final prefs = await SharedPreferences.getInstance();
    var seen = <String, bool>{};
    try {
      seen = (jsonDecode(prefs.getString('goalsSeen') ?? '{}') as Map).map((k, v) => MapEntry(k as String, v == true));
    } catch (_) {}
    final r = newlyReached(seen, [for (final g in goals) (id: g.id, reached: g.progress >= 1)]);
    await prefs.setString('goalsSeen', jsonEncode(r.next));
    if (r.celebrate.isEmpty || !mounted) return;
    final g = goals.firstWhere((g) => g.id == r.celebrate.first);
    showCelebration(context, title: 'Goal reached', line: g.name);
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

    final activeSubscriptions =
        _subscriptions.where((s) => s.active && s.currency == 'USD').toList();
    final today = DateTime.now();
    final dueSoon = activeSubscriptions
        .where((s) =>
            s.nextRenewal != null &&
            s.nextRenewal!.difference(today).inDays <= 7 &&
            !s.nextRenewal!.isBefore(today))
        .fold<double>(0, (sum, s) => sum + s.amount);
    final currentBalance = _accounts
        .where((a) => !a.archived && a.currency == 'USD')
        .fold<double>(0, (sum, a) => sum + a.balance);
    final weeklyRunRate = (_income - _spent) / 4.345;
    final safeAmount =
        math.max(0, currentBalance + weeklyRunRate - dueSoon).toDouble();
    final purchase = double.tryParse(_affordController.text) ?? 0;
    final remaining = safeAmount - math.max(0, purchase).toDouble();
    final weekStart = DateTime(today.year, today.month, today.day)
        .subtract(const Duration(days: 6));
    final previousWeekStart = weekStart.subtract(const Duration(days: 7));
    final previousWeekEnd = weekStart.subtract(const Duration(days: 1));
    double weekTotal(DateTime from, DateTime to, String type) => _transactions
        .where((t) =>
            t.type == type && !t.date.isBefore(from) && !t.date.isAfter(to))
        .fold(0.0, (sum, t) => sum + t.amount);
    final weeklySpent = weekTotal(weekStart, today, 'EXPENSE');
    final weeklyIncome = weekTotal(weekStart, today, 'INCOME');
    final previousSpent =
        weekTotal(previousWeekStart, previousWeekEnd, 'EXPENSE');
    final weeklySummary = SurfaceCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const _CardTitle('Weekly financial summary',
            trailing: 'Live transactions'),
        const SizedBox(height: 6),
        Text('Last seven days compared with the previous seven days.',
            style: TextStyle(fontSize: 13, color: c.muted)),
        const SizedBox(height: 14),
        Row(children: [
          Expanded(
              child: _PlanningMetric(
                  label: 'Spent',
                  value: money(weeklySpent),
                  tint: c.tintPeach)),
          const SizedBox(width: 10),
          Expanded(
              child: _PlanningMetric(
                  label: 'Received',
                  value: money(weeklyIncome),
                  tint: c.tintMint)),
        ]),
        const SizedBox(height: 10),
        Text(
            previousSpent == 0
                ? 'There is not enough prior-week data for a comparison yet.'
                : weeklySpent <= previousSpent
                    ? '${money(previousSpent - weeklySpent)} lower than the previous week.'
                    : '${money(weeklySpent - previousSpent)} higher than the previous week.',
            style: TextStyle(fontSize: 12.5, color: c.muted)),
      ]),
    );
    final planning = SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const _CardTitle('Planning & Forecasts', trailing: 'Cashflow data'),
          const SizedBox(height: 6),
          Text(
              'Safe to spend over the next 7 days, after known subscription renewals.',
              style: TextStyle(fontSize: 13, color: c.muted)),
          const SizedBox(height: 14),
          Row(children: [
            Expanded(
                child: _PlanningMetric(
                    label: 'Safe to spend',
                    value: money(safeAmount),
                    tint: c.tintMint)),
            const SizedBox(width: 10),
            Expanded(
                child: _PlanningMetric(
                    label: 'Renewals soon',
                    value: money(dueSoon),
                    tint: c.tintPeach)),
          ]),
          const SizedBox(height: 14),
          Row(children: [
            Expanded(
                child: TextField(
              controller: _affordController,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                  labelText: 'Can I afford it?',
                  prefixText: r'$ ',
                  isDense: true),
            )),
            const SizedBox(width: 12),
            Expanded(
                child: Text(
                    remaining >= 0
                        ? '${money(remaining)} left in plan'
                        : '${money(-remaining)} over plan',
                    style: TextStyle(
                        color: remaining >= 0
                            ? AppColors.success
                            : AppColors.warning,
                        fontWeight: FontWeight.w600))),
          ]),
          const SizedBox(height: 8),
          Text(
              'Planning only: it does not reserve money or create a transaction.',
              style: TextStyle(fontSize: 11.5, color: c.muted)),
        ],
      ),
    );
    final remittance = isLive
        ? SurfaceCard(
            child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const _CardTitle('Money home', trailing: 'Manual tracking'),
              Text(
                  _remittances.isEmpty
                      ? 'Record a USD/INR remittance without sending funds.'
                      : '${_remittances.length} tracked transfer${_remittances.length == 1 ? '' : 's'} loaded on demand.',
                  style: TextStyle(fontSize: 13, color: c.muted)),
              const SizedBox(height: 4),
              Wrap(
                spacing: 4,
                children: [
                  TextButton(
                      onPressed: _showRemittanceHistory,
                      child: const Text('History')),
                  TextButton(
                      onPressed: _addRemittance,
                      child: const Text('Add record')),
                ],
              ),
              if (_accounts.isNotEmpty)
                TextButton.icon(
                    onPressed: _showDebt,
                    icon: const SarvixIcon(SIcon.wallet),
                    label: const Text('Debt & IOUs')),
            ],
          ))
        : null;

    final subscriptionsCard = isLive && _subscriptions.isNotEmpty
        ? SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const _CardTitle('Subscriptions', trailing: 'Manual review'),
                const SizedBox(height: 6),
                Text(
                    'Check usage yourself; Sarvix does not inspect external apps.',
                    style: TextStyle(fontSize: 13, color: c.muted)),
                const SizedBox(height: 8),
                for (final sub
                    in _subscriptions.where((item) => item.active).take(5))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(sub.name),
                    subtitle: Text([
                      '${_cash(sub.amount, sub.currency)} · ${sub.billingCycle}',
                      if (sub.cancelBy != null)
                        'cancel by ${_formatTxDate(sub.cancelBy!)}',
                      if (sub.lastUsedAt != null)
                        'last used ${_formatTxDate(sub.lastUsedAt!)}',
                    ].join(' · ')),
                    trailing: TextButton(
                        onPressed: () => _checkInSubscription(sub),
                        child: const Text('Check in')),
                  ),
              ],
            ),
          )
        : null;

    final salaryPlanCard = isLive
        ? SurfaceCard(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              _CardTitle('Planning & forecasts',
                  trailing: _salaryPlans.isEmpty ? 'Not set' : 'Account-owned'),
              const SizedBox(height: 6),
              Text(
                  _salaryPlans.isEmpty
                      ? 'Set a payday and allocation rule, then model a purchase against your dated goal.'
                      : '${PaySchedule.labels[PaySchedule.ofPlan(_salaryPlans.first).cadence]} · ${(_salaryPlans.first['allocations'] as Map?)?['savings'] ?? 0}% savings',
                  style: TextStyle(fontSize: 13, color: c.muted)),
              const SizedBox(height: 4),
              Text(
                  'Annual and festival funds reuse dated Goals; no second balance is created.',
                  style: TextStyle(fontSize: 12, color: c.muted)),
              TextButton.icon(
                  onPressed: _showSalaryPlanning,
                  icon: const SarvixIcon(SIcon.calendarEdit),
                  label: const Text('Plan salary and goal impact')),
            ]),
          )
        : null;

    final maxVal = [..._incomeByMonth, ..._spendingByMonth].fold(0.0, math.max);
    final maxY = maxVal > 0 ? (maxVal * 1.25).clamp(1000.0, 100000.0) : 5000.0;

    final payable = _accounts.where((a) => !a.archived).toList();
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
          // Wraps under large text on a small phone instead of running off the card.
          Wrap(
            spacing: 16,
            runSpacing: 6,
            children: [
              _Legend('Income', AppColors.chart[1]),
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
          ChartAndLegend(
            chartWidth: 150,
            gap: 18,
            chart: SizedBox(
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
            legend: Column(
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
                              colour: Color(
                                  _categoryFor(_spendByCategory[i].category)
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
    );

    final budgetCard = SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CardTitle('Budgets',
              trailing: '${_budgets.where((b) => b.$2 > 1).length} over'),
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
                        tween: Tween(
                            begin: 0, end: _shown ? used.clamp(0.0, 1.0) : 0),
                        duration: Motion.chart,
                        curve: Motion.ease,
                        builder: (_, v, __) => LinearProgressIndicator(
                          value: v,
                          minHeight: 10,
                          backgroundColor: c.surface2,
                          color:
                              used >= 1 ? AppColors.warning : AppColors.success,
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
                        color:
                            used >= 1 ? AppColors.warning : AppColors.success,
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
      actions: Row(mainAxisSize: MainAxisSize.min, children: [
        if (isLive) IconButton(tooltip: 'Quick expense', icon: const SarvixIcon(SIcon.bolt), onPressed: _quickExpense),
        const HideAmountsButton(),
      ]),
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
          _AreaChips(value: _area, onChanged: (a) => setState(() { _area = a; _areaChanged = true; })),
          const SizedBox(height: 14),
          if (_in('insights')) ...[
            budgetCard.enter(_e(7)),
            const SizedBox(height: 14),
          ],
          if (_area == 'debt') ...[
            const EmptyNote(
              icon: SIcon.handshake,
              title: 'Loans and shared money',
              body: 'People you lent to or borrowed from, and bank loans, are in Cashflow › Debt & Shared Money on the web.',
            ).enter(_e(1)),
            Align(child: TextButton(onPressed: () => openOnWeb(context, '/budget?tab=loans', 'Loans'), child: const Text('Open Loans on the web'))),
            const SizedBox(height: 14),
          ],
          if (isLive && payable.isNotEmpty && _in('planning')) ...[
            SafeUntilPaydayCard(
              version: _paydayVersion,
              currencies: {for (final a in payable) a.currency}.toList(),
              onSchedule: _showSalaryPlanning,
              onReconcile: () => Navigator.of(context).push(ReconcileScreen.route(payable)),
            ).enter(_e(1)),
            const SizedBox(height: 14),
          ],
          if (isLive && _txCount == 0) ...[
            const EmptyNote(
              icon: SIcon.receipt,
              title: 'No transactions yet',
              body:
                  'Add them in Budget on the web, or import a statement there, and your cashflow shows here.',
            ).enter(_e(1)),
            const SizedBox(height: 14),
          ] else ...[
            if (_in('money')) ...[
              Tiles(
                minWidth: 230,
                children: [
                  for (var i = 0; i < stats.length; i++)
                    stats[i].card(context).enter(_e(i + 1)),
                  _SavingsGauge(rate: _shown ? _rate : 0).enter(_e(4)),
                ],
              ),
              const SizedBox(height: 14),
            ],
            if (_in('planning')) ...[
              planning.enter(_e(5)),
              const SizedBox(height: 14),
            ],
            if (remittance != null && _in('money')) ...[
              remittance.enter(_e(6)),
              const SizedBox(height: 14)
            ],
            if (subscriptionsCard == null && _area == 'bills') ...[
              const EmptyNote(
                icon: SIcon.sync,
                title: 'No subscriptions yet',
                body: 'Add the services you pay for regularly in Cashflow › Bills & Subscriptions on the web, and they show here.',
              ).enter(_e(1)),
              const SizedBox(height: 14),
            ],
            if (subscriptionsCard != null && _in('bills')) ...[
              subscriptionsCard.enter(_e(6)),
              const SizedBox(height: 14)
            ],
            if (salaryPlanCard != null && _in('planning')) ...[
              salaryPlanCard.enter(_e(6)),
              const SizedBox(height: 14)
            ],
            if (_in('insights')) ...[
            weeklySummary.enter(_e(6)),
            const SizedBox(height: 14),
            if (wide)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 3, child: lines.enter(_e(7))),
                  const SizedBox(width: 14),
                  Expanded(flex: 2, child: donut.enter(_e(8))),
                ],
              )
            else ...[
              lines.enter(_e(7)),
              const SizedBox(height: 14),
              donut.enter(_e(8)),
            ],
            const SizedBox(height: 14),
            ],
          ],
          if (_goals != null && _in('planning')) ...[
            _goalsCard(context, _goals!).enter(_e(10)),
            const SizedBox(height: 14),
          ],
        ],
        if (_in('insights')) _categoriesCard(context).enter(11),
      ],
    );
  }

  // Cashflow's five areas (ADR 0029, the web app's lib/destinations.ts CASHFLOW_AREAS); 'all' shows every card.
  String _area = 'all';
  bool _in(String area) => _area == 'all' || _area == area;

  // Quick Expense (B3): saved expenses show here once the figures reload.
  Future<void> _quickExpense() async {
    final saved = await Navigator.of(context).push<bool>(QuickExpenseScreen.route());
    if (saved == true && mounted) await _loadData();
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
          _CardTitle('Goals',
              trailing:
                  '${goals.where((g) => g.progress >= 1).length} reached'),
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
                            style: const TextStyle(
                                fontSize: 13.5, fontWeight: FontWeight.w600)),
                      ),
                      Text(
                        '${money(g.saved, symbol: currencySymbol(g.currency))} of ${money(g.target, symbol: currencySymbol(g.currency))}',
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
                leading:
                    CategoryTile(icon: cat.icon, colour: Color(cat.colour)),
                title: Text(cat.name, style: const TextStyle(fontSize: 16)),
                trailing: SarvixIcon(SIcon.chevronRight,
                    color: context.colors.muted),
                onTap: () async {
                  if (await editCategory(context, cat) == true) setState(() {});
                },
              ),
          ],
        ),
      );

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

class _PlanningMetric extends StatelessWidget {
  const _PlanningMetric(
      {required this.label, required this.value, required this.tint});
  final String label, value;
  final Color tint;

  @override
  Widget build(BuildContext context) => SurfaceCard(
        color: tint,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 6),
          Text(value,
              style:
                  const TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
        ]),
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
              style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w600),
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
                      fontWeight: FontWeight.w600,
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
  // The note at the right may wrap under large text on a narrow phone instead of pushing past the card's edge.
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Text(title, style: Theme.of(context).textTheme.titleMedium),
          ),
          const SizedBox(width: 8),
          Flexible(child: Text(trailing, textAlign: TextAlign.end, style: Theme.of(context).textTheme.bodySmall)),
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

/// The area chips at the top of Cashflow: All, then the web's five areas (Money & Currencies, Planning & Forecasts,
/// Bills & Subscriptions, Debt & Shared Money, Insights). They filter the cards below; nothing is removed.
class _AreaChips extends StatelessWidget {
  const _AreaChips({required this.value, required this.onChanged});
  final String value;
  final ValueChanged<String> onChanged;
  static const areas = [
    ('all', 'All'),
    ('money', 'Money & Currencies'),
    ('planning', 'Planning & Forecasts'),
    ('bills', 'Bills & Subscriptions'),
    ('debt', 'Debt & Shared Money'),
    ('insights', 'Insights'),
  ];

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(children: [
          for (final (id, label) in areas)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: ChoiceChip(
                label: Text(label),
                selected: value == id,
                onSelected: (_) => onChanged(id),
                selectedColor: context.colors.container, // Pearl: the accent's soft tint marks the chosen area
                labelStyle: TextStyle(color: value == id ? context.colors.onContainer : context.colors.text, fontWeight: value == id ? FontWeight.w600 : FontWeight.w500),
              ),
            ),
        ]),
      );
}
