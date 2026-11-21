import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Keeps a sensitive screen out of screenshots, screen recordings and the app switcher's preview on Android
/// (FLAG_SECURE, MainActivity.kt). Counted, so two such screens open at once both have to close before it lifts.
/// iOS has no such flag for screenshots; elsewhere (web, desktop, tests) it does nothing.
abstract final class SecureScreen {
  static const _channel = MethodChannel('sarvix/secure_screen');
  static int _holds = 0;

  static Future<void> hold() async {
    if (_holds++ == 0) await _set(true);
  }

  static Future<void> release() async {
    if (_holds == 0) return;
    if (--_holds == 0) await _set(false);
  }

  @visibleForTesting
  static int get holds => _holds;

  @visibleForTesting
  static void debugReset() => _holds = 0;

  static Future<void> _set(bool on) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    try {
      await _channel.invokeMethod<void>(on ? 'on' : 'off');
    } catch (_) {
      // An older build without the channel: the screen still works, unprotected.
    }
  }
}
