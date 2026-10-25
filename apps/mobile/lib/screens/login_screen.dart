import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Sign-in. The prototype accepts anything: there is no server behind it yet.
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
          padding: const EdgeInsets.all(20),
          child:
              ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 380),
                    child: SurfaceCard(
                      padding: const EdgeInsets.fromLTRB(28, 32, 28, 24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                                width: 58,
                                height: 58,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: c.accent,
                                  borderRadius: BorderRadius.circular(20),
                                  boxShadow: [
                                    BoxShadow(
                                      color: c.accent.withValues(alpha: .3),
                                      blurRadius: 18,
                                      offset: const Offset(0, 8),
                                    ),
                                  ],
                                ),
                                child: Text(
                                  'S',
                                  style: TextStyle(
                                    color: c.onAccent,
                                    fontSize: 24,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              )
                              .animate()
                              .scale(
                                begin: const Offset(.7, .7),
                                duration: Motion.slow,
                                curve: Motion.ease,
                              )
                              .fadeIn(),
                          const SizedBox(height: 18),
                          Text('Sign in', style: t.headlineSmall).enter(1),
                          const SizedBox(height: 4),
                          Text(
                            'My Universe!, My rules.',
                            style: t.bodyMedium?.copyWith(color: c.muted),
                          ).enter(2),
                          const SizedBox(height: 24),
                          const TextField(
                            decoration: InputDecoration(labelText: 'Email'),
                            keyboardType: TextInputType.emailAddress,
                          ).enter(3),
                          const SizedBox(height: 12),
                          TextField(
                            decoration: const InputDecoration(
                              labelText: 'Password',
                            ),
                            obscureText: true,
                            onSubmitted: (_) => _submit(),
                          ).enter(4),
                          const SizedBox(height: 22),
                          _PressButton(
                            label: _busy ? 'Signing in…' : 'Sign in',
                            onTap: _busy ? null : _submit,
                          ).enter(5),
                          const SizedBox(height: 16),
                          Text(
                            'Design prototype · sample data',
                            style: t.bodySmall,
                          ).enter(6),
                        ],
                      ),
                    ),
                  )
                  .animate()
                  .fadeIn(duration: Motion.slow)
                  .slideY(
                    begin: .08,
                    end: 0,
                    duration: Motion.slow,
                    curve: Motion.ease,
                  ),
        ),
      ),
    );
  }
}

/// A primary button that presses in slightly and lifts on hover.
class _PressButton extends StatefulWidget {
  const _PressButton({required this.label, required this.onTap});
  final String label;
  final VoidCallback? onTap;

  @override
  State<_PressButton> createState() => _PressButtonState();
}

class _PressButtonState extends State<_PressButton> {
  bool _down = false, _hover = false;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      onEnter: (_) => setState(() => _hover = true),
      onExit: (_) => setState(() => _hover = false),
      child: GestureDetector(
        onTapDown: (_) => setState(() => _down = true),
        onTapUp: (_) => setState(() => _down = false),
        onTapCancel: () => setState(() => _down = false),
        onTap: widget.onTap,
        child: AnimatedScale(
          duration: Motion.fast,
          scale: _down ? .97 : 1,
          child: AnimatedContainer(
            duration: Motion.fast,
            height: 52,
            alignment: Alignment.center,
            transform: Matrix4.translationValues(
              0,
              _hover && !_down ? -2 : 0,
              0,
            ),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [AppColors.mix(c.accent, Colors.white, .14), c.accent],
              ),
              boxShadow: [
                BoxShadow(
                  color: c.accent.withValues(alpha: _hover ? .38 : .25),
                  blurRadius: _hover ? 20 : 12,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Text(
              widget.label,
              style: TextStyle(
                color: c.onAccent,
                fontWeight: FontWeight.w700,
                fontSize: 15,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
