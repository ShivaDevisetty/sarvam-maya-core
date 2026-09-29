import type { WorldModule } from "../types";
import { R, glowAt, mkStars, shimmer, skyFill, stars, vgrad } from "../paint2d";
import { TAU } from "../threeKit";

// Moon, stars, and waves rolling in that glow bioluminescent cyan as they reach the shore, plus flickering plankton.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const st = mkStars(260, 0.55);
    const plankton = Array.from({ length: Math.round(380 * quality) }, () => ({ x: Math.random(), y: R(0.62, 1), p: R(0, TAU), s: R(0.6, 1.6) }));

    return {
      draw(t) {
        const { g, W, H } = s;
        const hz = H * 0.56, mx = W * 0.72, my = H * 0.18;
        skyFill(s, [[0, "#01030c"], [0.7, "#0a1633"], [1, "#162a52"]], hz);
        stars(s, st, t, 1);
        g.globalCompositeOperation = "lighter"; glowAt(s, mx, my, H * 0.28, "170,195,255", 0.25); g.globalCompositeOperation = "source-over";
        g.fillStyle = "#eef2ff"; g.beginPath(); g.arc(mx, my, H * 0.045, 0, TAU); g.fill();
        g.fillStyle = vgrad(s, [[0, "#0b1a33"], [1, "#020812"]], hz, H); g.fillRect(0, hz, W, H - hz);
        shimmer(s, mx, hz, H * 0.8, "200,215,255", 0.4, t, 0.5);
        g.globalCompositeOperation = "lighter";
        for (const p of plankton) { const a = Math.pow(Math.max(0, Math.sin(t * p.s + p.p)), 4); if (a < 0.05) continue; g.fillStyle = `rgba(80,240,255,${a * 0.8})`; g.fillRect(p.x * W, p.y * H, 1.6, 1.6); }
        for (let i = 0; i < 6; i++) {
          const k = (t * 0.07 + i / 6) % 1, y = hz + Math.pow(k, 1.8) * (H - hz) * 0.98, b = Math.pow(k, 2.2);
          g.strokeStyle = `rgba(80,240,255,${0.08 + 0.7 * b})`; g.lineWidth = 1 + 3 * b; g.beginPath();
          for (let x = 0; x <= W + 10; x += 10) { const yy = y + Math.sin(x * 0.012 + i * 2 + t * 0.6) * 6 * (1 + k * 2); if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
          g.stroke();
          for (let n = 0; n < 60 * b; n++) { const x = Math.random() * W; glowAt(s, x, y + Math.sin(x * 0.012 + i * 2 + t * 0.6) * 6 * (1 + k * 2), 6 + b * 10, "90,245,255", 0.35 * b); }
        }
        g.globalCompositeOperation = "source-over";
      },
    };
  },
};

export default world;
