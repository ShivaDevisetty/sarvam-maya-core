"use client";

import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { MoodEngine } from "./engine";
import { InfoBar } from "./InfoBar";
import { HudWidgets } from "./HudWidgets";
import { AUTO, GROUPS, SURPRISE, WORLDS, findWorld, resolveChoice, type MoodChoice } from "./registry";
import { QUALITY_SCALE, type DashboardPrefs } from "./prefs";

// Fonts are self-hosted (@fontsource) and used only by the classes below, so the rest of the app keeps its font.
const SERIF = "font-['Cormorant_Garamond',Georgia,serif]";
const SANS = "font-['IBM_Plex_Sans',system-ui,-apple-system,'Segoe_UI',sans-serif]";
const BUTTON = "rounded-[20px] border border-[rgba(255,196,107,0.35)] bg-[rgba(20,16,26,0.7)] px-3.5 py-2 text-[13px] text-[#F4ECDD] backdrop-blur-sm hover:border-[#FFC46B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#FFC46B] max-sm:px-3 max-sm:py-1.5 max-sm:text-xs";

// Mood and bar choices are saved per user on the server (User.preferences.dashboard), so they follow you
// across laptops. A copy is kept in localStorage; if a save fails (offline), the local copy wins on the next
// visit and is sent again.
const LOCAL_KEY = "mood.prefs";
type Local = { mood: string; bar: boolean; pending: boolean };
const readLocal = (): Local | null => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null"); } catch { return null; } };
const writeLocal = (value: Local) => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(value)); } catch { /* private mode: fine */ } };

async function saveRemote(patch: Partial<DashboardPrefs>) {
  try {
    const r = await fetch("/api/preferences/dashboard", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    return r.ok;
  } catch { return false; }
}

const engineQuality = (p: DashboardPrefs) => (p.quality === "auto" ? QUALITY_SCALE.high : QUALITY_SCALE[p.quality]);

export function MoodDashboard({ initialPrefs }: { initialPrefs: DashboardPrefs }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const c2Ref = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MoodEngine | null>(null);

  const [mounted, setMounted] = useState(false);
  const [choice, setChoice] = useState<MoodChoice>(AUTO);
  const [worldId, setWorldId] = useState<string | null>(null);
  const [barOn, setBarOn] = useState(true);
  const [hudOn, setHudOn] = useState(true);
  const [error, setError] = useState("");

  const showWorld = useCallback((id: string) => {
    const meta = findWorld(id);
    if (!meta || !engineRef.current) return;
    setWorldId(id);
    void engineRef.current.show(meta);
  }, []);

  // Create the engine once; tear everything down (GPU memory included) when leaving the Dashboard.
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!mounted) return;
    const els = { container: containerRef.current!, gl: glRef.current!, c2: c2Ref.current!, overlay: overlayRef.current!, fade: fadeRef.current! };
    // Reduced motion: the system setting or Settings > App Preferences > Motion.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || initialPrefs.motion === "reduced";
    const engine = new MoodEngine(els, { quality: engineQuality(initialPrefs), autoQuality: initialPrefs.quality === "auto", reduced, onError: setError,
      onQualityDrop: (q) => { els.container.dataset.quality = String(q); } }); // data-quality: visible in dev tools when Auto steps down
    els.container.dataset.quality = String(engineQuality(initialPrefs));
    engineRef.current = engine;
    // Server copy by default; an unsent local change (made while offline) wins and is sent now.
    const local = readLocal();
    const prefs = local?.pending ? { ...initialPrefs, mood: local.mood, bar: local.bar } : initialPrefs;
    if (local?.pending) void saveRemote({ mood: prefs.mood, bar: prefs.bar }).then((ok) => ok && writeLocal({ mood: prefs.mood, bar: prefs.bar, pending: false }));
    const initial = prefs.mood === AUTO || prefs.mood === SURPRISE || findWorld(prefs.mood) ? prefs.mood : AUTO;
    setChoice(initial);
    setBarOn(prefs.bar);
    const first = resolveChoice(initial, null);
    setWorldId(first);
    void engine.show(findWorld(first)!);

    // Clicking Dashboard in the sidebar while already here replays the intro (see Sidebar NavLeaf).
    const onReplay = () => engine.replay();
    window.addEventListener("mood:replay", onReplay);

    // Command palette custom switch event
    const onSwitch = (e: Event) => {
      const targetId = (e as CustomEvent<string>).detail;
      if (targetId && findWorld(targetId)) {
        onChoose(targetId);
      }
    };
    window.addEventListener("mood:switch", onSwitch);

    return () => {
      window.removeEventListener("mood:replay", onReplay);
      window.removeEventListener("mood:switch", onSwitch);
      engine.destroy();
      engineRef.current = null;
    };
  }, [mounted, initialPrefs]);

  function persist(mood: string, bar: boolean) {
    writeLocal({ mood, bar, pending: true });
    void saveRemote({ mood, bar }).then((ok) => ok && writeLocal({ mood, bar, pending: false }));
  }

  function onChoose(next: MoodChoice) {
    setChoice(next);
    persist(next, barOn);
    showWorld(resolveChoice(next, worldId));
  }

  function toggleBar() {
    const next = !barOn;
    setBarOn(next);
    persist(choice, next);
  }

  const meta = worldId ? findWorld(worldId) : null;

  return (
    <div ref={containerRef} className={`${SANS} relative h-[100dvh] w-full overflow-hidden bg-[#020308] text-[#F4ECDD]`}>
      <canvas ref={glRef} aria-hidden="true" className="absolute inset-0 hidden h-full w-full touch-none" />
      <canvas ref={c2Ref} aria-hidden="true" className="absolute inset-0 hidden h-full w-full touch-none" />
      <div ref={overlayRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />
      <div ref={fadeRef} aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black" />

      {error && <p className="absolute inset-0 grid place-items-center p-6 text-center text-[#B3A58E]">{error}</p>}

      {meta && (
        <div className="pointer-events-none absolute left-[clamp(16px,4vw,48px)] top-5 z-10 max-w-[min(440px,calc(100%-32px))]">
          <p className="text-[13px] tracking-[0.08em] text-[#FFC46B]">{meta.group}</p>
          <h1 className={`${SERIF} my-1 text-[clamp(30px,4.6vw,52px)] font-semibold leading-[1.05] [text-shadow:0_0_30px_rgba(255,196,107,.35)]`}>{meta.title}</h1>
          <p className="text-[clamp(13px,1.3vw,15px)] leading-relaxed text-[#B3A58E] [text-shadow:0_1px_8px_rgba(0,0,0,.6)]">{meta.description}</p>
        </div>
      )}

      {/* Floating telemetry HUD over the generative world */}
      <HudWidgets visible={hudOn} />

      {/* Below md the sidebar menu button (fixed, bottom-right, 44px) would cover the bar, so the dock sits above it. */}
      {mounted && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2.5 px-[clamp(10px,2.5vw,28px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] max-md:pb-[calc(env(safe-area-inset-bottom,0px)+72px)]">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => engineRef.current?.replay()} className={BUTTON}>Replay intro</button>
            <button type="button" onClick={() => setHudOn(!hudOn)} aria-pressed={hudOn} className={BUTTON}>{hudOn ? "Hide HUD" : "Show HUD"}</button>
            <button type="button" onClick={toggleBar} aria-pressed={barOn} className={BUTTON}>{barOn ? "Hide bar" : "Show bar"}</button>
            <div className="flex items-center gap-2 rounded-[22px] border border-[rgba(255,196,107,0.35)] bg-[rgba(20,16,26,0.72)] py-[5px] pl-3.5 pr-1.5 backdrop-blur-sm">
              <label htmlFor="mood-world" className="text-xs text-[#B3A58E]">Mood</label>
              <select id="mood-world" value={choice} onChange={(e) => onChoose(e.target.value)}
                className="cursor-pointer rounded-2xl border-0 bg-[#15101c] px-2.5 py-[7px] text-sm text-[#F4ECDD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC46B] max-sm:text-[13px]">
                <option value={AUTO}>Auto (time of day)</option>
                <option value={SURPRISE}>Surprise me</option>
                {GROUPS.map((group) => {
                  const worlds = WORLDS.filter((w) => w.group === group);
                  return worlds.length ? <optgroup key={group} label={group}>{worlds.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}</optgroup> : null;
                })}
              </select>
            </div>
          </div>
          {barOn && <InfoBar />}
        </div>
      )}
    </div>
  );
}
