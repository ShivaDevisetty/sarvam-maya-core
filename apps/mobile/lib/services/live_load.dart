import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:http/http.dart' as http;

import 'api_client.dart';

/// Why a load from the site failed, in the words the screen shows.
enum LoadFailure {
  offline("You're offline."),
  timeout('The site took too long to answer.'),
  session('Your session has ended. Sign in again.'),
  forbidden("This part of Sarvix Core isn't open to your account."),
  server('The site couldn\'t send your figures.');

  const LoadFailure(this.reason);
  final String reason;

  static LoadFailure of(Object error) => switch (error) {
        TimeoutException() => timeout,
        // http 1.x wraps a SocketException (no network, DNS, refused) in a ClientException.
        http.ClientException() => offline,
        HttpException(status: 401) => session,
        HttpException(status: 403) => forbidden,
        _ => server,
      };
}

/// How long a screen waits for the site before it says so.
const liveTimeout = Duration(seconds: 20);

/// The last real answer each screen got, kept in memory only (never written to the device), so switching tabs shows
/// it at once while a refresh runs. Cleared on sign-in and sign-out, so one account never sees another's figures.
abstract final class LiveCache {
  static final _entries = <String, (Object, DateTime)>{};

  static (T, DateTime)? read<T>(String key) {
    final hit = _entries[key];
    return hit != null && hit.$1 is T ? (hit.$1 as T, hit.$2) : null;
  }

  static void write(String key, Object data, DateTime at) =>
      _entries[key] = (data, at);

  static void clear() => _entries.clear();
}

/// A screen that shows the signed-in account's own figures. Signed out (Look around with sample data) it loads
/// nothing and the screen keeps its sample. Signed in it never shows sample figures: [live] is null until the site
/// answers, a failed refresh keeps the last real answer and sets [failure], and nothing turns an error into data.
mixin LiveLoad<W extends StatefulWidget, D extends Object> on State<W> {
  /// Where this screen's last answer lives in [LiveCache].
  String get cacheKey;

  /// Puts a real answer into the screen's fields (called inside setState).
  void applyLive(D data);

  /// False for a screen whose answer must not outlive it (My IDs' document numbers): nothing goes to [LiveCache].
  bool get cacheable => true;

  D? live;
  DateTime? loadedAt;
  LoadFailure? failure;
  bool loading = false;

  /// Placeholders stood in for the first answer (nothing from earlier in this session to show).
  bool placeholdersShown = false;

  // A session that just ended still counts: the screen says so until sign-in replaces it, never sample figures.
  bool get isLive =>
      ApiClient.instance.isSignedIn || ApiClient.instance.ended.value != null;

  /// Nothing real to show yet: the first load, or a retry after it failed.
  bool get awaitingFirst =>
      isLive && live == null && (failure == null || loading);

  /// The first load failed and nothing real has arrived.
  bool get failedFirst => isLive && live == null && failure != null && !loading;

  /// Call from initState: shows the last answer from this session, if any, then asks again.
  void startLive(Future<D> Function() fetch) {
    if (!isLive) return;
    final hit = cacheable ? LiveCache.read<D>(cacheKey) : null;
    if (hit != null) {
      live = hit.$1;
      loadedAt = hit.$2;
      applyLive(hit.$1);
    } else {
      placeholdersShown = true;
    }
    refreshLive(fetch);
  }

  Future<void> refreshLive(Future<D> Function() fetch) async {
    if (!isLive || !mounted) return;
    setState(() => loading = true);
    try {
      final data = await fetch().timeout(liveTimeout);
      final at = DateTime.now();
      if (cacheable) LiveCache.write(cacheKey, data, at);
      if (mounted) {
        setState(() {
          live = data;
          loadedAt = at;
          failure = null;
          loading = false;
          applyLive(data);
        });
      }
    } catch (e) {
      // Type and status only: debugPrint reaches the device log in release builds too.
      debugPrint(
          '$cacheKey: load failed: ${e.runtimeType}${e is HttpException ? ' ${e.status}' : ''}');
      var why = LoadFailure.of(e);
      // A 401 can mean the session is over, or only that this route isn't for this account (a member on an
      // admin-only route). Ask the site; only its answer ends the session, never a network failure.
      if (why == LoadFailure.session) {
        try {
          if (await ApiClient.instance.stillSignedIn()) why = LoadFailure.forbidden;
        } catch (check) {
          why = LoadFailure.of(check);
          if (why == LoadFailure.session) why = LoadFailure.server;
        }
      }
      if (mounted) {
        setState(() {
          failure = why;
          loading = false;
        });
      }
    }
  }
}

/// "14:02", or "20 Nov, 14:02" when it wasn't today.
String loadedAtLabel(DateTime at, [DateTime? now]) {
  now ??= DateTime.now();
  String two(int v) => v.toString().padLeft(2, '0');
  final time = '${two(at.hour)}:${two(at.minute)}';
  if (at.year == now.year && at.month == now.month && at.day == now.day) {
    return time;
  }
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec'
  ];
  return '${at.day} ${months[at.month - 1]}, $time';
}
