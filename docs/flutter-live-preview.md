# Flutter live preview (local, sample mode only)

One Flutter debug session, started once from VS Code, shows every change to `apps/mobile/lib` on an Android emulator
or phone within a second or two, whoever makes the edit: you in VS Code, Claude Code, or Codex. It's a debug build on
this laptop, so nothing is released or deployed, and it runs without an account.

**Review in sample mode only.** The app signs in to the live site (ADR 0006), so a signed-in debug session would read
and change real production data. On the sign-in screen, tap **Look around with sample data** and review there. Never
sign in during live preview.

## What's set up (verified 5 Dec 2026)

| Piece | Where | State |
|---|---|---|
| Flutter 3.47.8 (stable), Dart 3.13 | `D:\dev\flutter`, on PATH; `.vscode/settings.json` `dart.flutterSdkPath` | Installed |
| Android SDK 36, emulator 37.2.13, platform-tools (adb) | `%LOCALAPPDATA%\Android\sdk` | Installed; the SDK licence file is present |
| Emulator | AVD `Medium_Phone_API_37.0` | Boots in about 30 s |
| Java for Gradle | Android Studio's JBR, `D:\Android\Android Studio\jbr` | Found by Flutter |
| VS Code extensions | Dart and Flutter (Dart-Code) 3.148 | Installed |
| Launch configuration | `.vscode/launch.json`: "SARVIX phone: live preview (debug)" | Added (local; `.vscode/` is gitignored) |
| Reload on any change | `.vscode/settings.json`: `dart.flutterHotReloadOnSave: "all"`, `dart.previewHotReloadOnSaveWatcher: true` | Added (local) |
| Widget Inspector and DevTools | `.vscode/settings.json`: `dart.openDevTools: "flutter"` | Added (local) |

`flutter doctor` still reports two Android warnings: `cmdline-tools` is missing and "licence status unknown". Neither
blocks a debug run (the build and install worked). Add the command-line tools later through Android Studio › SDK
Manager › SDK Tools if `sdkmanager` is ever needed.

## Daily start

1. Start the emulator: Android Studio › Device Manager › ▶ on `Medium_Phone_API_37.0`, or from a terminal:
   `"%LOCALAPPDATA%\Android\sdk\emulator\emulator.exe" -avd Medium_Phone_API_37.0`
   (or plug in a phone, below).
2. In VS Code, pick the device in the status bar (bottom right): the emulator or the phone.
3. Run › Start Debugging (**F5**) with "SARVIX phone: live preview (debug)". The first build takes a few minutes; later
   ones are faster. The Widget Inspector opens beside the code.
4. On the phone, tap **Look around with sample data**.
5. Leave it running all day. Don't start another `flutter run` or a second emulator.

## How changes reach the screen

| Who edits | What reloads it |
|---|---|
| You, in VS Code | Saving the file (hot reload on save, including autosave) |
| Claude Code | Claude calls the Dart MCP `hot_reload` after each change (it connects through the Dart Tooling Daemon to the session VS Code started); the watcher below also catches it |
| Codex or any other tool | The filesystem watcher (`dart.previewHotReloadOnSaveWatcher`) sees the changed `.dart` file and hot reloads |

Hot reload keeps the app's state: the open page, the Menu grid, typed text, sample mode. Some changes need a **hot
restart** instead (state is lost, so you tap Look around again): changes to `main()`, `initState`, global or static
variables, enums, generic type changes, and new assets in `pubspec.yaml`. New packages need a full stop and F5.

## Shortcuts (VS Code, while debugging)

| Action | Keys |
|---|---|
| Hot reload | **Ctrl+F5**, or the ⚡ on the debug toolbar, or save a file |
| Hot restart | **Ctrl+Shift+F5**, or ⟳ on the debug toolbar |
| Stop | **Shift+F5** |
| Widget Inspector | Command Palette › "Flutter: Open Widget Inspector" |
| DevTools (performance, network, logging) | **Ctrl+Alt+D**, or Command Palette › "Dart: Open DevTools" |

## A phone instead of the emulator

- **USB:** Settings › About phone › tap Build number seven times; Developer options › USB debugging on; connect and accept
  the prompt. `adb devices` lists it; pick it in VS Code's status bar.
- **Wi-Fi (Android 11+):** Developer options › Wireless debugging › Pair device with pairing code, then on the laptop
  `adb pair <ip>:<pair-port>` (enter the code) and `adb connect <ip>:<port>`. Same network only.

## When it doesn't update

1. The debug toolbar shows the session is running (if not: F5).
2. Ctrl+F5 for a manual hot reload. If the change is one of the restart cases above: Ctrl+Shift+F5.
3. Debug Console shows "Reloaded …" or an error: a compile error stops the reload until the file is fixed.
4. Still nothing from outside edits: check `dart.previewHotReloadOnSaveWatcher` is `true` in `.vscode/settings.json`
   (it's a preview feature of the Dart extension; if a future version drops it, use Ctrl+F5 after each change).
5. The app is stuck or a package changed: Shift+F5, then F5.
6. `adb devices` empty: restart the emulator, or `adb kill-server` then `adb start-server`.

## Limits

- An emulator is not a phone: frame timing, 120 Hz, battery and haptics need a real device (`docs/pearl-aurora/device-validation.md`).
- Sample mode shows only what the sample data covers; signed-in screens (Notes, Vault) can't be reviewed this way.
- Verified 5 Dec 2026 on the owner's F5 session in sample mode: a Dart file changed from a shell (as Codex does) hot
  reloaded within 5 seconds with no other action, and Claude Code's MCP `hot_reload` worked on the same session; the
  Menu grid stayed open through both, so state was kept. The watcher is a preview setting of the Dart extension: if a
  later version drops it, outside edits need Ctrl+F5.
- DevTools writes `apps/mobile/devtools_options.yaml` the first time it opens; it holds no secrets.
