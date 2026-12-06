import 'package:flutter/material.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../services/app_lock.dart';
import '../theme/tokens.dart';

/// Shown instead of the app while it is locked: the phone's own unlock (asked for at once), or signing in with the
/// password instead, which forgets the kept session. Nothing signed-in is built behind it.
class LockScreen extends StatefulWidget {
  const LockScreen(
      {super.key, required this.lock, required this.onUsePassword});
  final AppLock lock;
  final VoidCallback onUsePassword;

  @override
  State<LockScreen> createState() => _LockScreenState();
}

class _LockScreenState extends State<LockScreen> {
  UnlockResult? _last;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _unlock());
  }

  Future<void> _unlock() async {
    if (_busy || !mounted) return;
    setState(() => _busy = true);
    final result = await widget.lock.unlock();
    if (mounted) {
      setState(() {
        _busy = false;
        _last = result;
      });
    }
  }

  String? get _message => switch (_last) {
        UnlockResult.cancelled =>
          'Unlock to carry on, or sign in with your password.',
        UnlockResult.failed => 'That wasn\'t recognised. Try again.',
        UnlockResult.lockedOut =>
          'Too many tries. Wait a moment, or sign in with your password.',
        UnlockResult.unavailable =>
          'This phone has no screen lock any more, so Sarvix Core can\'t confirm it\'s you. Sign in with your password.',
        _ => null,
      };

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    final message = _message;
    final canRetry = _last != UnlockResult.unavailable;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 72,
                    height: 72,
                    decoration: BoxDecoration(
                        color: c.container, shape: BoxShape.circle),
                    child: SarvixIcon(SIcon.lock,
                        size: 34, color: c.onContainer),
                  ),
                  const SizedBox(height: 18),
                  Text('Sarvix Core is locked',
                      textAlign: TextAlign.center, style: t.headlineSmall),
                  const SizedBox(height: 8),
                  Text('Unlock with your fingerprint, face or screen lock.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: c.muted)),
                  if (message != null) ...[
                    const SizedBox(height: 14),
                    Semantics(
                      liveRegion: true,
                      child: Text(message,
                          textAlign: TextAlign.center,
                          style: TextStyle(color: c.text)),
                    ),
                  ],
                  const SizedBox(height: 22),
                  if (canRetry)
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton.icon(
                        onPressed: _busy ? null : _unlock,
                        icon: const SarvixIcon(SIcon.privacy),
                        label: Text(_busy ? 'Waiting…' : 'Unlock'),
                      ),
                    ),
                  const SizedBox(height: 6),
                  TextButton(
                    onPressed: widget.onUsePassword,
                    style:
                        TextButton.styleFrom(minimumSize: const Size(48, 48)),
                    child: const Text('Sign in with your password instead'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
