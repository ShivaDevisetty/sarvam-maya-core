import { SarvixWordmark } from "./SarvixLockup";
import { AppSplashGate } from "./AppSplashGate";

// The startup screen: Brand Kit V3.2's swirl-S settles and turns into place, SARVIX CORE rises, a light sweeps across
// the mark, and five dots orbit underneath. It is in the app's
// first HTML (the dashboard layout; the sign-in pages already show the brand) so it shows before any script runs.
// AppSplashGate takes it away and plays the startup sound; once a tab has seen it, the inline script in app/layout.tsx
// hides it on later loads (html[data-splash="seen"]). Styles: .app-splash in globals.css.
export function AppSplash() {
  return (
    <div className="app-splash" aria-hidden="true">
      <span className="app-splash-mark">
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed brand file in public/brand */}
        <img src="/brand/v3/mark-256.png" alt="" width={84} height={84} className="app-splash-body" />
        <i className="app-splash-shine" />
      </span>
      <SarvixWordmark centered tagline={false} />
      <span className="app-splash-dots">
        <i /><i /><i /><i /><i />
      </span>
      <AppSplashGate />
    </div>
  );
}

// Runs in <head> before the body paints, so a tab that has already seen the startup screen never flashes it.
export const SPLASH_SEEN_SCRIPT = `try{if(sessionStorage.getItem("sarvix.splash"))document.documentElement.dataset.splash="seen"}catch(e){}`;
