import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/shortcuts.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/shell/phone_navigation.dart';

// Favorites and recents on the phone (ADR 0029, T07, T08): the server's lists, a star shown at once and put back when
// the server refuses, and every place's route shared with the web.
http.Response _json(Object body, [int status = 200]) => http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

void main() {
  test('a favorite the server refuses is put back, and a full list says so', () async {
    final refused = ApiClient(client: MockClient((req) async => _json({'error': 'Unauthorized'}, 401)), signedInForTest: true);
    expect(await refused.toggleFavorite(const PageShortcut('/fitness', 'Fitness')), 'failed');
    expect(refused.shortcuts.value.favorites, isEmpty);
    final full = ApiClient(client: MockClient((req) async => _json({'error': 'Favorites holds 12 pages. Remove one first.'}, 409)), signedInForTest: true);
    expect(await full.toggleFavorite(const PageShortcut('/fitness', 'Fitness')), 'full');
    expect(full.shortcuts.value.favorites, isEmpty);
  });

  test('a star tap sends one change, not the whole list', () async {
    Object? sent;
    final api = ApiClient(client: MockClient((req) async { sent = jsonDecode(req.body); return _json({'favorites': [{'route': '/fitness', 'label': 'Fitness'}], 'recents': <Object>[]}); }), signedInForTest: true);
    await api.toggleFavorite(const PageShortcut('/fitness', 'Fitness'));
    expect(sent, {'favorite': {'route': '/fitness', 'label': 'Fitness'}, 'on': true});
  });

  test('a favorite the server keeps shows its cleaned lists', () async {
    final api = ApiClient(
      client: MockClient((req) async => _json({'favorites': [{'route': '/fitness', 'label': 'Fitness'}], 'recents': <Object>[]})),
      signedInForTest: true,
    );
    await api.toggleFavorite(const PageShortcut('/fitness', 'Fitness'));
    expect(api.shortcuts.value.favorites.single.route, '/fitness');
  });

  test('bad or missing lists read as empty, never crash', () {
    expect(ShortcutLists.fromJson(null).favorites, isEmpty);
    expect(ShortcutLists.fromJson(<Object>[]).recents, isEmpty);
    expect(ShortcutLists.fromJson({'favorites': [1, null, {'route': '/budget'}]}).favorites, isEmpty);
  });

  test('every place has the web route the web app uses', () {
    for (final label in [...kPrimary, ...kModules]) {
      expect(kRoutes[label], isNotNull, reason: label);
    }
    expect(labelForRoute('/budget?tab=goals'), 'Cashflow');
    expect(labelForRoute('/profile/journey'), 'My Journey');
    expect(labelForRoute('/settings'), isNull);
  });
}
