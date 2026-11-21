import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Who is signed in, as the site's own /api/auth/session says (ADR 0010: one ADMIN, the rest MEMBERs).
class Account {
  const Account({required this.role, this.email});
  final String role;
  final String? email;

  bool get isAdmin => role == 'ADMIN';
}

/// What the site says about the session this app holds.
enum SessionCheck {
  /// It stands; the account is known.
  active,

  /// No session behind the cookie: it ran out, or was never valid.
  expired,

  /// The cookie is still well formed but its account was signed out everywhere, deactivated or removed.
  revoked,
}

/// Why the app went back to sign-in on its own.
enum SessionEnd {
  expired('Your session has ended. Sign in again.'),
  revoked(
      'You were signed out: on another device, or by the account\'s admin. Sign in again.');

  const SessionEnd(this.message);
  final String message;
}

/// What the app keeps to stay signed in: the session cookie(s) and whose they are. Never the password, figures,
/// identity numbers or any answer from the site.
class StoredSession {
  const StoredSession({required this.cookies, this.role, this.email});
  final Map<String, String> cookies;
  final String? role, email;

  String encode() => jsonEncode({
        'v': 1,
        'cookies': cookies,
        if (role != null) 'role': role,
        if (email != null) 'email': email,
      });

  /// Null for anything not written by [encode] (an older or damaged value): the app then signs in again.
  static StoredSession? decode(String? raw) {
    if (raw == null || raw.isEmpty) return null;
    try {
      final m = jsonDecode(raw);
      if (m is! Map || m['v'] != 1 || m['cookies'] is! Map) return null;
      return StoredSession(
        cookies: {
          for (final e in (m['cookies'] as Map).entries)
            if (e.key is String && e.value is String)
              e.key as String: e.value as String,
        },
        role: m['role'] as String?,
        email: m['email'] as String?,
      );
    } catch (_) {
      return null;
    }
  }
}

/// Where [StoredSession] lives between launches.
abstract class SessionStore {
  Future<StoredSession?> read();
  Future<void> write(StoredSession session);
  Future<void> clear();
}

/// The phone's own secure store: Android Keystore, iOS Keychain (this device only, never iCloud).
class SecureSessionStore implements SessionStore {
  static const _key = 'sx-session';
  static const _storage = FlutterSecureStorage(
    iOptions: IOSOptions(
        accessibility: KeychainAccessibility.first_unlock_this_device),
  );

  @override
  Future<StoredSession?> read() async =>
      StoredSession.decode(await _storage.read(key: _key));

  @override
  Future<void> write(StoredSession session) =>
      _storage.write(key: _key, value: session.encode());

  @override
  Future<void> clear() => _storage.delete(key: _key);
}

/// Keeps nothing: the web build (a browser has no secure store for it, so it signs in each time) and tests.
class NoSessionStore implements SessionStore {
  const NoSessionStore();
  @override
  Future<StoredSession?> read() async => null;
  @override
  Future<void> write(StoredSession session) async {}
  @override
  Future<void> clear() async {}
}

/// What launching found.
enum Restore {
  /// Nothing kept (or it couldn't be read): sign in.
  none,

  /// Kept and confirmed by the site.
  restored,

  /// Kept, but the site can't be reached: signed in on the kept role until it can say.
  offline,

  /// Kept, but the site says it's over; it's gone from the device.
  ended,
}
