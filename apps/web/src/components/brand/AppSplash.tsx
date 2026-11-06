import { SarvixStag, SarvixWordmark } from "./SarvixLockup";
import { AppSplashGate } from "./AppSplashGate";

// The startup screen (Fluent dots): the stag, SARVIX CORE and five orbiting dots, in the app's first HTML (the dashboard
// layout; the sign-in pages already show the brand) so it shows before any script runs. AppSplashGate takes it away once the app is ready; once a tab has seen it, the inline script
// in app/layout.tsx hides it on later loads (html[data-splash="seen"]). Styles: .app-splash in globals.css.
export function AppSplash() {
  return (
    <div className="app-splash" aria-hidden="true">
      <SarvixStag size={84} className="app-splash-stag" />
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
