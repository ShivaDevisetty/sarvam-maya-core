import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/main.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/session.dart';

// Phase B: the session cookie is kept in the phone's secure store (a fake here), restored at launch and checked
// with the site, renewed when the site renews it, and cleared only on sign-out or the site's word, never because
// the network failed. Nothing but the cookie, the role and the email is kept.

const _cookie = '__Secure-next-auth.session-token';
const _password = 'correct horse battery staple';

class _FakeStore implements SessionStore {
  String? raw;
  bool failReads = false, failWrites = false;
  int clears = 0;

  @override
  Future<StoredSession?> read() async {
    if (failReads) throw Exception('keystore unavailable');
    return StoredSession.decode(raw);
  }

  @override
  Future<void> write(StoredSession session) async {
    if (failWrites) throw Exception('keystore full');
    raw = session.encode();
  }

  @override
  Future<void> clear() async {
    clears++;
    raw = null;
  }

  StoredSession? get kept => StoredSession.decode(raw);
}

http.Response _json(Object body, [Map<String, String> headers = const {}]) =>
    http.Response(jsonEncode(body), 200,
        headers: {'content-type': 'application/json', ...headers});

final _member = {
  'user': {'email': 'someone@example.test', 'role': 'MEMBER'},
  'expires': '2026-12-21T00:00:00.000Z',
};

/// The site: sign-in sets [_cookie]=first; /api/auth/session answers [session] (and may renew the cookie).
ApiClient _api(_FakeStore store,
        {FutureOr<http.Response> Function()? session,
        List<String>? sentCookies}) =>
    ApiClient(
      store: store,
      client: MockClient((req) async {
        sentCookies?.add(req.headers['Cookie'] ?? '');
        return switch (req.url.path) {
          '/api/auth/csrf' => _json({'csrfToken': 'c'}),
          '/api/auth/callback/credentials' => _json(
              {}, {'set-cookie': '$_cookie=first; Path=/; Secure; HttpOnly'}),
          '/api/auth/session' => await (session ?? () => _json(_member))(),
          '/api/auth/signout' => _json({}),
          _ => _json(<Object>[]),
        };
      }),
    );

StoredSession _keptFirst() => const StoredSession(
    cookies: {_cookie: 'first'}, role: 'MEMBER', email: 'someone@example.test');

void main() {
  // No phone unlock in tests unless a test brings its own (lock_test.dart).
  setUp(() => LocalUnlock.instance = const NoUnlock());
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  test('signing in keeps the cookie, role and email, never the password',
      () async {
    final store = _FakeStore();
    final api = _api(store);
    expect(await api.signIn('someone@example.test', _password), isTrue);
    await api.storeIdle;
    expect(store.kept!.cookies, {_cookie: 'first'});
    expect(store.kept!.role, 'MEMBER');
    expect(store.raw, isNot(contains(_password)));
    expect(store.raw, isNot(contains('csrf')));
  });

  test('a kept session is restored after the site confirms it', () async {
    final store = _FakeStore()..raw = _keptFirst().encode();
    final sent = <String>[];
    final api = _api(store, sentCookies: sent);
    expect(await api.restore(), Restore.restored);
    expect(api.isSignedIn, isTrue);
    expect(api.account.value!.role, 'MEMBER');
    expect(sent.single,
        contains('$_cookie=first')); // the kept cookie went to the site
  });

  test('a renewed cookie replaces the kept one', () async {
    final store = _FakeStore()..raw = _keptFirst().encode();
    final api = _api(store,
        session: () =>
            _json(_member, {'set-cookie': '$_cookie=second; Path=/'}));
    expect(await api.restore(), Restore.restored);
    await api.storeIdle;
    expect(store.kept!.cookies[_cookie], 'second');
  });

  test('an expired or revoked kept session is cleared', () async {
    for (final answer in [
      <String, Object>{},
      {'expires': '2026-12-21'}
    ]) {
      final store = _FakeStore()..raw = _keptFirst().encode();
      final api = _api(store, session: () => _json(answer));
      expect(await api.restore(), Restore.ended);
      await api.storeIdle;
      expect(store.raw, isNull);
      expect(api.isSignedIn, isFalse);
    }
  });

  test('offline at launch keeps the session and its role', () async {
    for (final failure in <FutureOr<http.Response> Function()>[
      () => throw http.ClientException('offline'),
      () => Future<http.Response>.error(TimeoutException('slow')),
      () => http.Response('down', 503),
    ]) {
      final store = _FakeStore()..raw = _keptFirst().encode();
      final api = _api(store, session: failure);
      expect(await api.restore(), Restore.offline);
      await api.storeIdle;
      expect(store.kept, isNotNull,
          reason: 'a network failure never clears it');
      expect(api.isSignedIn, isTrue);
      expect(api.account.value!.role, 'MEMBER');
    }
  });

  test('signing out clears the kept session', () async {
    final store = _FakeStore();
    final api = _api(store);
    await api.signIn('someone@example.test', _password);
    await api.signOut();
    await api.storeIdle;
    expect(store.raw, isNull);
  });

  test(
      'a store that fails to read signs in; one that fails to write still works',
      () async {
    final unreadable = _FakeStore()..failReads = true;
    expect(await _api(unreadable).restore(), Restore.none);

    final unwritable = _FakeStore()..failWrites = true;
    final api = _api(unwritable);
    expect(await api.signIn('someone@example.test', _password), isTrue);
    await api
        .storeIdle; // the failure is swallowed, the session works in memory
    expect(api.isSignedIn, isTrue);
  });

  test('a damaged or older stored value is ignored', () {
    expect(StoredSession.decode('not json'), isNull);
    expect(StoredSession.decode('{"cookies":{}}'), isNull);
    expect(StoredSession.decode(null), isNull);
  });

  test('the web build keeps nothing', () async {
    const web = NoSessionStore();
    await web.write(_keptFirst());
    expect(await web.read(), isNull);
  });

  testWidgets(
      'the app opens signed in on a kept session, and back on sign-in once it ends',
      (tester) async {
    tester.view.physicalSize = const Size(1440, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final store = _FakeStore()..raw = _keptFirst().encode();
    var answer = <String, Object>{..._member};
    ApiClient.instance = _api(store, session: () => _json(answer));
    await tester.pumpWidget(const SarvamApp());
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Sign in'), findsNothing);
    expect(find.text('Cashflow'), findsWidgets); // the shell

    answer = {'expires': '2026-12-21'}; // revoked meanwhile
    await ApiClient.instance.revalidate();
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Sign in'), findsWidgets);
    expect(find.text(SessionEnd.revoked.message), findsOneWidget);
    await tester.pump(const Duration(seconds: 4));
  });
}
