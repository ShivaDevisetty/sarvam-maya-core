import type { WorldModule } from "../types";
import { R, deer, forestOn, glowAt, mkForest, mkRidge, ridge, skyFill } from "../paint2d";
import { TAU } from "../threeKit";

// Four pine layers with drifting fog, rain streaks, puddle ripples, occasional distant lightning,
// and a deer that lowers and raises its head.
const COLS = ["#3a4c50", "#2a3a3e", "#1a282b", "#0d181a"], BASES = [0.56, 0.66, 0.76, 0.88], SCALE = [0.07, 0.1, 0.14, 0.2];

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const rain = Array.from({ length: Math.round(650 * quality) }, () => ({ x: Math.random(), y: Math.random(), v: R(0.8, 1.3), l: R(10, 22) }));
    const layers = [0, 1, 2, 3].map((i) => ({ f: mkRidge(4), t: mkForest(70 + i * 10, 0.8, 1.2) }));
    let ripples: { x: number; y: number; r: number }[] = [];
    let nextFlash = 4, flash = 0;

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        if (t > nextFlash) { flash = 1; nextFlash = t + R(7, 12); }
        flash *= Math.pow(0.02, dt);
        skyFill(s, [[0, "#18252b"], [0.6, "#34454a"], [1, "#4a5a5c"]]);
        if (flash > 0.05) { g.fillStyle = `rgba(210,230,255,${flash * 0.45})`; g.fillRect(0, 0, W, H * 0.7); }
        layers.forEach((l, i) => {
          ridge(s, l.f, H * BASES[i], H * 0.03, COLS[i]);
          forestOn(s, l.t, l.f, H * BASES[i], H * 0.03, H * SCALE[i], COLS[i]);
          if (i < 3) for (let k = 0; k < 8; k++) { const x = (((k / 8 + t * 0.008 * (i + 1)) % 1.2) - 0.1) * W; glowAt(s, x, H * (BASES[i] + 0.02), W * 0.18, "170,190,190", 0.22); }
        });
        const head = Math.max(0, Math.min(1, (Math.sin(t * 0.35) - 0.1) * 2));
        deer(s, W * 0.7, H * 0.9, Math.min(W, H) / 520, head, "#050c0d");
        g.fillStyle = "#050c0d"; g.fillRect(0, H * 0.94, W, H * 0.06);

        if (Math.random() < 0.5) ripples.push({ x: Math.random() * W, y: R(H * 0.95, H), r: 0 });
        g.strokeStyle = "rgba(170,200,205,.35)"; g.lineWidth = 1;
        ripples = ripples.filter((r) => { r.r += dt * 22; if (r.r > 18) return false; g.globalAlpha = 1 - r.r / 18; g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, TAU); g.stroke(); return true; });
        g.globalAlpha = 1;

        g.strokeStyle = "rgba(190,212,218,.35)"; g.lineWidth = 1; g.beginPath();
        for (const d of rain) { d.y += d.v * dt * 1.3; if (d.y > 1) { d.y = 0; d.x = Math.random(); } const x = d.x * W, y = d.y * H; g.moveTo(x, y); g.lineTo(x - 3, y - d.l); }
        g.stroke();
      },
    };
  },
};

export default world;
