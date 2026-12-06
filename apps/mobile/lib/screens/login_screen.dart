import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:url_launcher/url_launcher.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../services/api_client.dart';
import '../theme/palettes.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Sign-in like the web app's /login (2026-11-21): the teal panel (beside the form on a wide window, a header
/// above it on a phone), then a labelled email and password with show/hide, Forgot password and the invite link, a full-
/// width black pill and the sample-data way in. Connected to the live backend with a graceful offline fallback.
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
  bool _shown = false;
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
    if (ok) {
      await api.refreshStorageStatus();
      api.refreshCategoryLook();
      api.refreshIconPrefs();
    }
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

  // Sign-up and the admin's recovery happen on the web pages, in the browser.
  Future<void> _openWeb(String path) async {
    final url = Uri.parse('${ApiClient.instance.baseUrl}$path');
    if (!await launchUrl(url, mode: LaunchMode.externalApplication) && mounted) {
      setState(() => _error = "Couldn't open the browser. Visit ${url.host}$path.");
    }
  }

  Future<void> _forgot() async {
    final c = context.colors;
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Forgot your password?'),
        content: Text(
          "The app sends no email. A member: ask your admin to set you a new password. The admin: use the recovery key on the web.",
          style: TextStyle(color: c.muted, height: 1.5),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close')),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              _openWeb('/recover');
            },
            child: const Text('Open recovery'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: LayoutBuilder(builder: (context, box) {
        // Side by side only with room both ways; a phone in landscape (wide but short) keeps the scrolling layout.
        final wide = box.maxWidth >= 900 && box.maxHeight >= 600;
        final form = _form(context);
        if (wide) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 1090, maxHeight: 680),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(30),
                  child: ColoredBox(
                    color: context.colors.surface,
                    child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      const Expanded(flex: 104, child: _Hero(wide: true)),
                      Expanded(flex: 96, child: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(48), child: form))),
                    ]),
                  ),
                ),
              ),
            ),
          );
        }
        return SingleChildScrollView(
          child: Column(children: [
            const _Hero(wide: false),
            Padding(padding: const EdgeInsets.fromLTRB(24, 28, 24, 32), child: form),
          ]),
        );
      }),
    );
  }

  Widget _form(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    final label = t.labelLarge?.copyWith(fontSize: 12, fontWeight: FontWeight.w600);
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 360),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('GOOD TO SEE YOU AGAIN', style: TextStyle(color: c.accent, fontSize: 11, fontWeight: FontWeight.w600, letterSpacing: 2.4)).enter(1),
          const SizedBox(height: 8),
          Text('Welcome back', style: t.headlineSmall?.copyWith(fontSize: 30, fontWeight: FontWeight.w600)).enter(1),
          const SizedBox(height: 6),
          Text('Sign in to Sarvix Core.', style: t.bodyMedium?.copyWith(color: c.muted)).enter(2),
          const SizedBox(height: 26),
          Text('Email', style: label).enter(3),
          const SizedBox(height: 8),
          TextField(
            controller: _email,
            decoration: const InputDecoration(hintText: 'you@example.com', prefixIcon: SarvixIcon(SIcon.mail, size: 20)),
            keyboardType: TextInputType.emailAddress,
            autocorrect: false,
            textInputAction: TextInputAction.next,
            autofillHints: const [AutofillHints.email],
            style: const TextStyle(fontSize: 16),
          ).enter(3),
          const SizedBox(height: 18),
          Row(children: [
            Expanded(child: Text('Password', style: label)),
            GestureDetector(
              onTap: _busy ? null : _forgot,
              child: Text('Forgot password?', style: TextStyle(color: c.accent, fontSize: 12, fontWeight: FontWeight.w600)),
            ),
          ]).enter(4),
          const SizedBox(height: 8),
          TextField(
            controller: _password,
            decoration: InputDecoration(
              hintText: 'Your password',
              prefixIcon: const SarvixIcon(SIcon.lock, size: 20),
              suffixIcon: IconButton(
                tooltip: _shown ? 'Hide password' : 'Show password',
                icon: SarvixIcon(_shown ? SIcon.eyeOff : SIcon.eye, size: 20),
                onPressed: () => setState(() => _shown = !_shown),
              ),
            ),
            obscureText: !_shown,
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
          const SizedBox(height: 22),
          _PressButton(label: _busy ? 'Signing in…' : 'Sign in', onTap: _busy ? null : _submit).enter(5),
          const SizedBox(height: 14),
          // Prototype placeholders (ADR 0029, P01): no provider is set up; email and password above is the only way in.
          for (final provider in const ['Continue with Google', 'Continue with Apple'])
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: OutlinedButton(onPressed: null, style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)), child: Text(provider)),
            ),
          Text("Placeholder: Google and Apple sign-in aren't connected.", textAlign: TextAlign.center, style: t.bodySmall?.copyWith(color: c.muted)),
          const SizedBox(height: 14),
          Wrap(alignment: WrapAlignment.center, crossAxisAlignment: WrapCrossAlignment.center, children: [
            Text('Got an invite? ', style: t.bodyMedium?.copyWith(color: c.muted)),
            GestureDetector(
              onTap: _busy ? null : () => _openWeb('/register'),
              child: Text('Create your account', style: TextStyle(color: c.accent, fontWeight: FontWeight.w600)),
            ),
          ]).enter(6),
          const SizedBox(height: 6),
          TextButton(
            onPressed: _busy ? null : widget.onSignedIn,
            child: const Text('Look around with sample data'),
          ).enter(6),
        ],
      ),
    );
  }
}

/// The panel: Pearl Aurora's teal (AuthHero, the web's .sx-auth-hero), fixed like the logo, soft rings, and the tagline.
class _Hero extends StatelessWidget {
  const _Hero({required this.wide});
  final bool wide;

  static Widget _ring(double size) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Colors.white.withValues(alpha: .3))),
      );

  @override
  Widget build(BuildContext context) {
    final stag = Image.asset('assets/images/sarvix-logo.png', width: wide ? 128 : 88, excludeFromSemantics: true)
        .animate()
        .fadeIn(duration: Motion.slow)
        .slideY(begin: .06, end: 0, duration: Motion.slow, curve: Motion.ease);
    const tagline = TextStyle(color: Colors.white, fontWeight: FontWeight.w600, height: 1.1);
    return ExcludeSemantics(
      child: Container(
        constraints: wide ? null : const BoxConstraints(minHeight: 220),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AuthHero.from, AuthHero.to],
          ),
          borderRadius: wide ? null : const BorderRadius.vertical(bottom: Radius.circular(36)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(children: [
          Positioned(left: -140, bottom: 30, child: _ring(300)),
          Positioned(right: -150, top: 150, child: _ring(380)),
          Positioned(right: -320, top: -340, child: _ring(620)),
          // The web panel's soft light: teal at the top right, and lilac at the bottom left on a wide window.
          const Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(center: Alignment(.6, -.8), radius: .75, colors: [AuthHero.glow, Color(0x0069D8C8)]),
              ),
            ),
          ),
          if (wide)
            const Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: RadialGradient(center: Alignment(-.7, .8), radius: .6, colors: [AuthHero.lilac, Color(0x009A8BF0)]),
                ),
              ),
            ),
          SafeArea(
            bottom: false,
            child: Padding(
              padding: wide ? const EdgeInsets.fromLTRB(56, 96, 40, 40) : const EdgeInsets.fromLTRB(24, 28, 24, 52),
              child: Column(
                crossAxisAlignment: wide ? CrossAxisAlignment.start : CrossAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  stag,
                  if (wide) ...[
                    const SizedBox(height: 24),
                    Text('WELCOME TO SARVIX CORE', style: tagline.copyWith(fontSize: 10, letterSpacing: 2.4)),
                  ],
                  SizedBox(height: wide ? 16 : 12),
                  Text.rich(
                    TextSpan(children: [
                      // The tagline (the web's TAGLINE, components/brand/SarvixLockup.tsx) in its two sentences.
                      const TextSpan(text: 'Everything That Matters.\n'),
                      TextSpan(text: 'One Place.', style: tagline.copyWith(color: AuthHero.second)),
                    ]),
                    textAlign: wide ? TextAlign.start : TextAlign.center,
                    style: tagline.copyWith(fontSize: wide ? 42 : 24),
                  ),
                  if (wide) ...[
                    const SizedBox(height: 16),
                    const SizedBox(
                      width: 300,
                      child: Text('Money, plans, health and papers in one private place, for you and the people you invite.',
                          style: TextStyle(color: Colors.white, height: 1.6, fontSize: 14)),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ]),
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
            decoration: BoxDecoration(color: c.btnBg, borderRadius: BorderRadius.circular(Radii.pill)),
            child: Text(widget.label, style: TextStyle(color: c.btnFg, fontWeight: FontWeight.w600, fontSize: 16)),
          ),
        ),
      ),
    );
  }
}
