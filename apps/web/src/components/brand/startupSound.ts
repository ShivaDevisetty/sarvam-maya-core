// The startup sound (Ambient rise): a warm swell that opens up as the mark settles, and a shimmer with two high notes for
// the light sweep. It is made with Web Audio, so there is no file to load. `lagMs` is how far the startup screen's
// animation already is, so the sound lines up with it. Browsers only let it play without a click in an installed app;
// anywhere else the audio stays locked and it is dropped silently. The score is written for the first, slower reveal and
// played at PACE, the same factor as the animation in globals.css (.app-splash-*). `stop` (a skipped splash) fades it out
// at once and closes the audio.
const PACE = 0.6;
export async function playStartupSound(lagMs: number, stop?: AbortSignal) {
  if (stop?.aborted) return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  // resume() never settles while the browser blocks sound, so give it a moment and give up
  await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 250))]);
  if (ctx.state !== "running" || stop?.aborted) { void ctx.close().catch(() => {}); return; }

  const now = ctx.currentTime, lag = (lagMs + 250) / 1000;
  const at = (t: number) => now + Math.max(0, t * PACE - lag);
  const hz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

  const out = ctx.createGain(); out.gain.value = 0.55;
  // Everything (dry and reverb) goes through one master level, so a stop can fade it all.
  const master = ctx.createGain(); master.connect(ctx.destination); out.connect(master);
  const close = () => void ctx.close().catch(() => {});
  stop?.addEventListener("abort", () => {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 0.1);
    setTimeout(close, 150);
  }, { once: true });
  // a short room: noise that dies away, used as a reverb
  const len = Math.round(ctx.sampleRate * 2.4), room = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  const verb = ctx.createConvolver(), wet = ctx.createGain(); verb.buffer = room; wet.gain.value = 0.35;
  out.connect(verb); verb.connect(wet); wet.connect(master);

  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.7; lp.connect(out);
  lp.frequency.setValueAtTime(500, at(0)); lp.frequency.linearRampToValueAtTime(900, at(1.65)); lp.frequency.exponentialRampToValueAtTime(3800, at(3.45));

  const pad = (notes: number[], from: number, vol: number) => {
    const t = at(from), end = at(6.2), g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 1.1 * PACE); g.gain.setValueAtTime(vol, end - 1.2 * PACE); g.gain.linearRampToValueAtTime(0, end);
    g.connect(lp);
    for (const n of notes) for (const cents of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = hz(n); o.detune.value = cents;
      o.connect(g); o.start(t); o.stop(end + 0.1);
    }
  };
  const bell = (note: number, from: number, vol: number, length: number) => {
    const t = at(from);
    for (const [m, a] of [[1, 1], [2, 0.28], [3, 0.1], [4.2, 0.05]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz(note) * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + length / m);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + length + 0.1);
    }
  };
  const shimmer = (from: number, length: number, vol: number) => {
    const t = at(from), n = Math.round(ctx.sampleRate * length), noise = ctx.createBuffer(1, n, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; bp.type = "bandpass"; bp.Q.value = 6;
    bp.frequency.setValueAtTime(2500, t); bp.frequency.exponentialRampToValueAtTime(9000, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + length * 0.45); g.gain.linearRampToValueAtTime(0, t + length);
    src.connect(bp); bp.connect(g); g.connect(out); src.start(t);
  };

  pad([48, 55], 0, 0.07);        // first swell
  pad([64], 0.75, 0.05);         // second swell
  pad([67, 71], 1.65, 0.035);    // the swell opens up
  shimmer(3.15, 1.8 * PACE, 0.05); // light sweep
  bell(84, 3.4, 0.07, 2.4); bell(91, 3.7, 0.04, 2.2);
  setTimeout(close, 9000 * PACE);
}
