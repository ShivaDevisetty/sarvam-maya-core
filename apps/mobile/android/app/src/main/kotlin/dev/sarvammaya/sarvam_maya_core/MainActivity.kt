package dev.sarvammaya.sarvam_maya_core

import android.view.WindowManager
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// A FragmentActivity: local_auth shows the phone's own unlock prompt as a fragment (lib/services/app_lock.dart).
class MainActivity : FlutterFragmentActivity() {
    // lib/services/secure_screen.dart: My IDs and file previews keep themselves out of screenshots, screen
    // recordings and the app switcher's preview while they are open.
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "sarvix/secure_screen").setMethodCallHandler { call, result ->
            when (call.method) {
                "on" -> { window.addFlags(WindowManager.LayoutParams.FLAG_SECURE); result.success(null) }
                "off" -> { window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE); result.success(null) }
                else -> result.notImplemented()
            }
        }
    }
}
