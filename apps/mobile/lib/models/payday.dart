/// Safe until payday and statement reconciliation, as the site answers them. The sums are the site's own
/// (lib/planningCore.ts, lib/reconcile.ts): the phone only shows them, so the two can't disagree.
library;

export 'task.dart' show dayKey;

double _num(Object? v) => v is num ? v.toDouble() : double.tryParse('$v') ?? 0;
List<Map<String, dynamic>> _rows(Object? v) =>
    [for (final row in v as List? ?? const []) if (row is Map<String, dynamic>) row];

/// How pay arrives: one model for all five ways (the web's lib/paySchedule.ts).
class PaySchedule {
  final String cadence;
  final String? anchor;
  final List<int> days;
  const PaySchedule(this.cadence, {this.anchor, this.days = const []});

  static const labels = {
    'weekly': 'Every week',
    'biweekly': 'Every two weeks',
    'twice-monthly': 'Twice a month',
    'monthly': 'Once a month',
    'irregular': 'No fixed day',
  };

  /// A plan saved before schedules had only a day of the month.
  factory PaySchedule.ofPlan(Map<String, dynamic> plan) {
    final s = plan['schedule'];
    if (s is Map && labels.containsKey(s['cadence'])) {
      return PaySchedule(s['cadence'] as String,
          anchor: s['anchor'] as String?, days: [for (final d in s['days'] as List? ?? const []) (d as num).toInt()]);
    }
    return PaySchedule('monthly', days: [(plan['payday'] as num?)?.toInt() ?? 1]);
  }

  bool get byDay => cadence == 'monthly' || cadence == 'twice-monthly';

  /// The site checks this again; here it only keeps Save from sending something that can't work.
  bool get valid {
    if (!byDay) return anchor != null;
    if (days.any((d) => d < 1 || d > 31)) return false;
    return cadence == 'monthly' ? days.length == 1 : days.length == 2 && days[0] < days[1];
  }

  /// The day of the month (1 to 28) older versions read.
  int get payday => (byDay ? days.first : int.parse(anchor!.substring(8))).clamp(1, 28);

  Map<String, dynamic> toJson() => {'cadence': cadence, 'anchor': anchor, 'days': days};
}

typedef PaydayDue = ({String name, String date, double amount, bool overdue, bool renewal});
typedef SetAside = ({String name, String targetDate, double left, int paydays, double? perPayday});

class SafeUntilPayday {
  final String currency;
  final String? payday;
  final int days;
  final double balance, dueTotal, reserveTotal, safe;
  final List<String> accounts, reserves;
  final List<PaydayDue> due;
  final List<String> warnings;
  final List<SetAside> setAsides;

  /// No payday is saved, or the one typed by hand has passed: there is no figure, only the warnings.
  final bool known;
  final bool hasSchedule;

  const SafeUntilPayday({
    required this.currency,
    required this.known,
    required this.hasSchedule,
    this.payday,
    this.days = 0,
    this.balance = 0,
    this.dueTotal = 0,
    this.reserveTotal = 0,
    this.safe = 0,
    this.accounts = const [],
    this.reserves = const [],
    this.due = const [],
    this.warnings = const [],
    this.setAsides = const [],
  });

  factory SafeUntilPayday.fromJson(Map<String, dynamic> json) {
    final safe = json['safe'] as Map<String, dynamic>?;
    final currency = '${json['currency']}';
    return SafeUntilPayday(
      currency: currency,
      known: safe != null,
      hasSchedule: json['cadence'] != null,
      payday: json['payday'] as String?,
      days: _num(safe?['days']).toInt(),
      balance: _num(safe?['balance']),
      dueTotal: _num(safe?['dueTotal']),
      reserveTotal: _num(safe?['reserveTotal']),
      safe: _num(safe?['safe']),
      accounts: [for (final a in _rows(safe?['accounts'])) '${a['name']}'],
      reserves: [for (final r in _rows(safe?['reserves'])) '${r['name']}'],
      due: [
        for (final d in _rows(safe?['due']))
          (name: '${d['name']}', date: '${d['date']}', amount: _num(d['amount']), overdue: d['overdue'] == true, renewal: d['kind'] == 'renewal')
      ],
      warnings: [for (final w in _rows(json['warnings'])) _warning(w, currency)],
      setAsides: [
        for (final s in _rows(json['setAsides']))
          (name: '${s['name']}', targetDate: '${s['targetDate']}', left: _num(s['left']), paydays: _num(s['paydays']).toInt(), perPayday: s['perPayday'] == null ? null : _num(s['perPayday']))
      ],
    );
  }

  static String _warning(Map<String, dynamic> w, String currency) {
    final names = (w['names'] as List? ?? const []).join(', ');
    return switch (w['kind']) {
      'none' => 'You have no debit, savings or cash account in $currency, so the balance is zero.',
      'empty' => '$names: no balance and no transactions yet. Add an opening balance on the web if there\'s money there.',
      _ => '$names: nothing recorded for ${w['days']} days, so the balance may be out of date.',
    };
  }
}

typedef StatementCandidate = ({String description, String date, double amount, bool afterStatement});

/// What the site answers for a statement's date and closing balance.
class StatementCheck {
  final double statement, sarvix, difference;
  final List<StatementCandidate> candidates;
  final bool confirmed;
  const StatementCheck({required this.statement, required this.sarvix, required this.difference, this.candidates = const [], this.confirmed = false});

  factory StatementCheck.fromJson(Map<String, dynamic> json) => StatementCheck(
        statement: _num(json['statementBalance']),
        sarvix: _num(json['appBalance']),
        difference: _num(json['difference']),
        confirmed: json['reconciled'] != null,
        candidates: [
          for (final c in _rows(json['candidates']))
            (description: '${c['description']}', date: '${c['date']}', amount: _num(c['amount']), afterStatement: c['afterStatement'] == true)
        ],
      );
}

typedef ReconciledPeriod = ({String id, String periodEnd, double statement, double sarvixNow, bool needsReview});

ReconciledPeriod reconciledPeriod(Map<String, dynamic> json) => (
      id: '${json['id']}',
      periodEnd: '${json['periodEnd']}',
      statement: _num(json['statementBalance']),
      sarvixNow: _num(json['appBalanceNow']),
      needsReview: json['needsReview'] == true,
    );

/// Each time a period was confirmed or reopened (ADR 0027), newest first. Never changed or deleted by the app.
typedef ReconciliationEvent = ({String periodEnd, bool confirmed, double statement, double sarvix, int changes, DateTime at});

class ReconciliationHistory {
  const ReconciliationHistory({this.periods = const [], this.events = const []});
  final List<ReconciledPeriod> periods;
  final List<ReconciliationEvent> events;

  factory ReconciliationHistory.fromJson(Map<String, dynamic> json) => ReconciliationHistory(
        periods: [for (final row in _rows(json['history'])) reconciledPeriod(row)],
        events: [
          for (final e in _rows(json['events']))
            (
              periodEnd: '${e['periodEnd']}',
              confirmed: e['event'] == 'CONFIRMED',
              statement: _num(e['statementBalance']),
              sarvix: _num(e['appBalance']),
              changes: _num(e['changes']).toInt(),
              at: DateTime.tryParse('${e['at']}')?.toLocal() ?? DateTime(2000),
            )
        ],
      );
}
