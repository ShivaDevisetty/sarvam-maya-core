"use client";

import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FastForward, Pause, Play, Rewind, RotateCcw, Volume1, Volume2, VolumeX } from "lucide-react";
import { InfoBar } from "./InfoBar";
import { HudWidgets } from "./HudWidgets";
import type { DashboardPrefs, HomeVideo } from "./prefs";

// Fonts are self-hosted (@fontsource) and used only by the classes below, so the rest of the app keeps its font.
const SERIF = "font-['Cormorant_Garamond',Georgia,serif]";
const SANS = "font-['IBM_Plex_Sans',system-ui,-apple-system,'Segoe_UI',sans-serif]";
const BUTTON = "liquid-glass rounded-[20px] px-3.5 py-2 text-[13px] hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent max-sm:px-3 max-sm:py-1.5 max-sm:text-xs";
const ICON = "hit grid h-8 w-8 place-items-center rounded-full hover:bg-fg/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";
const SKIP = 10; // seconds for the back/forward buttons

// The video and bar choices are saved per user on the server (User.preferences.dashboard), so they follow you
// across laptops. A copy is kept in localStorage; if a save fails (offline), the local copy wins on the next
// visit and is sent again. Sound (on/off, volume) is per device, in localStorage only.
const LOCAL_KEY = "mood.prefs";
const AUDIO_KEY = "home.audio";
type Local = { mood: string; bar: boolean; pending: boolean };
type Audio = { muted: boolean; volume: number };
const read = <T,>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: fine */ } };

async function saveRemote(patch: Partial<DashboardPrefs>) {
  try {
    const r = await fetch("/api/preferences/dashboard", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    return r.ok;
  } catch { return false; }
}

// Home: one of your Files › Videos fills the whole window, behind the sidebar too, looping, with sound when the browser
// allows it (browsers block sound until you've clicked on the site; then the video starts muted and the speaker button
// says so). Reduced motion (the system setting or Settings › Motion) starts it paused.
export function MoodDashboard({ initialPrefs, videos }: { initialPrefs: DashboardPrefs; videos: HomeVideo[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [choice, setChoice] = useState(initialPrefs.mood);
  const [barOn, setBarOn] = useState(initialPrefs.bar);
  const [hudOn, setHudOn] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [audio, setAudio] = useState<Audio>({ muted: false, volume: 0.6 });
  const [soundBlocked, setSoundBlocked] = useState(false); // the browser refused sound; playing muted until a click

  const current = videos.find((v) => v.id === choice) ?? videos[0] ?? null;
  const silent = audio.muted || soundBlocked || audio.volume === 0;

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches || initialPrefs.motion === "reduced");
    const saved = read<Audio>(AUDIO_KEY);
    if (saved && typeof saved.muted === "boolean" && typeof saved.volume === "number") setAudio(saved);
    // An unsent local change (made while offline) wins and is sent now.
    const local = read<Local>(LOCAL_KEY);
    if (local?.pending) {
      setChoice(local.mood);
      setBarOn(local.bar);
      void saveRemote({ mood: local.mood, bar: local.bar }).then((ok) => ok && write(LOCAL_KEY, { ...local, pending: false }));
    }
    setMounted(true);
    // Clicking Home in the sidebar while already here (or the command palette) restarts the video.
    const onReplay = () => { const el = videoRef.current; if (el) { el.currentTime = 0; void el.play().catch(() => {}); } };
    window.addEventListener("mood:replay", onReplay);
    return () => window.removeEventListener("mood:replay", onReplay);
  }, [initialPrefs]);

  // Keep the element's sound in step with the controls.
  useEffect(() => {
    const el = videoRef.current;
    if (el) { el.volume = audio.volume; el.muted = audio.muted || soundBlocked; }
  }, [audio, soundBlocked, current?.id]);

  // Play with sound if the browser allows it, otherwise muted (the speaker button then says "Tap for sound").
  async function playSafe(el: HTMLVideoElement) {
    try { await el.play(); }
    catch {
      if (el.muted) return;
      el.muted = true;
      setSoundBlocked(true);
      await el.play().catch(() => {});
    }
  }

  // Start a freshly loaded video.
  function start(el: HTMLVideoElement) {
    setReady(true);
    el.volume = audio.volume;
    el.muted = audio.muted;
    if (!reduced) void playSafe(el);
  }

  function setSound(next: Audio) {
    setAudio(next);
    setSoundBlocked(false); // this is a click, so the browser now allows sound
    write(AUDIO_KEY, next);
  }

  function persist(mood: string, bar: boolean) {
    write(LOCAL_KEY, { mood, bar, pending: true });
    void saveRemote({ mood, bar }).then((ok) => ok && write(LOCAL_KEY, { mood, bar, pending: false }));
  }

  function choose(id: string) {
    setChoice(id);
    setReady(false);
    setFailed(false);
    persist(id, barOn);
  }

  const el = () => videoRef.current;
  const togglePlay = () => { const v = el(); if (v) { if (v.paused) void playSafe(v); else v.pause(); } };
  const skip = (by: number) => { const v = el(); if (v) v.currentTime = Math.min(Math.max(0, v.currentTime + by), Math.max(0, (v.duration || 0) - 0.1)); };
  const replay = () => { const v = el(); if (v) { v.currentTime = 0; void playSafe(v); } };

  function toggleBar() {
    const next = !barOn;
    setBarOn(next);
    persist(current?.id ?? choice, next);
  }

  const VolumeIcon = silent ? VolumeX : audio.volume < 0.5 ? Volume1 : Volume2;

  return (
    <div className={`${SANS} relative h-[100dvh] w-full overflow-hidden text-[#F4ECDD]`}>
      {/* Fixed to the whole window, so it also runs behind the sidebar (whose glass blurs it). */}
      <div aria-hidden="true" className="fixed inset-0 z-0 bg-[#020308]">
        {mounted && current && (
          <video key={current.id} ref={videoRef} src={`/api/files/${current.id}?inline=1`} loop playsInline preload="auto"
            onLoadedData={(e) => start(e.currentTarget)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}
            className={`h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
        )}
        {/* Soft shade at the bottom so the buttons and the bar stay readable on bright videos. */}
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/50 to-transparent" />
      </div>

      {failed && <p role="alert" className="liquid-glass absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-2xl px-4 py-3 text-center text-sm">This video can&apos;t play in this browser. MP4 (H.264) works everywhere.</p>}
      {!current && (
        <div className="absolute inset-0 z-10 grid place-items-center p-6 text-center">
          <div>
            <h1 className={`${SERIF} text-[clamp(30px,4.6vw,48px)] font-semibold`}>No videos yet</h1>
            <p className="mt-2 text-[#F4ECDD]/80">Upload a video to <Link href="/files?cat=VIDEO" className="font-semibold text-[#FFC46B] underline-offset-4 hover:underline">Files › Videos</Link> and it plays here.</p>
          </div>
        </div>
      )}

      <HudWidgets visible={hudOn} />

      {/* Below md the sidebar menu button (fixed, bottom-right, 44px) would cover the bar, so the dock sits above it. */}
      {mounted && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2.5 px-[clamp(10px,2.5vw,28px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] max-md:pb-[calc(env(safe-area-inset-bottom,0px)+72px)]">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {current && (
              <div role="group" aria-label="Video controls" className="liquid-glass flex items-center gap-0.5 rounded-[22px] px-1.5 py-1">
                <button type="button" className={ICON} onClick={replay} aria-label="Replay from the start" title="Replay from the start"><RotateCcw size={15} /></button>
                <button type="button" className={ICON} onClick={() => skip(-SKIP)} aria-label={`Back ${SKIP} seconds`} title={`Back ${SKIP} s`}><Rewind size={16} /></button>
                <button type="button" className={ICON} onClick={togglePlay} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause" : "Play"}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
                <button type="button" className={ICON} onClick={() => skip(SKIP)} aria-label={`Forward ${SKIP} seconds`} title={`Forward ${SKIP} s`}><FastForward size={16} /></button>
                <span className="mx-1 h-5 w-px bg-fg/15" aria-hidden="true" />
                <button type="button" onClick={() => setSound(silent ? { volume: audio.volume || 0.6, muted: false } : { ...audio, muted: true })} aria-pressed={!silent}
                  aria-label={silent ? "Turn sound on" : "Mute"} title={silent ? "Turn sound on" : "Mute"}
                  className={soundBlocked ? "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium hover:bg-fg/10" : ICON}>
                  <VolumeIcon size={16} />{soundBlocked && "Tap for sound"}
                </button>
                <input type="range" min={0} max={1} step={0.05} value={silent ? 0 : audio.volume} aria-label="Volume"
                  onChange={(e) => { const v = Number(e.target.value); setSound({ volume: v, muted: v === 0 }); }}
                  className="mr-1.5 w-24 cursor-pointer accent-[#ff9500] max-sm:w-16" />
              </div>
            )}
            <button type="button" onClick={() => setHudOn(!hudOn)} aria-pressed={hudOn} className={BUTTON}>{hudOn ? "Hide HUD" : "Show HUD"}</button>
            <button type="button" onClick={toggleBar} aria-pressed={barOn} className={BUTTON}>{barOn ? "Hide bar" : "Show bar"}</button>
            <div className="flex items-center gap-2 liquid-glass rounded-[22px] py-[5px] pl-3.5 pr-1.5">
              <label htmlFor="home-video" className="text-xs text-muted">Video</label>
              <select id="home-video" value={current?.id ?? ""} onChange={(e) => choose(e.target.value)} disabled={!videos.length}
                className="max-w-[min(260px,50vw)] cursor-pointer rounded-2xl border-0 bg-surface-muted px-2.5 py-[7px] text-sm text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:text-[13px]">
                {videos.length ? videos.map((v) => <option key={v.id} value={v.id}>{v.title}</option>) : <option value="">No videos yet</option>}
              </select>
            </div>
          </div>
          {barOn && <InfoBar />}
        </div>
      )}
    </div>
  );
}
