# Rive: assessment (O20)

The owner approved Rive on conditions: a licence, dependency, compatibility, security, binary-size and performance
check first, and a look at native alternatives. Checked 5 Dec 2026 from the package registries; Rive was not installed.

## What adopting it would add

| | Flutter | Web |
|---|---|---|
| Package | `rive` 0.14.11 (MIT, publisher rive.app, published 3 Aug 2026) | `@rive-app/canvas-lite` 2.57.1 (MIT) |
| What it pulls in | `rive_native` 0.1.11: a native renderer reached through FFI, with `ffi`, `http`, `args`, `graphs`, `web` and `vector_math` | A WebAssembly runtime (3.4 MB unpacked, the `.wasm` included) |
| Platform need | Flutter ≥ 3.28, Dart ≥ 3.6 (the app is on 3.47 / 3.13: fine) | `wasm-unsafe-eval` in the script policy (already allowed for receipt OCR) |
| Animations | `.riv` files made in the Rive editor | The same files |

## Against the conditions

| Condition | Finding |
|---|---|
| Licence | The runtimes are MIT. The `.riv` files come from Rive's editor, a hosted service with free and paid plans; whether the free plan covers this use wasn't verified, and CLAUDE.md allows no paid service without approval |
| Dependency | Two new runtime trees. `rive_native` is a **native SDK** (C++ through FFI), which CLAUDE.md says needs the owner's approval before it's added |
| Compatibility | Meets the Flutter and Dart versions; Android and iPhone builds would compile the native code, which the APK workflow hasn't been tested with |
| Security | A native library parses animation files; the files would be the app's own, never user-supplied. On the web the runtime is WebAssembly, already allowed by the CSP |
| Binary size | Not measured: measuring needs a build with Rive added. The web runtime alone is ~3.4 MB unpacked before compression, against ~0.17 MB for the Lottie light player now in use |
| Performance | Not measured on a device; the native renderer is built for 60–120 fps, but R07 and R08 (low-end and 120 Hz phones) are still blocked by hardware |

## Native and existing alternatives

Every approved use of Rive is covered without it:

| Need | Covered by |
|---|---|
| Interactive states (idle, opening, open, closing) | `lib/motionState.ts` and `motion_state.dart` (O05), framer-motion and Flutter's own animation controllers |
| An illustrated moment (goal reached) | The Lottie animation (O19), drawn in code by `scripts/make-goal-lottie.py`, played by `lottie-web` (light) and `lottie` |
| Icon morphing | CSS transitions on the SVG (web), `AnimatedSwitcher` (Flutter) (O17) |
| Charts, the Journey map | Code-drawn SVG and `CustomPainter` (P13) |

## Recommendation

**Not adopted.** It would add a native SDK and a hosted authoring tool for nothing the app needs today, and its size and
performance can't be proven without the blocked devices. Revisit only if a design needs an interactive illustration
that Lottie and code can't draw; then the owner approves `rive_native`, and the APK build, size and a device profile
are measured on a branch before it ships.
