/// The loan payoff estimate (finance #20, #21), the same rules as the web app's `compareDebtStrategies`
/// (apps/web/src/lib/financeMath.ts): whole cents and basis points, interest rounded each month, minimum payments
/// first, then the extra (plus any paid-off debt's freed minimum) to one debt at a time: the smallest balance
/// (snowball) or the highest rate (avalanche, ties to the smaller balance). At most 600 months. Both apps check
/// themselves against the same cases: apps/web/src/lib/financeVectors.json.
library;

class Debt {
  const Debt({required this.balanceCents, required this.aprBps, required this.minimumCents});
  final int balanceCents;
  final int aprBps;
  final int minimumCents;
}

class PayoffResult {
  const PayoffResult({required this.months, required this.interestCents, required this.remainingCents});
  final int months;
  final int interestCents;
  final int remainingCents;
}

/// JS Math.round for the non-negative values here (halves round up).
int _round(num v) => (v + 0.5).floor();

PayoffResult simulatePayoff(List<Debt> input, int extraCents, {required bool avalanche}) {
  final debts = [
    for (final d in input)
      (balance: d.balanceCents < 0 ? 0 : d.balanceCents, apr: d.aprBps < 0 ? 0 : d.aprBps, minimum: d.minimumCents < 0 ? 0 : d.minimumCents),
  ];
  final balances = [for (final d in debts) d.balance];
  var interest = 0, months = 0;
  while (balances.any((b) => b > 0) && months < 600) {
    months++;
    for (var i = 0; i < debts.length; i++) {
      final add = _round(balances[i] * debts[i].apr / 120000);
      balances[i] += add;
      interest += add;
    }
    var available = extraCents < 0 ? 0 : extraCents;
    for (var i = 0; i < debts.length; i++) {
      if (balances[i] <= 0) {
        available += debts[i].minimum; // a paid-off debt's minimum rolls over
        continue;
      }
      final pay = balances[i] < debts[i].minimum ? balances[i] : debts[i].minimum;
      balances[i] -= pay;
      available += debts[i].minimum - pay;
    }
    final order = [for (var i = 0; i < debts.length; i++) if (balances[i] > 0) i]
      ..sort((a, b) => avalanche
          ? (debts[b].apr - debts[a].apr != 0 ? debts[b].apr - debts[a].apr : balances[a] - balances[b])
          : balances[a] - balances[b]);
    for (final i in order) {
      final pay = balances[i] < available ? balances[i] : available;
      balances[i] -= pay;
      available -= pay;
      if (available < 0) available = 0;
    }
  }
  return PayoffResult(months: months, interestCents: interest, remainingCents: balances.fold(0, (s, b) => s + b));
}
