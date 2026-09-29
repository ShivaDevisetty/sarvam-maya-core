import type { WorldModule } from "../types";
import { R, birds, clouds, fish, glowAt, mkBirds, mkClouds, shimmer, skyFill, vgrad } from "../paint2d";
import { TAU, ease } from "../threeKit";

// A sun slowly setting with reflection shimmer, and a split view with an underwater section showing
// light rays, schools of fish and bubbles.
const FISH_COLOURS = ["#ff8a3d", "#ffd166", "#4cc9f0", "#f78fb3", "#ffb3c6"];

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const cl = mkClouds(6, 0.06, 0.28), bd = mkBirds(5);
    const fishes = Array.from({ length: Math.round(46 * Math.max(0.5, quality)) }, (_, i) => ({ x: Math.random(), y: R(0.7, 0.96), v: R(0.02, 0.05) * (i % 5 ? 1 : -1), s: R(0.6, 1.3), c: FISH_COLOURS[i % 5], p: R(0, TAU) }));
    const bubbles = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), v: R(0.02, 0.06), r: R(1, 3) }));

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hz = H * 0.42, wl = H * 0.62, sx = W * 0.5, sy = hz - H * 0.07 + ease(t / 25) * H * 0.06;
        skyFill(s, [[0, "#2a1f4d"], [0.45, "#b04e6e"], [0.8, "#f28a4f"], [1, "#ffc47a"]], hz);
        g.globalCompositeOperation = "lighter"; glowAt(s, sx, sy, Math.max(W, H) * 0.4, "255,150,80", 0.35); g.globalCompositeOperation = "source-over";
        g.save(); g.beginPath(); g.rect(0, 0, W, hz); g.clip(); g.fillStyle = "#ffe2b0"; g.beginPath(); g.arc(sx, sy, H * 0.06, 0, TAU); g.fill(); g.restore();
        clouds(s, cl, t, "255,170,150", 0.2);
        birds(s, bd, t, "rgba(40,20,40,.8)", 5);
        g.fillStyle = vgrad(s, [[0, "#7a3f5c"], [1, "#1c2a4a"]], hz, wl); g.fillRect(0, hz, W, wl - hz);
        shimmer(s, sx, hz, wl, "255,190,120", 0.55, t, 0.9);
        // water line and the underwater section
        g.fillStyle = vgrad(s, [[0, "#1f6f8b"], [1, "#062033"]], wl, H);
        g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, wl + Math.sin(x * 0.02 + t * 1.5) * 5); g.lineTo(W, H); g.fill();
        g.globalCompositeOperation = "lighter";
        for (let i = 0; i < 7; i++) { const x = W * (0.05 + i * 0.15) + Math.sin(t * 0.3 + i) * 30; g.fillStyle = "rgba(255,210,150,.045)"; g.beginPath(); g.moveTo(x, wl); g.lineTo(x + 70, wl); g.lineTo(x + 190, H); g.lineTo(x + 50, H); g.fill(); }
        g.globalCompositeOperation = "source-over";
        const fs = Math.min(W, H) / 80;
        for (const f of fishes) { f.x += f.v * dt; if (f.x > 1.1) f.x = -0.1; if (f.x < -0.1) f.x = 1.1; fish(s, f.x * W, f.y * H + Math.sin(t * 1.2 + f.p) * 8, f.s * fs, f.v > 0 ? 1 : -1, f.c, t + f.p); }
        g.strokeStyle = "rgba(200,240,255,.5)";
        for (const b of bubbles) { b.y -= b.v * dt; if (b.y < 0) b.y = 1; const y = wl + b.y * (H - wl); g.beginPath(); g.arc(b.x * W + Math.sin(t * 2 + b.x * 9) * 4, y, b.r, 0, TAU); g.stroke(); }
      },
    };
  },
};

export default world;
