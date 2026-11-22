import 'package:flutter/foundation.dart';
import 'package:local_auth/local_auth.dart';

/// How a local unlock ended.
enum UnlockResult {
  unlocked,

  /// The person (or the system) closed the prompt.
  cancelled,

  /// Not recognised.
  failed,

  /// Too many tries; the phone itself waits before it asks again.
  lockedOut,

  /// The phone has no screen lock or biometrics to ask with (any more).
  unavailable,
}

/// The phone's own unlock (fingerprint, face, or its PIN, pattern or passcode). It only confirms the person holding
/// the phone; the site still checks the session on every request. Nothing biometric reaches the app.
abstract class LocalUnlock {
  /// The app's unlock: the phone's own on Android and iOS, none elsewhere (web, desktop, tests).
  static LocalUnlock instance = !kIsWeb &&
          (defaultTargetPlatform == TargetPlatform.android ||
              defaultTargetPlatform == TargetPlatform.iOS)
      ? DeviceUnlock()
      : const NoUnlock();

  /// Whether the phone can confirm the person at all (a screen lock or enrolled biometrics).
  Future<bool> available();

  Future<UnlockResult> unlock(String reason);
}

/// local_auth: biometrics with the phone's PIN, pattern or passcode as the fallback.
class DeviceUnlock implements LocalUnlock {
  final _auth = LocalAuthentication();

  @override
  Future<bool> available() async {
    try {
      return await _auth.isDeviceSupported();
    } catch (_) {
      return false;
    }
  }

  @override
  Future<UnlockResult> unlock(String reason) async {
    try {
      final ok = await _auth.authenticate(
        localizedReason: reason,
        biometricOnly:
            false, // the phone's PIN or passcode works too, so nobody is locked out by a sensor
        persistAcrossBackgrounding: true,
      );
      return ok ? UnlockResult.unlocked : UnlockResult.failed;
    } on LocalAuthException catch (e) {
      return switch (e.code) {
        LocalAuthExceptionCode.userCanceled ||
        LocalAuthExceptionCode.systemCanceled ||
        LocalAuthExceptionCode.timeout ||
        LocalAuthExceptionCode.userRequestedFallback ||
        LocalAuthExceptionCode.authInProgress =>
          UnlockResult.cancelled,
        LocalAuthExceptionCode.temporaryLockout ||
        LocalAuthExceptionCode.biometricLockout =>
          UnlockResult.lockedOut,
        LocalAuthExceptionCode.noCredentialsSet ||
        LocalAuthExceptionCode.noBiometricsEnrolled ||
        LocalAuthExceptionCode.noBiometricHardware ||
        LocalAuthExceptionCode.uiUnavailable =>
          UnlockResult.unavailable,
        _ => UnlockResult.failed,
      };
    } catch (_) {
      return UnlockResult.failed;
    }
  }
}

/// No local unlock: the app never locks itself (its session is still the site's to end).
class NoUnlock implements LocalUnlock {
  const NoUnlock();
  @override
  Future<bool> available() async => false;
  @override
  Future<UnlockResult> unlock(String reason) async => UnlockResult.unavailable;
}

/// Locks the signed-in app behind the phone's own unlock: after a kept session is restored at launch, and when the
/// app comes back after [after] in the background. Locked, nothing signed-in shows. A phone that can't confirm the
/// person never locks, so nobody is shut out of their own account; signing in with the password is always offered.
class AppLock extends ChangeNotifier {
  AppLock({LocalUnlock? unlock}) : _unlock = unlock ?? LocalUnlock.instance;

  /// Tests set the time.
  static DateTime Function() clock = DateTime.now;
  static const after = Duration(minutes: 5);

  final LocalUnlock _unlock;
  bool _locked = false;
  DateTime? _away;

  bool get locked => _locked;

  /// At launch, after a kept session was restored.
  Future<void> lockIfAvailable() async {
    if (await _unlock.available()) _set(true);
  }

  /// The app went to the background.
  void wentAway() => _away ??= clock();

  /// The app is back. Locks at once (before the next frame) when it was away long enough, then lets go again if the
  /// phone turns out to have no way to confirm the person.
  Future<void> cameBack() async {
    final away = _away;
    _away = null;
    if (away == null || clock().difference(away) < after) return;
    _set(true);
    if (!await _unlock.available()) _set(false);
  }

  Future<UnlockResult> unlock() async {
    final result = await _unlock.unlock('Unlock Sarvix Core');
    if (result == UnlockResult.unlocked) _set(false);
    return result;
  }

  /// Signed out (or chose the password): nothing to guard.
  void release() {
    _away = null;
    _set(false);
  }

  /// For a single sensitive action (showing a document number): true when confirmed, or when the phone has no way
  /// to confirm the person.
  Future<bool> confirm(String reason) async {
    if (!await _unlock.available()) return true;
    return await _unlock.unlock(reason) == UnlockResult.unlocked;
  }

  void _set(bool v) {
    if (_locked == v) return;
    _locked = v;
    notifyListeners();
  }
}
