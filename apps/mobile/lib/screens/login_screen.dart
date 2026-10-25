import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Sign-in in the style of Cashew's first screen (like the web app's /login): its illustration, a big bold title,
/// filled fields and a full-width pill button. The prototype accepts anything: there is no server behind it yet.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.onSignedIn});
  final VoidCallback onSignedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _busy = false;

  Future<void> _submit() async {
    setState(() => _busy = true);
    await Future<void>.delayed(const Duration(milliseconds: 700));
    if (mounted) widget.onSignedIn();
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
                Image.asset('assets/images/cashew-graph.png', width: 240, excludeFromSemantics: true)
                    .animate()
                    .fadeIn(duration: Motion.slow)
                    .slideY(begin: .06, end: 0, duration: Motion.slow, curve: Motion.ease),
                const SizedBox(height: 24),
                Text('Welcome back', style: t.headlineSmall?.copyWith(fontSize: 32), textAlign: TextAlign.center).enter(1),
                const SizedBox(height: 6),
                Text('Sign in to your Personal Dashboard', style: t.bodyLarge?.copyWith(color: c.muted), textAlign: TextAlign.center).enter(2),
                const SizedBox(height: 28),
                const TextField(
                  decoration: InputDecoration(hintText: 'Email'),
                  keyboardType: TextInputType.emailAddress,
                  style: TextStyle(fontSize: 16),
                ).enter(3),
                const SizedBox(height: 12),
                TextField(
                  decoration: const InputDecoration(hintText: 'Password'),
                  obscureText: true,
                  style: const TextStyle(fontSize: 16),
                  onSubmitted: (_) => _submit(),
                ).enter(4),
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  child: _PressButton(label: _busy ? 'Signing in…' : 'Sign in', onTap: _busy ? null : _submit),
                ).enter(5),
                const SizedBox(height: 28),
                Text('Design prototype · sample data', style: t.bodySmall).enter(6),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Cashew's button: a secondaryContainer pill that shrinks to 95% while pressed (200 ms, ease-out).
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
