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
