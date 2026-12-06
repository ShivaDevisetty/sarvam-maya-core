import 'dart:async';
// The file predates the current formatter's line wrapping; keep its established style while adding the finance route.
// ignore_for_file: curly_braces_in_flow_control_structures

import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../widgets/sarvix_icon.dart';
import '../data/category_look.dart';
import '../models/account.dart';
import '../models/expense_category.dart';
import '../models/budget.dart';
import '../models/payday.dart';
import '../models/file_item.dart';
import '../models/identity.dart';
import '../models/life_milestone.dart';
import '../models/subscription.dart';
import '../models/remittance.dart';
import '../models/shortcuts.dart';
import '../models/account_settings.dart';
import '../models/task.dart';
import '../models/transaction.dart';
import 'live_load.dart';
import 'session.dart';

/// Base HTTP API client for connecting the Sarvix mobile client to the live Vercel/Neon backend.
class ApiClient {
  ApiClient({
    String? baseUrl,
    http.Client? client,
    // Tests only: a client that behaves as signed in, over a mock http.Client.
    bool signedInForTest = false,
    // Where the session is kept between launches; none on the web (no secure store there) and by default in tests.
    SessionStore? store,
  })  : baseUrl = baseUrl ?? defaultBaseUrl,
        _client = client ?? http.Client(),
        _signedIn = signedInForTest,
        _store = store ?? const NoSessionStore();

  /// The app's own client: on a phone it keeps the session in the secure store (Keystore, Keychain).
  factory ApiClient.forDevice() =>
      ApiClient(store: kIsWeb ? const NoSessionStore() : SecureSessionStore());

  // Another site (a test deployment): flutter run --dart-define=API_BASE_URL=https://...
  static const String defaultBaseUrl = String.fromEnvironment('API_BASE_URL',
      defaultValue: 'https://sarvam-maya-core.vercel.app');
  // Not final so widget tests can put a client over a mock http.Client here.
  static ApiClient instance = ApiClient.forDevice();

  final String baseUrl;
  final http.Client _client;
  final Map<String, String> _cookies = {};
  final SessionStore _store;
  // Writes and clears run one after another, so a clear can't be overtaken by an older write.
  Future<void> _storeOps = Future.value();

  /// Finishes when every queued write or clear of the kept session has (tests wait on it).
  Future<void> get storeIdle => _storeOps;
  String? _sessionToken;
  String? _userEmail;
  bool _signedIn;

  /// Why the last sign-in didn't work, in words for the person; null after a success.
  String? lastSignInError;

  bool get isSignedIn => _signedIn;
  String? get userEmail => _userEmail;
  String? get sessionToken => _sessionToken;

  /// Who is signed in, from the site's /api/auth/session: null signed out, in sample mode, or not known yet (then
  /// the app shows only what every account may open). The site still checks the role on every request.
  final account = ValueNotifier<Account?>(null);

  /// Set when the site confirms the session is over (it ran out, or was revoked); the app then returns to sign-in.
  /// A network failure never sets it. Cleared by the next sign-in.
  final ended = ValueNotifier<SessionEnd?>(null);

  /// Update local cookies from HTTP Set-Cookie response header.
  void _updateCookies(String? rawSetCookie) {
    if (rawSetCookie == null || rawSetCookie.isEmpty) return;
    final parts = rawSetCookie.split(RegExp(r',(?=\s*[a-zA-Z0-9_\-\.]+=)'));
    for (final part in parts) {
      final cookiePart = part.split(';').first.trim();
      final eq = cookiePart.indexOf('=');
      if (eq > 0) {
        final name = cookiePart.substring(0, eq).trim();
        final value = cookiePart.substring(eq + 1).trim();
        final renewed =
            name.contains('session-token') && _cookies[name] != value;
        _cookies[name] = value;
        if (name.contains('session-token')) {
          _sessionToken = value;
        }
        // The site renews the cookie as the session goes on: keep the new one, or the next launch has an old one.
        if (renewed && _signedIn) _keep();
      }
    }
  }

  /// Build Cookie header string.
  String? _buildCookieHeader() {
    if (_cookies.isEmpty) return null;
    return _cookies.entries.map((e) => '${e.key}=${e.value}').join('; ');
  }

  /// Compose standard headers including JSON accept/content and auth cookies/tokens.
  Map<String, String> _buildHeaders([Map<String, String>? extra]) {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    final cookie = _buildCookieHeader();
    if (cookie != null) {
      headers['Cookie'] = cookie;
    }
    if (_sessionToken != null) {
      headers['Authorization'] = 'Bearer $_sessionToken';
    }
    if (extra != null) {
      headers.addAll(extra);
    }
    return headers;
  }

  /// Sign in using credentials via NextAuth /api/auth endpoints.
  Future<bool> signIn(String email, String password) async {
    _sessionToken = null;
    _cookies.removeWhere((name, _) => name.contains('session-token'));
    _signedIn = false;
    _userEmail = null;
    lastSignInError = null;
    try {
      // 1. Fetch CSRF token from NextAuth
      final csrfUri = Uri.parse('$baseUrl/api/auth/csrf');
      final csrfRes = await _client.get(csrfUri, headers: _buildHeaders());
      _updateCookies(csrfRes.headers['set-cookie']);

      String? csrfToken;
      if (csrfRes.statusCode == 200) {
        final data = jsonDecode(csrfRes.body) as Map<String, dynamic>;
        csrfToken = data['csrfToken']?.toString();
      }

      // 2. Submit credentials
      final callbackUri = Uri.parse('$baseUrl/api/auth/callback/credentials');
      final callbackRes = await _client.post(
        callbackUri,
        headers: _buildHeaders(),
        body: jsonEncode({
          if (csrfToken != null) 'csrfToken': csrfToken,
          'email': email.trim().toLowerCase(),
          'password': password,
          'json': 'true',
        }),
      );
      _updateCookies(callbackRes.headers['set-cookie']);

      // NextAuth answers a wrong password, a rate limit or a turned-off account with 401 and the reason in the url
      // ({"url": ".../login?error=..."}); only a session cookie proves the sign-in worked.
      if (callbackRes.statusCode < 400 && _sessionToken != null) {
        _signedIn = true;
        _userEmail = email.trim().toLowerCase();
        ended.value = null;
        LiveCache.clear();
        // Learn the role now; if the site can't say, the app shows only what every account may open until it can.
        try {
          if (await checkSession() != SessionCheck.active) {
            _forget();
            lastSignInError = "Couldn't keep you signed in. Try again.";
            return false;
          }
        } catch (_) {}
        return true;
      }
      lastSignInError = _signInReason(callbackRes);
      return false;
    } catch (_) {
      lastSignInError =
          "Couldn't reach Sarvix. Check the connection and try again.";
      return false;
    }
  }

  static String _signInReason(http.Response res) {
    try {
      final url =
          (jsonDecode(res.body) as Map<String, dynamic>)['url']?.toString();
      final error =
          url == null ? null : Uri.parse(url).queryParameters['error'];
      // The site's own sentences ("Too many sign-in attempts. ..."); NextAuth's codes and raw errors get the generic line.
      final sentence = error != null &&
          error.contains(' ') &&
          error.length <= 160 &&
          !error.contains('\n');
      if (sentence) return error;
    } catch (_) {}
    final code = res.statusCode == 401 ? null : ' (${res.statusCode})';
    return code == null
        ? 'Wrong email or password.'
        : "Couldn't sign in$code. Try again.";
  }

  /// Sign out and clear stored session state.
  /// The app forgets the session at once (a slow request can't undo a sign-in that follows), then tells the site.
  /// Sample data (no session) has nothing to tell.
  Future<void> signOut() async {
    final headers = _buildHeaders();
    final hadSession = _sessionToken != null;
    _forget();
    if (!hadSession) return;
    try {
      await _client.post(Uri.parse('$baseUrl/api/auth/signout'),
          headers: headers);
    } catch (_) {
      // Offline: the session is already gone from this device.
    }
  }

  void _queue(Future<void> Function() op) {
    _storeOps = _storeOps.then((_) => op()).catchError((Object e) {
      // The type only: never the value, which may hold the session cookie.
      debugPrint('Session storage failed: ${e.runtimeType}');
    });
  }

  /// Keeps the session cookie(s) and whose they are; nothing else.
  void _keep() {
    final cookies = {
      for (final e in _cookies.entries)
        if (e.key.contains('session-token')) e.key: e.value
    };
    if (cookies.isEmpty) return;
    final kept = StoredSession(
        cookies: cookies, role: account.value?.role, email: _userEmail);
    _queue(() => _store.write(kept));
  }

  /// On launch: the session kept on this device, checked with the site. Only the site's answer clears it; offline
  /// or with the site failing, the app stays signed in on the kept role until it can say.
  Future<Restore> restore() async {
    StoredSession? kept;
    try {
      // A store that never answers must not hold the app on its first screen: sign in instead.
      kept = await _store.read().timeout(const Duration(seconds: 5));
    } catch (e) {
      debugPrint('Session storage unreadable: ${e.runtimeType}');
      return Restore.none;
    }
    if (kept == null || kept.cookies.isEmpty) return Restore.none;
    _cookies
      ..clear()
      ..addAll(kept.cookies);
    _sessionToken = kept.cookies.values.first;
    _userEmail = kept.email;
    _signedIn = true;
    account.value =
        kept.role == null ? null : Account(role: kept.role!, email: kept.email);
    try {
      if (await checkSession() == SessionCheck.active) return Restore.restored;
    } catch (_) {
      return Restore.offline;
    }
    _forget();
    return Restore.ended;
  }

  /// Everything this device knows about the session, gone at once (the kept copy too).
  void _forget() {
    _queue(_store.clear);
    _cookies.clear();
    _sessionToken = null;
    _userEmail = null;
    _signedIn = false;
    storage.value = null;
    account.value = null;
    shortcuts.value = const ShortcutLists(); // never the last account's favorites or recents
    categoryShape.value = null; // the next account on this phone starts from the default
    categoryPack.value = null;
    IconPrefs.forgetAccount(); // the same for its icon style and colour
    LiveCache.clear();
  }

  /// The site has said the session is over: forget it here and send the app back to sign-in.
  void endSession(SessionEnd why) {
    _forget();
    ended.value = why;
  }

  /// Asks the site whether this session still stands, and who it belongs to. Throws when the site can't say
  /// (offline, a timeout, its own failure), so a network problem never ends a session.
  Future<SessionCheck> checkSession() async {
    final res = await _client
        .get(Uri.parse('$baseUrl/api/auth/session'),
            headers: _buildHeaders()..remove('Content-Type'))
        .timeout(const Duration(seconds: 15));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 401) return SessionCheck.expired;
    if (res.statusCode != 200)
      throw HttpException.from(res, "Couldn't check the session");
    final body = jsonDecode(res.body);
    if (body is! Map)
      throw const FormatException('The session answer is not an object');
    final user = body['user'];
    if (user is Map && user['role'] is String) {
      account.value = Account(
          role: user['role'] as String,
          email: user['email'] as String? ?? _userEmail);
      if (_signedIn) _keep();
      return SessionCheck.active;
    }
    // lib/auth.ts: a session whose account was revoked keeps only `expires`; no valid cookie at all gives {}.
    return body.containsKey('expires')
        ? SessionCheck.revoked
        : SessionCheck.expired;
  }

  /// After a route answered 401: is the session over, or is that route just not for this account (a member on an
  /// admin-only route)? True when the session still stands. Ends the session only when the site confirms it;
  /// throws when it can't say, so the caller reports the network problem instead.
  Future<bool> stillSignedIn() async {
    final check = await checkSession();
    if (check == SessionCheck.active) return true;
    endSession(check == SessionCheck.revoked
        ? SessionEnd.revoked
        : SessionEnd.expired);
    return false;
  }

  /// On resume: re-checks the session and ends it only if the site confirms it's over.
  Future<void> revalidate() async {
    if (!_signedIn) return;
    try {
      await stillSignedIn();
    } catch (_) {
      // Offline or the site is down: the session stands until the site says otherwise.
    }
  }

  /// A brand's logo for a merchant, bank or bill name (ADR 0016), or null when there's definitely none (not a known
  /// brand, or no source has one). The server matches the name against its brand list and tries the logo sources
  /// itself, so the name never leaves the app's own site. SVG logos (Simple Icons, theSVG) come back marked as such.
  /// Throws when the answer is only for now (offline, a timeout, the server's 503), so the caller can ask again later.
  /// [domain] is a brand picked from [searchBrands]: its logo is fetched by domain instead of by name.
  Future<({Uint8List bytes, bool svg})?> fetchLogo(String name,
      {String? domain}) async {
    final query = domain != null && domain.isNotEmpty
        ? 'domain=${Uri.encodeQueryComponent(domain)}'
        : 'name=${Uri.encodeQueryComponent(name)}';
    final uri = Uri.parse('$baseUrl/api/logos?$query');
    final res = await _client
        .get(uri, headers: _buildHeaders()..remove('Content-Type'))
        .timeout(const Duration(seconds: 25));
    if (res.statusCode == 404) return null;
    final type = res.headers['content-type'] ?? '';
    if (res.statusCode != 200 ||
        !type.startsWith('image/') ||
        res.bodyBytes.isEmpty) {
      throw http.ClientException('logo ${res.statusCode}', uri);
    }
    return (bytes: res.bodyBytes, svg: type.startsWith('image/svg'));
  }

  /// Brand suggestions while typing a merchant ("swi" → Swiggy, swiggy.com), from the site's /api/logos/search
  /// (ADR 0016): the app's own brand list first, then outside suggestions. Empty for under 2 characters or on any error.
  Future<List<({String name, String domain})>> searchBrands(
      String query) async {
    final q = query.trim();
    if (q.length < 2) return const [];
    try {
      // At most 50 whole characters, so an emoji is never cut in half.
      final cut = String.fromCharCodes(q.runes.take(50));
      final uri = Uri.parse(
          '$baseUrl/api/logos/search?q=${Uri.encodeQueryComponent(cut)}&limit=6');
      final res = await _client
          .get(uri, headers: _buildHeaders())
          .timeout(const Duration(seconds: 10));
      if (res.statusCode != 200) return const [];
      final results = (jsonDecode(res.body) as Map<String, dynamic>)['results'];
      if (results is! List) return const [];
      return [
        for (final r in results)
          if (r is Map && r['name'] is String && r['domain'] is String)
            (name: r['name'] as String, domain: r['domain'] as String),
      ];
    } catch (_) {
      return const [];
    }
  }

  /// The signed-in account's own Google Drive (ADR 0011), loaded after sign-in and again when the app comes back from
  /// connecting. null = not known yet (offline, or before the first check).
  final ValueNotifier<StorageStatus?> storage = ValueNotifier(null);

  Future<StorageStatus?> refreshStorageStatus() async {
    try {
      final res = await _client.get(Uri.parse('$baseUrl/api/storage/status'),
          headers: _buildHeaders());
      _updateCookies(res.headers['set-cookie']);
      if (res.statusCode == 200)
        storage.value = StorageStatus.fromJson(
            jsonDecode(res.body) as Map<String, dynamic>);
    } catch (_) {
      // Offline: keep what we had.
    }
    return storage.value;
  }

  /// The account's category picture shape (data/category_look.dart), drawn by CategoryTile; null until chosen.
  final ValueNotifier<String?> categoryShape = ValueNotifier(null);

  /// The account's category icon pack (data/category_look.dart); null is Classic.
  final ValueNotifier<String?> categoryPack = ValueNotifier(null);

  /// GET /api/preferences/category-icons (the admin's; a member keeps the default). Offline or refused: keep what we had.
  Future<void> refreshCategoryLook() async {
    try {
      final res = await _client.get(Uri.parse('$baseUrl/api/preferences/category-icons'), headers: _buildHeaders());
      _updateCookies(res.headers['set-cookie']);
      if (res.statusCode == 200) {
        final look = jsonDecode(res.body) as Map<String, dynamic>;
        categoryShape.value = toCategoryShape(look['shape']);
        categoryPack.value = toCategoryPack(look['pack']);
      } else if (res.statusCode == 401 || res.statusCode == 403) {
        categoryShape.value = null; // a member keeps the default, never someone else's choice
        categoryPack.value = null;
      }
    } catch (_) {
      // Offline: keep what we had.
    }
  }

  /// The account's own display settings (the admin's /api/preferences/display, a member's /api/account), where its
  /// icon style and colour live (ADR 0030).
  Uri get _displayUri => Uri.parse('$baseUrl${account.value?.isAdmin ?? false ? '/api/preferences/display' : '/api/account'}');

  /// The account's icon style and colour from the site, so every device shows the same. Offline or refused: keep what
  /// this phone last knew.
  Future<void> refreshIconPrefs() async {
    if (!_signedIn) return;
    try {
      final res = await _client.get(_displayUri, headers: _buildHeaders());
      _updateCookies(res.headers['set-cookie']);
      if (res.statusCode != 200) return;
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      final display = (account.value?.isAdmin ?? false) ? body : body['display'];
      if (display is! Map) return;
      IconPrefs.style.value = IconPrefs.toStyle(display['iconStyle']);
      IconPrefs.color.value = IconPrefs.toColor(display['iconColor']);
      SolarIcons.load(IconPrefs.style.value);
      await IconPrefs.saveLocal(signedIn: true);
    } catch (_) {
      // Offline: keep what we had.
    }
  }

  /// Settings › Appearance › Icons: shows at once everywhere; signed in it's saved to the account (only the fields
  /// given), in Look around on this phone. Goes back if the site can't save it.
  Future<void> saveIconPrefs({String? style, String? color}) async {
    final before = (IconPrefs.style.value, IconPrefs.color.value);
    if (style != null) {
      IconPrefs.style.value = IconPrefs.toStyle(style);
      SolarIcons.load(IconPrefs.style.value);
    }
    if (color != null) IconPrefs.color.value = IconPrefs.toColor(color);
    if (!_signedIn) return IconPrefs.saveLocal(signedIn: false);
    final patch = {if (style != null) 'iconStyle': IconPrefs.style.value, if (color != null) 'iconColor': IconPrefs.color.value};
    try {
      final admin = account.value?.isAdmin ?? false;
      final res = await _client.patch(_displayUri, headers: _buildHeaders(), body: jsonEncode(admin ? patch : {'display': patch}));
      _updateCookies(res.headers['set-cookie']);
      if (res.statusCode != 200) throw HttpException.from(res, "Couldn't save the icons");
      await IconPrefs.saveLocal(signedIn: true);
    } catch (_) {
      IconPrefs.style.value = before.$1;
      IconPrefs.color.value = before.$2;
      rethrow;
    }
  }

  /// PATCH /api/preferences/category-icons { pack }: shows at once, and goes back if it can't be saved.
  Future<void> saveCategoryPack(String? pack) async {
    final previous = categoryPack.value;
    categoryPack.value = pack;
    try {
      final res = await _client.patch(Uri.parse('$baseUrl/api/preferences/category-icons'),
          headers: _buildHeaders(), body: jsonEncode({'pack': pack}));
      _updateCookies(res.headers['set-cookie']);
      if (res.statusCode != 200) throw HttpException.from(res, "Couldn't save the pack");
    } catch (_) {
      categoryPack.value = previous;
      rethrow;
    }
  }

  /// PATCH /api/preferences/category-icons { shape }: shows at once, and goes back if it can't be saved.
  Future<void> saveCategoryShape(String? shape) async {
    final previous = categoryShape.value;
    categoryShape.value = shape;
    try {
      final res = await _client.patch(Uri.parse('$baseUrl/api/preferences/category-icons'),
          headers: _buildHeaders(), body: jsonEncode({'shape': shape}));
      _updateCookies(res.headers['set-cookie']);
      if (res.statusCode != 200) throw HttpException.from(res, "Couldn't save the shape");
    } catch (_) {
      categoryShape.value = previous; // offline or refused: the tiles go back to what's saved
      rethrow;
    }
  }

  // Settings (lib/screens/settings): the same routes and payloads as the web app's Settings, so a change on either shows
  // on the other.

  /// The admin's fields are on /api/settings; a member's own profile and preferences on /api/account (ADR 0028), which takes
  /// their name, nickname, region and appearance and nothing else.
  Uri get _accountUri => Uri.parse('$baseUrl${account.value?.isAdmin ?? false ? '/api/settings' : '/api/account'}');

  /// The signed-in account's fields and preferences.
  Future<AccountSettings> getSettings() async {
    final res = await _client.get(_accountUri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) return AccountSettings.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    throw HttpException.from(res, "Couldn't load settings");
  }

  /// Saves only the fields that changed (the server validates each one).
  Future<void> patchSettings(Map<String, Object?> changes) async {
    final res = await _client.patch(_accountUri, headers: _buildHeaders(), body: jsonEncode(changes));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200) throw HttpException.from(res, "Couldn't save settings");
  }

  /// POST /api/user/password. On success every session of the account ends, this one included.
  Future<void> changePassword(String current, String next) async {
    final res = await _client.post(Uri.parse('$baseUrl/api/user/password'),
        headers: _buildHeaders(), body: jsonEncode({'currentPassword': current, 'newPassword': next}));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200) throw HttpException.from(res, "Couldn't change the password");
  }

  /// This account's favorites and recent pages (ADR 0029, /api/preferences/shortcuts): the drawer listens to it.
  final shortcuts = ValueNotifier<ShortcutLists>(const ShortcutLists());

  int _shortcutSeq = 0;

  /// The server's status (200 when it saved and sent the lists back); a refusal (400, 401, 409) leaves them as they
  /// were, and a reply to an older request never overwrites a newer one.
  Future<int> _shortcuts(String method, [Object? body]) async {
    final mine = ++_shortcutSeq;
    final uri = Uri.parse('$baseUrl/api/preferences/shortcuts');
    final headers = _buildHeaders();
    final encoded = body == null ? null : jsonEncode(body);
    final res = switch (method) {
      'POST' => await _client.post(uri, headers: headers, body: encoded),
      'PUT' => await _client.put(uri, headers: headers, body: encoded),
      'DELETE' => await _client.delete(uri, headers: headers),
      _ => await _client.get(uri, headers: headers),
    };
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200 && mine == _shortcutSeq) shortcuts.value = ShortcutLists.fromJson(jsonDecode(res.body));
    return res.statusCode;
  }

  /// Loads the lists; offline or signed out, they stay as they were.
  Future<void> loadShortcuts() => _shortcuts('GET').catchError((_) => 0);

  String _lastRecent = '';
  Timer? _recentTimer;

  /// A page counts as visited once it has stayed open 1.5 s (the web's rule): flicking through tabs writes nothing, a
  /// repeat isn't sent, the Vault is never recorded, and a failed write is tried again next time.
  void addRecent(PageShortcut page) {
    _recentTimer?.cancel();
    if (page.route == _lastRecent || page.route == '/vault') return;
    _recentTimer = Timer(const Duration(milliseconds: 1500), () async {
      final status = await _shortcuts('POST', {'recent': page.toJson()}).catchError((_) => 0);
      if (status == 200) _lastRecent = page.route;
    });
  }

  /// One star tap, merged on the server (a list that hadn't loaded yet can't overwrite the saved one): shown at once
  /// and put back if the server refuses. Returns 'full' when Favorites already holds twelve pages.
  Future<String> toggleFavorite(PageShortcut page) async {
    final before = shortcuts.value;
    final on = !before.favorites.any((f) => f.route == page.route);
    shortcuts.value = ShortcutLists(favorites: on ? [page, ...before.favorites] : before.favorites.where((f) => f.route != page.route).toList(), recents: before.recents);
    final status = await _shortcuts('POST', {'favorite': page.toJson(), 'on': on}).catchError((_) => 0);
    if (status == 200) return on ? 'on' : 'off';
    shortcuts.value = ShortcutLists(favorites: before.favorites, recents: shortcuts.value.recents); // put back (O29)
    return status == 409 ? 'full' : 'failed';
  }

  /// O27: a new order for Favorites (dragged in the drawer). Shown at once; only the order is sent, and the server merges
  /// it with what's stored, so a favorite starred elsewhere meanwhile stays. A refusal or no connection puts the old
  /// order back, unless the list has changed again since.
  Future<bool> reorderFavorites(List<PageShortcut> order) async {
    final before = shortcuts.value;
    final mine = ShortcutLists(favorites: order, recents: before.recents);
    shortcuts.value = mine;
    final status = await _shortcuts('POST', {'order': [for (final f in order) f.route]}).catchError((_) => 0);
    if (status == 200) return true;
    if (identical(shortcuts.value.favorites, mine.favorites)) shortcuts.value = ShortcutLists(favorites: before.favorites, recents: shortcuts.value.recents);
    return false;
  }

  Future<void> clearRecents() {
    _lastRecent = '';
    return _shortcuts('DELETE').catchError((_) => 0);
  }

  /// POST /api/user/sign-out-everywhere: ends every session of the account, this one included.
  Future<void> signOutEverywhere() async {
    final res = await _client.post(Uri.parse('$baseUrl/api/user/sign-out-everywhere'), headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200) throw HttpException.from(res, "Couldn't sign out everywhere");
  }

  /// GET /api/storage/backup (the admin's): Drive connection and the newest backup.
  Future<BackupStatus> getBackupStatus() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/storage/backup'), headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) return BackupStatus.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    throw HttpException.from(res, "Couldn't check the backup");
  }

  /// POST /api/storage/backup: backs up now into the admin's own Drive; returns the new status.
  Future<BackupStatus> runBackup() async {
    final res = await _client.post(Uri.parse('$baseUrl/api/storage/backup'), headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) return BackupStatus.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    throw HttpException.from(res, "The backup didn't finish");
  }

  /// POST /api/support: opens a support ticket (Help & Support), answered in the web app's Support.
  Future<void> sendSupport(String subject, String content) async {
    final res = await _client.post(Uri.parse('$baseUrl/api/support'),
        headers: _buildHeaders(), body: jsonEncode({'subject': subject, 'content': content}));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 201 && res.statusCode != 200) throw HttpException.from(res, "Couldn't send the message");
  }

  /// The link to open in the system browser to connect Google Drive: a 2-minute ticket for this account, because the
  /// browser doesn't share the app's sign-in. Google then sends the browser back to sarvixcore://oauth/callback.
  Future<Uri> driveConnectUrl() async {
    final res = await _client.post(
        Uri.parse('$baseUrl/api/storage/drive/ticket'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200)
      return Uri.parse(
          (jsonDecode(res.body) as Map<String, dynamic>)['url'] as String);
    throw HttpException.from(res, 'Could not start connecting Google Drive');
  }

  /// Disconnects this account's Drive. Its files stay there and come back when the same Google account reconnects.
  Future<void> disconnectDrive() async {
    final res = await _client.delete(Uri.parse('$baseUrl/api/storage/drive'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200 && res.statusCode != 404)
      throw HttpException.from(res, 'Could not disconnect');
    await refreshStorageStatus();
  }

  /// Fetch expense transactions matching unified Prisma schema.
  Future<List<ExpenseTransaction>> getTransactions({
    String? month,
    String? currency,
    String? categoryId,
    String? q,
    int? take,
    int? limit,
  }) async {
    final effectiveTake = take ?? limit;
    final queryParams = <String, String>{
      if (month != null) 'month': month,
      if (currency != null) 'currency': currency,
      if (categoryId != null) 'categoryId': categoryId,
      if (q != null) 'q': q,
      if (effectiveTake != null) 'take': effectiveTake.toString(),
    };

    final uri = Uri.parse('$baseUrl/api/expenses/transactions')
        .replace(queryParameters: queryParams.isNotEmpty ? queryParams : null);

    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);

    if (res.statusCode == 200) {
      final list = jsonDecode(res.body) as List<dynamic>;
      return list
          .map((item) =>
              ExpenseTransaction.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load transactions');
  }

  /// Fetch user expense accounts.
  Future<List<ExpenseAccount>> getAccounts() async {
    final uri = Uri.parse('$baseUrl/api/expenses/accounts');
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);

    if (res.statusCode == 200) {
      final list = jsonDecode(res.body) as List<dynamic>;
      return list
          .map((item) => ExpenseAccount.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load accounts');
  }

  /// The signed-in account's country, for the payment methods to suggest. One that doesn't load is unknown, and the
  /// account's currency decides.
  Future<String?> ownCountry() async {
    if (!isSignedIn) return null;
    try {
      return (await getSettings()).country;
    } catch (_) {
      return null;
    }
  }

  /// Cashflow categories (Quick Expense offers the spending ones).
  Future<List<ExpenseCategory>> getCategories() async {
    final uri = Uri.parse('$baseUrl/api/expenses/categories');
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      return (jsonDecode(res.body) as List<dynamic>)
          .map((item) => ExpenseCategory.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load categories');
  }

  /// Create a new transaction adhering to the transactionSchema.
  Future<ExpenseTransaction> createTransaction(
      ExpenseTransactionInput input) async {
    final uri = Uri.parse('$baseUrl/api/expenses/transactions');
    final res = await _client.post(
      uri,
      headers: _buildHeaders(),
      body: jsonEncode(input.toJson()),
    );
    _updateCookies(res.headers['set-cookie']);

    if (res.statusCode == 200 || res.statusCode == 201) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      return ExpenseTransaction.fromJson(data);
    }
    throw HttpException.from(res, 'Failed to create transaction');
  }

  /// Budgets with their current period (ADR 0019). [today] is this device's own day, so weeks and months follow it.
  Future<List<Budget>> getBudgets({DateTime? today}) async {
    final d = today ?? DateTime.now();
    final key =
        '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    final uri = Uri.parse('$baseUrl/api/expenses/budgets')
        .replace(queryParameters: {'today': key});
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      return (jsonDecode(res.body) as List<dynamic>)
          .map((item) => Budget.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load budgets');
  }

  /// Savings goals with what's been saved so far (ADR 0019).
  Future<List<Goal>> getGoals() async {
    final uri = Uri.parse('$baseUrl/api/expenses/goals');
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      return (jsonDecode(res.body) as List<dynamic>)
          .map((item) => Goal.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load goals');
  }

  /// Account-owned salary planning preferences; this never creates income or transfers.
  Future<List<Map<String, dynamic>>> getSalaryPlans() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/finance/planning'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      return (body['salaryPlans'] as List<dynamic>? ?? const [])
          .cast<Map<String, dynamic>>();
    }
    throw HttpException.from(res, 'Failed to load salary plans');
  }

  Future<Map<String, dynamic>> saveSalaryPlan(
      {String? id,
      required PaySchedule schedule,
      required Map<String, double> allocations}) async {
    final res = await _client.put(Uri.parse('$baseUrl/api/finance/planning'),
        headers: _buildHeaders(),
        body: jsonEncode({
          if (id != null) 'id': id,
          'name': 'Main salary',
          'payday': schedule.payday,
          'schedule': schedule.toJson(),
          'allocations': allocations,
          'active': true,
        }));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200)
      return jsonDecode(res.body) as Map<String, dynamic>;
    throw HttpException.from(res, 'Failed to save salary plan');
  }

  /// Safe until payday in one currency, worked out by the site from this account's own records on this device's day.
  Future<SafeUntilPayday> getPayday(String currency, {DateTime? today}) async {
    final uri = Uri.parse('$baseUrl/api/finance/planning').replace(
        queryParameters: {'currency': currency, 'today': dayKey(today ?? DateTime.now())});
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      return SafeUntilPayday.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    }
    throw HttpException.from(res, 'Failed to load Safe until payday');
  }

  /// A statement's closing balance against Sarvix's on that day; [confirm] records the period when they agree (the site
  /// refuses it when they don't).
  Future<StatementCheck> checkStatement(
      String accountId, String periodEnd, double balance,
      {bool confirm = false}) async {
    final res = await _client.post(
        Uri.parse('$baseUrl/api/expenses/reconciliations'),
        headers: _buildHeaders(),
        body: jsonEncode({
          'accountId': accountId,
          'periodEnd': periodEnd,
          'statementBalance': balance,
          'confirm': confirm,
        }));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200 || res.statusCode == 201) {
      return StatementCheck.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    }
    throw HttpException.from(res, 'Couldn\'t check this statement');
  }

  /// An account's confirmed statement periods and what happened to each, newest first.
  Future<ReconciliationHistory> getReconciliations(String accountId) async {
    final uri = Uri.parse('$baseUrl/api/expenses/reconciliations')
        .replace(queryParameters: {'accountId': accountId});
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      return ReconciliationHistory.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    }
    throw HttpException.from(res, 'Failed to load reconciled periods');
  }

  Future<void> reopenReconciliation(String id) async {
    final uri = Uri.parse('$baseUrl/api/expenses/reconciliations')
        .replace(queryParameters: {'id': id});
    final res = await _client.delete(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200) {
      throw HttpException.from(res, 'Couldn\'t reopen that period');
    }
  }

  /// Fetch the cached exchange rates from /api/fx.
  Future<Map<String, dynamic>> getFx() async {
    final uri = Uri.parse('$baseUrl/api/fx');
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200)
      return jsonDecode(res.body) as Map<String, dynamic>;
    throw HttpException.from(res, 'Failed to load exchange rates');
  }

  /// Fetch recurring subscriptions from /api/budget/subscriptions.
  Future<List<Subscription>> getSubscriptions() async {
    final uri = Uri.parse('$baseUrl/api/budget/subscriptions');
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);

    if (res.statusCode == 200) {
      final list = jsonDecode(res.body) as List<dynamic>;
      return list
          .map((item) => Subscription.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load subscriptions');
  }

  /// Existing authenticated loan ledger. The mobile view only presents these rows; it does not copy them.
  Future<List<Map<String, dynamic>>> getBankLoans() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/banking/loans'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200)
      return (jsonDecode(res.body) as List<dynamic>)
          .cast<Map<String, dynamic>>();
    throw HttpException.from(res, 'Failed to load loans');
  }

  /// Existing authenticated IOU ledger (Cashflow entries).
  Future<List<Map<String, dynamic>>> getIous() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/banking/cashflow'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200)
      return (jsonDecode(res.body) as List<dynamic>)
          .cast<Map<String, dynamic>>();
    throw HttpException.from(res, 'Failed to load IOUs');
  }

  /// Manual remittance tracking records. This never sends money.
  Future<List<Remittance>> getRemittances() async {
    final uri = Uri.parse('$baseUrl/api/finance/remittances');
    final res = await _client.get(uri, headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200) {
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      return (body['rows'] as List<dynamic>? ?? const [])
          .map((item) => Remittance.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    throw HttpException.from(res, 'Failed to load remittances');
  }

  /// Saves a manual subscription check-in. This never inspects an external service.
  Future<Subscription> updateSubscriptionCheckIn({
    required String id,
    required DateTime lastUsedAt,
    String? usageNote,
  }) async {
    final res = await _client.patch(
      Uri.parse('$baseUrl/api/budget/subscriptions'),
      headers: _buildHeaders(),
      body: jsonEncode({
        'id': id,
        'lastUsedAt':
            '${lastUsedAt.year.toString().padLeft(4, '0')}-${lastUsedAt.month.toString().padLeft(2, '0')}-${lastUsedAt.day.toString().padLeft(2, '0')}',
        'usageNote': usageNote,
      }),
    );
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 200)
      return Subscription.fromJson(
          jsonDecode(res.body) as Map<String, dynamic>);
    throw HttpException.from(res, 'Failed to save subscription check-in');
  }

  Future<Remittance> createRemittance(
      {required String recipientAlias,
      required double sourceAmount,
      required double destinationAmount,
      required double feeAmount,
      String sourceCurrency = 'USD',
      String destinationCurrency = 'INR',
      String status = 'SENT'}) async {
    final res =
        await _client.post(Uri.parse('$baseUrl/api/finance/remittances'),
            headers: _buildHeaders(),
            body: jsonEncode({
              'recipientAlias': recipientAlias,
              'sourceAmount': sourceAmount,
              'destinationAmount': destinationAmount,
              'feeAmount': feeAmount,
              'sourceCurrency': sourceCurrency,
              'destinationCurrency': destinationCurrency,
              'status': status
            }));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode == 201)
      return Remittance.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    throw HttpException.from(res, 'Failed to save remittance');
  }

  /// Create a new recurring subscription.
  Future<Subscription> createSubscription(SubscriptionInput input) async {
    final uri = Uri.parse('$baseUrl/api/budget/subscriptions');
    final res = await _client.post(
      uri,
      headers: _buildHeaders(),
      body: jsonEncode(input.toJson()),
    );
    _updateCookies(res.headers['set-cookie']);

    if (res.statusCode == 200 || res.statusCode == 201) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      return Subscription.fromJson(data);
    }
    throw HttpException.from(res, 'Failed to create subscription');
  }
}

/// My Journey: this account's milestones (GET/POST /api/profile/journey, PATCH/DELETE /api/profile/journey/<id>).
extension JourneyApi on ApiClient {
  // To-Do (/api/tasks, /api/tasks/lists): the admin's; the site refuses members with 401.

  Future<List<LiveTask>> getTasks() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/tasks'),
        headers: _buildHeaders()..remove('Content-Type'));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to load tasks');
    return [
      for (final t in jsonDecode(res.body) as List<dynamic>)
        LiveTask.fromJson(t as Map<String, dynamic>)
    ];
  }

  /// The task lists in the site's order ("Tasks" first).
  Future<List<String>> getTaskLists() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/tasks/lists'),
        headers: _buildHeaders()..remove('Content-Type'));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to load the task lists');
    return [
      for (final l in (jsonDecode(res.body) as Map<String, dynamic>)['lists']
          as List<dynamic>)
        l.toString()
    ];
  }

  /// POST /api/tasks: title (required), list, important, dueDate ("YYYY-MM-DD"), notes.
  Future<LiveTask> createTask(
      {required String title,
      String? list,
      bool important = false,
      String? dueDay,
      String? notes}) async {
    final res = await _client.post(Uri.parse('$baseUrl/api/tasks'),
        headers: _buildHeaders(),
        body: jsonEncode({
          'title': title,
          if (list != null) 'list': list,
          if (important) 'important': true,
          if (dueDay != null) 'dueDate': dueDay,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
        }));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 201)
      throw HttpException.from(res, 'Failed to add the task');
    return LiveTask.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  /// PATCH /api/tasks with only the fields that change (title, notes, list, completed, important, dueDate,
  /// reminderAt). A 404 means the task is gone (deleted on another device).
  Future<LiveTask> updateTask(String id, Map<String, Object?> changes) async {
    final res = await _client.patch(Uri.parse('$baseUrl/api/tasks'),
        headers: _buildHeaders(), body: jsonEncode({...changes, 'id': id}));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to save the task');
    return LiveTask.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  /// PATCH /api/tasks {order}: the drag-and-drop order, every id in the order shown.
  Future<void> reorderTasks(List<String> ids) async {
    final res = await _client.patch(Uri.parse('$baseUrl/api/tasks'),
        headers: _buildHeaders(), body: jsonEncode({'order': ids}));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to save the order');
  }

  /// DELETE /api/tasks?id=: gone for good (the site answers 204, also for a task already gone).
  Future<void> deleteTask(String id) async {
    final res = await _client.delete(
        Uri.parse('$baseUrl/api/tasks').replace(queryParameters: {'id': id}),
        headers: _buildHeaders()..remove('Content-Type'));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 204)
      throw HttpException.from(res, 'Failed to delete the task');
  }

  // My IDs (/api/identity): the admin's; the site refuses members with 403.

  Future<List<IdentityDoc>> getIdentity() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/identity'),
        headers: _buildHeaders()..remove('Content-Type'));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to load My IDs');
    final records = (jsonDecode(res.body) as Map<String, dynamic>)['records']
        as List<dynamic>;
    return [
      for (final r in records) IdentityDoc.fromJson(r as Map<String, dynamic>)
    ];
  }

  /// GET /api/files: the admin's files, newest first, without hidden ones. Members are refused with 401.
  Future<List<FileItem>> getFiles() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/files'),
        headers: _buildHeaders()..remove('Content-Type'));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to load Files');
    return [
      for (final f in jsonDecode(res.body) as List<dynamic>)
        if (FileItem.fromJson(f as Map<String, dynamic>) case final item?) item,
    ];
  }

  /// GET /api/files/<id>: the file's bytes, in memory only (never written to the device). Stops with [FileTooLarge]
  /// past [maxBytes], so a big file goes to the web instead; [cancel] completing stops it with [DownloadCancelled];
  /// a stream that stalls for 30 s ends with a TimeoutException. [onProgress] gets the bytes so far and the total
  /// when the site says it.
  Future<Uint8List> fetchFile(String id,
      {int maxBytes = 25 << 20,
      void Function(int received, int? total)? onProgress,
      Future<void>? cancel}) async {
    final req = http.Request(
        'GET',
        Uri.parse('$baseUrl/api/files/$id')
            .replace(queryParameters: {'inline': '1'}))
      ..headers.addAll(_buildHeaders()..remove('Content-Type'));
    final res = await _client.send(req).timeout(const Duration(seconds: 20));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200) {
      throw HttpException.from(
          await http.Response.fromStream(res), "Couldn't open the file");
    }
    final total = res.contentLength;
    if (total != null && total > maxBytes) {
      unawaited(res.stream.listen(null).cancel());
      throw const FileTooLarge();
    }
    final out = BytesBuilder(copy: false);
    final done = Completer<Uint8List>();
    var received = 0;
    late final StreamSubscription<List<int>> sub;
    sub = res.stream.timeout(const Duration(seconds: 30)).listen(
      (chunk) {
        received += chunk.length;
        if (received > maxBytes) {
          sub.cancel();
          if (!done.isCompleted) done.completeError(const FileTooLarge());
          return;
        }
        out.add(chunk);
        onProgress?.call(received, total);
      },
      onError: (Object e) {
        if (!done.isCompleted) done.completeError(e);
      },
      onDone: () {
        if (!done.isCompleted) done.complete(out.takeBytes());
      },
      cancelOnError: true,
    );
    cancel?.then((_) {
      if (done.isCompleted) return;
      sub.cancel();
      done.completeError(const DownloadCancelled());
    });
    return done.future;
  }

  Future<List<LifeMilestone>> getJourney() async {
    final res = await _client.get(Uri.parse('$baseUrl/api/profile/journey'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to load your journey');
    final list = (jsonDecode(res.body) as Map<String, dynamic>)['milestones']
        as List<dynamic>;
    return [
      for (final m in list) LifeMilestone.fromJson(m as Map<String, dynamic>)
    ];
  }

  Future<LifeMilestone> createMilestone(Map<String, dynamic> body) async {
    final res = await _client.post(Uri.parse('$baseUrl/api/profile/journey'),
        headers: _buildHeaders(), body: jsonEncode(body));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 201)
      throw HttpException.from(res, 'Failed to add the milestone');
    return LifeMilestone.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  Future<LifeMilestone> updateMilestone(
      String id, Map<String, dynamic> changes) async {
    final res = await _client.patch(
        Uri.parse('$baseUrl/api/profile/journey/$id'),
        headers: _buildHeaders(),
        body: jsonEncode(changes));
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 200)
      throw HttpException.from(res, 'Failed to update the milestone');
    return LifeMilestone.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  Future<void> deleteMilestone(String id) async {
    final res = await _client.delete(
        Uri.parse('$baseUrl/api/profile/journey/$id'),
        headers: _buildHeaders());
    _updateCookies(res.headers['set-cookie']);
    if (res.statusCode != 204)
      throw HttpException.from(res, 'Failed to delete the milestone');
  }
}

/// GET /api/storage/status: whether this account has connected its own Google Drive.
class StorageStatus {
  const StorageStatus({required this.connected, this.provider, this.email});
  final bool connected;
  final String? provider;
  final String? email;

  factory StorageStatus.fromJson(Map<String, dynamic> json) => StorageStatus(
        connected: json['connected'] == true,
        provider: json['provider'] as String?,
        email: json['email'] as String?,
      );
}

/// A file bigger than the phone opens in memory (Files and My IDs send it to the web instead).
class FileTooLarge implements Exception {
  const FileTooLarge();
}

/// A download the person stopped.
class DownloadCancelled implements Exception {
  const DownloadCancelled();
}

class HttpException implements Exception {
  final String message;

  /// The server's reason for a refusal, when it sends one: MEMBER_FILE_QUOTA_EXCEEDED, STORAGE_NOT_CONFIGURED, ...
  final String? code;

  /// The response's status code, when there was a response.
  final int? status;
  const HttpException(this.message, {this.code, this.status});

  static const memberFileQuotaExceeded = 'MEMBER_FILE_QUOTA_EXCEEDED';
  static const storageNotConfigured = 'STORAGE_NOT_CONFIGURED';

  /// From an error response: the server's JSON `{ code, message | error }` when there is one, else the status.
  factory HttpException.from(http.Response res, String action) {
    try {
      final body = jsonDecode(res.body);
      if (body is Map<String, dynamic>) {
        final text = (body['message'] ?? body['error'])?.toString();
        return HttpException(text ?? '$action (${res.statusCode})',
            code: body['code']?.toString(), status: res.statusCode);
      }
    } catch (_) {
      // Not JSON.
    }
    return HttpException('$action (${res.statusCode})', status: res.statusCode);
  }

  /// What to tell the person: a member at the 500-file limit is pointed to the web app, where files can be managed.
  String get userMessage => code == memberFileQuotaExceeded
      ? 'Member upload quota reached (500 files limit). Please manage storage on Web.'
      : message;

  @override
  String toString() => message;
}
