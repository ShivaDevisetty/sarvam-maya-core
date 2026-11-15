import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/models/budget.dart';

// The site's /api/expenses/budgets and /api/expenses/goals shapes (ADR 0019).
void main() {
  test('a budget reads its limit (a string) and its current period', () {
    final b = Budget.fromJson({
      'id': 'b1', 'name': 'Food', 'currency': 'USD', 'amount': '600.00', 'period': 'WEEKLY', 'pinned': true,
      'current': {'start': '2026-11-09', 'end': '2026-11-15', 'spent': 750},
      'history': [],
    });
    expect(b.limit, 600);
    expect(b.spent, 750);
    expect(b.used, closeTo(1.25, 1e-9));
    expect(b.period, 'WEEKLY');
    expect(b.pinned, isTrue);
  });

  test('a budget with no limit or period is 0% used', () {
    final b = Budget.fromJson({'id': 'b2', 'name': 'All', 'amount': '0'});
    expect(b.used, 0);
    expect(b.spent, 0);
  });

  test('a goal reads its target and saved amount, and caps progress', () {
    final g = Goal.fromJson({'id': 'g1', 'name': 'Trip', 'currency': 'INR', 'targetAmount': '1000', 'saved': 1250.5, 'targetDate': '2027-05-01'});
    expect(g.target, 1000);
    expect(g.saved, 1250.5);
    expect(g.progress, 1);
    expect(g.targetDate, DateTime(2027, 5, 1));
    expect(Goal.fromJson({'id': 'g2', 'name': 'Overdrawn', 'targetAmount': '100', 'saved': -20, 'targetDate': null}).progress, 0);
  });
}
