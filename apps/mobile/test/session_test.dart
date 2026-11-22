import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/main.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/session.dart';
import 'package:sarvam_maya_core/shell/app_shell.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/live_state.dart';

// Phase A: the phone learns the role from the site's /api/auth/session, shows members only what they may open, and
// tells an admin-only refusal apart from an ended session. Only the site ends a session, never a network failure.

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status,
        headers: {'content-type': 'application/json'});

Map<String, Object> _user(String role) => {
      'user': {'email': 'someone@example.test', 'role': role},
      'expires': '2026-12-21T00:00:00.000Z',
    };

ApiClient _client(FutureOr<http.Response> Function(http.Request) handler,
        {bool signedIn = true}) =>
    ApiClient(
        client: MockClient((req) async => handler(req)),
        signedInForTest: signedIn);

/// A screen on an admin-only route that the site refuses with 401.
class _AdminOnlyProbe extends StatefulWidget {
  const _AdminOnlyProbe();
  @override
  State<_AdminOnlyProbe> createState() => _AdminOnlyProbeState();
}

class _AdminOnlyProbeState extends State<_AdminOnlyProbe>
    with LiveLoad<_AdminOnlyProbe, List<Object>> {
  @override
  String get cacheKey => 'probe';
  @override
  void applyLive(List<Object> data) {}
  @override
  void initState() {
    super.initState();
    startLive(
        () async => throw const HttpException('Unauthorized', status: 401));
  }

  @override
  Widget build(BuildContext context) => failure == null
      ? const SizedBox()
      : LoadFailedCard(failure: failure!, onRetry: () {});
}

Widget _wrap(Widget child) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: Scaffold(body: child),
    );

void main() {
  // No phone unlock in tests unless a test brings its own (lock_test.dart).
  setUp(() => LocalUnlock.instance = const NoUnlock());
  // The app's own font, so text is as wide as on a phone (the test font's square glyphs are wider).
  setUpAll(() async {
    await (FontLoader('Metropolis')
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Regular.otf'))
          ..addFont(rootBundle.load('assets/fonts/Metropolis-Bold.otf')))
        .load();
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  group('checkSession', () {
    test('an admin and a member are told apart', () async {
      final admin = _client((_) => _json(_user('ADMIN')));
      expect(await admin.checkSession(), SessionCheck.active);
      expect(admin.account.value!.isAdmin, isTrue);
      final member = _client((_) => _json(_user('MEMBER')));
      expect(await member.checkSession(), SessionCheck.active);
      expect(member.account.value!.isAdmin, isFalse);
    });

    test('no session is expired, a revoked one keeps only expires', () async {
      expect(
          await _client((_) => _json({})).checkSession(), SessionCheck.expired);
      expect(
          await _client((_) => _json({'expires': '2026-12-21'})).checkSession(),
          SessionCheck.revoked);
      expect(
          await _client((_) => _json({'error': 'Unauthorized'}, 401))
              .checkSession(),
          SessionCheck.expired);
    });

    test('the site being unreachable or failing says nothing about the session',
        () async {
      final offline = _client((_) => throw http.ClientException('offline'));
      await expectLater(
          offline.checkSession(), throwsA(isA<http.ClientException>()));
      final broken = _client((_) => http.Response('oops', 500));
      await expectLater(broken.checkSession(), throwsA(isA<HttpException>()));
      await offline.revalidate();
      await broken.revalidate();
      expect(offline.isSignedIn, isTrue);
      expect(broken.isSignedIn, isTrue);
      expect(offline.ended.value, isNull);
    });

    test('revalidate ends a revoked session', () async {
      final api = _client((_) => _json({'expires': '2026-12-21'}));
      await api.revalidate();
      expect(api.ended.value, SessionEnd.revoked);
      expect(api.isSignedIn, isFalse);
      expect(api.account.value, isNull);
    });
  });

  test('signing in learns the role from the site', () async {
    final api = ApiClient(
      client: MockClient((req) async => switch (req.url.path) {
            '/api/auth/csrf' => _json({'csrfToken': 'c'}),
            '/api/auth/callback/credentials' => http.Response('{}', 200,
                  headers: {
                    'set-cookie': '__Secure-next-auth.session-token=abc; Path=/'
                  }),
            '/api/auth/session' => _json(_user('MEMBER')),
            _ => http.Response('', 404),
          }),
    );
    expect(await api.signIn('someone@example.test', 'pw'), isTrue);
    expect(api.account.value!.role, 'MEMBER');
    expect(api.ended.value, isNull);
  });

  group('a 401 on an admin-only route', () {
    testWidgets(
        'for a member whose session stands is "not open", not a sign-out',
        (tester) async {
      ApiClient.instance = _client((_) => _json(_user('MEMBER')));
      await tester.pumpWidget(_wrap(const _AdminOnlyProbe()));
      await tester.pump();
      await tester.pump();
      expect(find.text("This part of Sarvix Core isn't open to your account."),
          findsOneWidget);
      expect(ApiClient.instance.ended.value, isNull);
      expect(ApiClient.instance.isSignedIn, isTrue);
    });

    testWidgets('with an expired session ends it', (tester) async {
      ApiClient.instance = _client((_) => _json({}));
      await tester.pumpWidget(_wrap(const _AdminOnlyProbe()));
      await tester.pump();
      await tester.pump();
      expect(ApiClient.instance.ended.value, SessionEnd.expired);
      expect(ApiClient.instance.isSignedIn, isFalse);
    });

    testWidgets('while offline keeps the session and says offline',
        (tester) async {
      ApiClient.instance =
          _client((_) => throw http.ClientException('offline'));
      await tester.pumpWidget(_wrap(const _AdminOnlyProbe()));
      await tester.pump();
      await tester.pump();
      expect(find.text("You're offline."), findsOneWidget);
      expect(ApiClient.instance.ended.value, isNull);
      expect(ApiClient.instance.isSignedIn, isTrue);
    });
  });

  group('the modules follow the role', () {
    Future<void> shell(WidgetTester tester) async {
      tester.view.physicalSize = const Size(1440, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
          _wrap(AppShell(appearance: AppearanceSettings(), onSignOut: () {})));
      await tester.pump(const Duration(milliseconds: 500));
    }

    testWidgets('the admin sees To-Do', (tester) async {
      ApiClient.instance = _client((_) => _json(<Object>[]));
      ApiClient.instance.account.value = const Account(role: 'ADMIN');
      await shell(tester);
      expect(find.text('To-Do'), findsWidgets);
    });

    testWidgets('a member, or an account whose role is not known yet, does not',
        (tester) async {
      ApiClient.instance = _client((_) => _json(<Object>[]));
      ApiClient.instance.account.value = const Account(role: 'MEMBER');
      await shell(tester);
      expect(find.text('To-Do'), findsNothing);
      expect(find.text('Cashflow'), findsWidgets);

      ApiClient.instance.account.value = null; // not known yet
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('To-Do'), findsNothing);

      ApiClient.instance.account.value = const Account(role: 'ADMIN');
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('To-Do'), findsWidgets, reason: 'arrives with the role');
    });

    testWidgets("My IDs is the admin's; Look around has no sample of it",
        (tester) async {
      ApiClient.instance = _client((_) => _json(<Object>[]));
      ApiClient.instance.account.value = const Account(role: 'ADMIN');
      await shell(tester);
      expect(find.text('My IDs'), findsWidgets);
      ApiClient.instance.account.value = const Account(role: 'MEMBER');
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('My IDs'), findsNothing);
    });

    testWidgets('on a phone, modules past six sit behind More', (tester) async {
      tester.view.physicalSize = const Size(390, 1400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      ApiClient.instance = _client((_) => _json(<Object>[]));
      ApiClient.instance.account.value = const Account(role: 'ADMIN');
      await tester.pumpWidget(
          _wrap(AppShell(appearance: AppearanceSettings(), onSignOut: () {})));
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.byType(NavigationDestination), findsNWidgets(6));
      expect(find.text('More'), findsOneWidget);
      await tester.tap(find.text('More'));
      for (var i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      await tester.tap(find.descendant(
          of: find.byType(BottomSheet), matching: find.text('My IDs')));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('Read only on the phone · change them on the web'),
          findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('Look around shows every module with its samples',
        (tester) async {
      ApiClient.instance = _client((_) => _json(<Object>[]), signedIn: false);
      await shell(tester);
      expect(find.text('To-Do'), findsWidgets);
      expect(find.text('My IDs'), findsNothing);
    });
  });

  testWidgets('after a session ends, Look around still shows its samples',
      (tester) async {
    tester.view.physicalSize = const Size(1440, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    ApiClient.instance = _client((_) => _json(<Object>[]), signedIn: false);
    ApiClient.instance.ended.value = SessionEnd.expired;
    await tester.pumpWidget(const SarvamApp());
    await tester.pump(const Duration(seconds: 1));
    await tester.tap(find.text('Look around with sample data'));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(ApiClient.instance.ended.value, isNull);
    expect(find.text("Groceries · Trader Joe's"), findsOneWidget);
    await tester.pump(const Duration(seconds: 1));
  });
}
