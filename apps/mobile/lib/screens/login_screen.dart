import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Sign-in in the style of Sarvix's first screen (like the web app's /login): its illustration, a big bold title,
/// filled fields and a full-width pill button. Connected to live Vercel/Neon backend with graceful offline fallback.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.onSignedIn});
  final VoidCallback onSignedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final email = _email.text.trim();
    final password = _password.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'Enter your email and password.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final api = ApiClient.instance;
    final ok = await api.signIn(email, password);
    if (ok) await api.refreshStorageStatus();
    if (!mounted) return;
    if (ok) {
      widget.onSignedIn();
    } else {
      setState(() {
        _busy = false;
        _error = api.lastSignInError;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 400),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Image.asset('assets/images/sarvix-logo.png', width: 120, excludeFromSemantics: true) // the app's stag mark
                    .animate()
                    .fadeIn(duration: Motion.slow)
                    .slideY(begin: .06, end: 0, duration: Motion.slow, curve: Motion.ease),
                const SizedBox(height: 24),
                Text('Welcome back', style: t.headlineSmall?.copyWith(fontSize: 32), textAlign: TextAlign.center).enter(1),
                const SizedBox(height: 6),
                Text('Sign in to your Personal Dashboard', style: t.bodyLarge?.copyWith(color: c.muted), textAlign: TextAlign.center).enter(2),
                const SizedBox(height: 28),
                TextField(
                  controller: _email,
                  decoration: const InputDecoration(hintText: 'Email'),
                  keyboardType: TextInputType.emailAddress,
                  autocorrect: false,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.email],
                  style: const TextStyle(fontSize: 16),
                ).enter(3),
                const SizedBox(height: 12),
                TextField(
                  controller: _password,
                  decoration: const InputDecoration(hintText: 'Password'),
                  obscureText: true,
                  textInputAction: TextInputAction.done,
                  autofillHints: const [AutofillHints.password],
                  style: const TextStyle(fontSize: 16),
                  onSubmitted: (_) => _busy ? null : _submit(),
                ).enter(4),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Semantics(
                    liveRegion: true,
                    child: Text(_error!, style: t.bodyMedium?.copyWith(color: c.expense), textAlign: TextAlign.center),
                  ),
                ],
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  child: _PressButton(label: _busy ? 'Signing in…' : 'Sign in', onTap: _busy ? null : _submit),
                ).enter(5),
                const SizedBox(height: 16),
                TextButton(
                  onPressed: _busy ? null : widget.onSignedIn,
                  child: const Text('Look around with sample data'),
                ).enter(6),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Sarvix's button: a secondaryContainer pill that shrinks to 95% while pressed (200 ms, ease-out).
class _PressButton extends StatefulWidget {
  const _PressButton({required this.label, required this.onTap});
  final String label;
  final VoidCallback? onTap;

  @override
  State<_PressButton> createState() => _PressButtonState();
}

class _PressButtonState extends State<_PressButton> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        onTapDown: (_) => setState(() => _down = true),
        onTapUp: (_) => setState(() => _down = false),
        onTapCancel: () => setState(() => _down = false),
        onTap: widget.onTap,
        child: AnimatedScale(
          duration: Motion.fast,
          curve: Motion.ease,
          scale: _down ? .95 : 1,
          child: Container(
            height: 56,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: c.btnBg, borderRadius: BorderRadius.circular(Radii.card)),
            child: Text(widget.label, style: TextStyle(color: c.btnFg, fontWeight: FontWeight.w600, fontSize: 16)),
          ),
        ),
      ),
    );
  }
}
