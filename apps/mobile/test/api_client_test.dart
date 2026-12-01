import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/subscription.dart';
import 'package:sarvam_maya_core/models/transaction.dart';
import 'package:sarvam_maya_core/models/payday.dart';
import 'package:sarvam_maya_core/services/api_client.dart';

void main() {
  group('ApiClient and Data Models', () {
    test('defaultBaseUrl points to live Vercel backend', () {
      expect(ApiClient.defaultBaseUrl, 'https://sarvam-maya-core.vercel.app');
    });

    test('signs in, extracts cookies, and sets session headers', () async {
      final client = MockClient((request) async {
        if (request.url.path == '/api/auth/csrf') {
          return http.Response(
            jsonEncode({'csrfToken': 'csrf-12345'}),
            200,
            headers: {
              'content-type': 'application/json',
              'set-cookie':
                  '__Host-next-auth.csrf-token=csrf-token-val; Path=/; HttpOnly',
            },
          );
        }
        if (request.url.path == '/api/auth/callback/credentials') {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          expect(body['email'], 'admin@sarvam.ai');
          expect(body['password'], 'secret123');
          return http.Response(
            jsonEncode({'url': 'https://sarvam-maya-core.vercel.app/'}),
            200,
            headers: {
              'content-type': 'application/json',
              'set-cookie':
                  '__Secure-next-auth.session-token=sess-token-xyz; Path=/; HttpOnly',
            },
          );
        }
        return http.Response('Not Found', 404);
      });

      final api = ApiClient(client: client);
      expect(api.isSignedIn, isFalse);

      final ok = await api.signIn('admin@sarvam.ai', 'secret123');
      expect(ok, isTrue);
      expect(api.isSignedIn, isTrue);
      expect(api.userEmail, 'admin@sarvam.ai');
      expect(api.sessionToken, 'sess-token-xyz');
    });

    test('a wrong password or a refused sign-in is not a sign-in', () async {
      MockClient answer(int status, String error) =>
          MockClient((request) async {
            if (request.url.path == '/api/auth/csrf') {
              return http.Response(jsonEncode({'csrfToken': 'c'}), 200);
            }
            return http.Response(
                jsonEncode({
                  'url':
                      'https://sarvam-maya-core.vercel.app/login?error=$error'
                }),
                status);
          });

      final wrong = ApiClient(client: answer(401, 'CredentialsSignin'));
      expect(await wrong.signIn('a@b.c', 'nope'), isFalse);
      expect(wrong.isSignedIn, isFalse);
      expect(wrong.lastSignInError, 'Wrong email or password.');

      final limited = ApiClient(
          client: answer(401,
              'Too many sign-in attempts. Wait 15 minutes and try again.'));
      expect(await limited.signIn('a@b.c', 'nope'), isFalse);
      expect(limited.lastSignInError,
          'Too many sign-in attempts. Wait 15 minutes and try again.');

      // A 200 without a session cookie (a redirect page, a proxy) isn't a sign-in either.
      final noCookie = ApiClient(client: answer(200, ''));
      expect(await noCookie.signIn('a@b.c', 'x'), isFalse);
      expect(noCookie.isSignedIn, isFalse);

      // NextAuth's own codes aren't sentences for a person.
      final config = ApiClient(client: answer(500, 'Configuration'));
      expect(await config.signIn('a@b.c', 'x'), isFalse);
      expect(config.lastSignInError, "Couldn't sign in (500). Try again.");
    });

    test('getTransactions fetches and parses transaction records', () async {
      final sampleTx = [
        {
          'id': 'tx-1',
          'type': 'EXPENSE',
          'description': 'Trader Joes',
          'merchant': 'Trader Joes',
          'categoryId': 'cat-groceries',
          'currency': 'USD',
          'amount': 45.20,
          'date': '2026-10-27',
          'accountId': 'acc-checking',
          'tags': ['groceries', 'food'],
          'notes': 'Weekly groceries',
          'isRecurring': false,
          'category': {
            'id': 'cat-groceries',
            'name': 'Groceries',
            'icon': 'groceries',
            'color': '#4CAF50',
          },
          'account': {
            'id': 'acc-checking',
            'name': 'Everyday Checking',
          },
        }
      ];

      final client = MockClient((request) async {
        if (request.url.path == '/api/expenses/transactions') {
          return http.Response(
            jsonEncode(sampleTx),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('Not Found', 404);
      });

      final api = ApiClient(client: client);
      final list = await api.getTransactions();

      expect(list.length, 1);
      final item = list.first;
      expect(item.id, 'tx-1');
      expect(item.description, 'Trader Joes');
      expect(item.amount, 45.20);
      expect(item.currency, 'USD');
      expect(item.categoryName, 'Groceries');
      expect(item.tags, ['groceries', 'food']);
    });

    test('createTransaction sends schema-compliant payload', () async {
      var called = false;
      final client = MockClient((request) async {
        if (request.url.path == '/api/expenses/transactions') {
          called = true;
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          expect(body['type'], 'EXPENSE');
          expect(body['description'], 'Coffee');
          expect(body['amount'], 4.5);
          expect(body['currency'], 'USD');
          expect(body['accountId'], 'acc-1');
          return http.Response(
            jsonEncode({
              'id': 'tx-new',
              'type': body['type'],
              'description': body['description'],
              'amount': body['amount'],
              'currency': body['currency'],
              'date': body['date'],
              'accountId': body['accountId'],
            }),
            201,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('Not Found', 404);
      });

      final api = ApiClient(client: client);
      final res = await api.createTransaction(
        ExpenseTransactionInput(
          type: 'EXPENSE',
          description: 'Coffee',
          amount: 4.5,
          date: DateTime(2026, 10, 27),
          accountId: 'acc-1',
        ),
      );

      expect(called, isTrue);
      expect(res.id, 'tx-new');
      expect(res.amount, 4.5);
    });

    test('getSubscriptions and createSubscription handle billing models',
        () async {
      final sampleSubs = [
        {
          'id': 'sub-netflix',
          'name': 'Netflix',
          'amount': 15.49,
          'currency': 'USD',
          'billingCycle': 'monthly',
          'nextRenewal': '2026-11-01',
          'active': true,
          'notes': 'Standard 4K',
        }
      ];

      final client = MockClient((request) async {
        if (request.url.path == '/api/budget/subscriptions') {
          if (request.method == 'GET') {
            return http.Response(
              jsonEncode(sampleSubs),
              200,
              headers: {'content-type': 'application/json'},
            );
          }
          if (request.method == 'POST') {
            final body = jsonDecode(request.body) as Map<String, dynamic>;
            return http.Response(
              jsonEncode({
                'id': 'sub-spotify',
                'name': body['name'],
                'amount': body['amount'],
                'currency': body['currency'],
                'billingCycle': body['billingCycle'],
                'active': body['active'],
              }),
              201,
              headers: {'content-type': 'application/json'},
            );
          }
        }
        return http.Response('Not Found', 404);
      });

      final api = ApiClient(client: client);
      final subs = await api.getSubscriptions();
      expect(subs.length, 1);
      expect(subs.first.name, 'Netflix');
      expect(subs.first.amount, 15.49);
      expect(subs.first.billingCycle, 'monthly');

      final created = await api.createSubscription(
        const SubscriptionInput(
          name: 'Spotify',
          amount: 9.99,
          currency: 'USD',
          billingCycle: 'monthly',
        ),
      );
      expect(created.id, 'sub-spotify');
      expect(created.name, 'Spotify');
      expect(created.amount, 9.99);
    });

    test('loads remittance history and saves a manual subscription check-in',
        () async {
      final client = MockClient((request) async {
        if (request.url.path == '/api/finance/remittances') {
          return http.Response(
            jsonEncode({
              'rows': [
                {
                  'id': 'rem-1',
                  'recipientAlias': 'Family',
                  'sourceCurrency': 'USD',
                  'destinationCurrency': 'INR',
                  'sourceAmount': 100,
                  'destinationAmount': 8300,
                  'feeAmount': 2,
                  'effectiveRate': 83,
                  'status': 'SETTLED',
                  'settledOn': '2026-11-20',
                }
              ]
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if (request.url.path == '/api/budget/subscriptions' &&
            request.method == 'PATCH') {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          expect(body['id'], 'sub-1');
          expect(body['lastUsedAt'], '2026-11-22');
          expect(body['usageNote'], 'Used yesterday');
          return http.Response(
            jsonEncode({
              'id': 'sub-1',
              'name': 'Music',
              'amount': 9.99,
              'currency': 'USD',
              'billingCycle': 'monthly',
              'active': true,
              'lastUsedAt': '2026-11-22',
              'usageNote': 'Used yesterday',
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('Not Found', 404);
      });

      final api = ApiClient(client: client);
      final remittances = await api.getRemittances();
      expect(remittances.single.status, 'SETTLED');
      expect(remittances.single.destinationAmount, 8300);
      final updated = await api.updateSubscriptionCheckIn(
        id: 'sub-1',
        lastUsedAt: DateTime(2026, 11, 22),
        usageNote: 'Used yesterday',
      );
      expect(updated.lastUsedAt, DateTime(2026, 11, 22));
      expect(updated.usageNote, 'Used yesterday');
    });

    test('loads and saves account-owned salary planning preferences', () async {
      var saved = false;
      final client = MockClient((request) async {
        if (request.url.path == '/api/finance/planning' &&
            request.method == 'GET') {
          return http.Response(
              jsonEncode({
                'salaryPlans': [
                  {
                    'id': 'salary-1',
                    'name': 'Main salary',
                    'payday': 15,
                    'allocations': {
                      'bills': 50,
                      'savings': 20,
                      'discretionary': 30
                    },
                    'active': true
                  }
                ]
              }),
              200);
        }
        if (request.url.path == '/api/finance/planning' &&
            request.method == 'PUT') {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          expect(body['payday'], 15);
          expect((body['allocations'] as Map)['savings'], 25.0);
          saved = true;
          return http.Response(jsonEncode({...body, 'id': 'salary-1'}), 200);
        }
        return http.Response('Not Found', 404);
      });
      final api = ApiClient(client: client);
      final plans = await api.getSalaryPlans();
      expect(plans.single['id'], 'salary-1');
      await api.saveSalaryPlan(
          id: 'salary-1',
          schedule: const PaySchedule('monthly', days: [15]),
          allocations: {'bills': 45, 'savings': 25, 'discretionary': 30});
      expect(saved, isTrue);
    });

    group('API errors', () {
      test('a member at the file limit gets the quota message', () {
        final e = HttpException.from(
          http.Response(
              jsonEncode({
                'code': 'MEMBER_FILE_QUOTA_EXCEEDED',
                'message':
                    'Member storage quota reached (500 files max). Delete existing files to upload more.'
              }),
              403),
          'Upload failed',
        );
        expect(e.code, HttpException.memberFileQuotaExceeded);
        expect(e.userMessage,
            'Member upload quota reached (500 files limit). Please manage storage on Web.');
      });

      test('other refusals keep the server message', () {
        final e = HttpException.from(
            http.Response(
                jsonEncode({
                  'code': 'STORAGE_NOT_CONFIGURED',
                  'message': 'Connect your Drive'
                }),
                400),
            'Upload failed');
        expect(e.userMessage, 'Connect your Drive');
      });

      test('a response without JSON falls back to the action and status', () {
        final e = HttpException.from(
            http.Response('<html>', 502), 'Failed to load accounts');
        expect(e.code, isNull);
        expect(e.message, 'Failed to load accounts (502)');
      });
    });
  });
}
