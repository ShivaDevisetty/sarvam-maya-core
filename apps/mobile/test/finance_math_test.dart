import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/data/finance_math.dart';

// The loan payoff estimate against the cases the web app checks too (apps/web/src/lib/financeVectors.json,
// npm run check:finance-math), so the phone and the web give the same months and interest.
void main() {
  final file = File('../web/src/lib/financeVectors.json');
  final cases = (jsonDecode(file.readAsStringSync()) as Map<String, dynamic>)['cases'] as List<dynamic>;

  test('the shared cases are there', () => expect(cases.length, greaterThanOrEqualTo(5)));

  for (final raw in cases) {
    final c = raw as Map<String, dynamic>;
    final debts = [
      for (final d in c['debts'] as List<dynamic>)
        Debt(
          balanceCents: (d as Map<String, dynamic>)['balanceCents'] as int,
          aprBps: d['aprBps'] as int,
          minimumCents: d['minimumCents'] as int,
        ),
    ];
    final extra = c['extraCents'] as int;
    final expected = c['expected'] as Map<String, dynamic>;
    for (final avalanche in [false, true]) {
      final name = avalanche ? 'avalanche' : 'snowball';
      test('${c['name']} ($name)', () {
        final want = expected[name] as Map<String, dynamic>;
        final got = simulatePayoff(debts, extra, avalanche: avalanche);
        expect(got.months, want['months'], reason: 'months');
        expect(got.interestCents, want['interestCents'], reason: 'interest');
        expect(got.remainingCents, want['remainingCents'], reason: 'remaining');
      });
    }
  }
}
