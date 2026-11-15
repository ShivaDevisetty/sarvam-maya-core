/// A budget from /api/expenses/budgets (ADR 0019): a limit for its current period (weekly, monthly or custom dates)
/// over some categories, or over all spending.
library;

double _number(Object? value) =>
    value is num ? value.toDouble() : double.tryParse(value?.toString() ?? '') ?? 0;

class Budget {
  const Budget({
    required this.id,
    required this.name,
    required this.currency,
    required this.limit,
    required this.spent,
    this.period = 'MONTHLY',
    this.pinned = false,
  });

  final String id, name, currency, period;
  final double limit, spent;
  final bool pinned;

  /// How much of the limit is used, 0 when there's no limit (can pass 1).
  double get used => limit > 0 ? spent / limit : 0;

  factory Budget.fromJson(Map<String, dynamic> json) {
    final current = json['current'];
    return Budget(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      currency: json['currency']?.toString() ?? 'USD',
      limit: _number(json['amount']), // a string on the wire, like every Decimal
      spent: current is Map ? _number(current['spent']) : 0,
      period: json['period']?.toString() ?? 'MONTHLY',
      pinned: json['pinned'] == true,
    );
  }
}

/// A savings goal from /api/expenses/goals; `saved` is worked out on the server.
class Goal {
  const Goal({
    required this.id,
    required this.name,
    required this.currency,
    required this.target,
    required this.saved,
    this.targetDate,
  });

  final String id, name, currency;
  final double target, saved;
  final DateTime? targetDate;

  double get progress => target > 0 ? (saved / target).clamp(0.0, 1.0) : 0;

  factory Goal.fromJson(Map<String, dynamic> json) => Goal(
        id: json['id']?.toString() ?? '',
        name: json['name']?.toString() ?? '',
        currency: json['currency']?.toString() ?? 'USD',
        target: _number(json['targetAmount']),
        saved: _number(json['saved']),
        targetDate: DateTime.tryParse(json['targetDate']?.toString() ?? ''),
      );
}
