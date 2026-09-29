import type { WorldModule } from "../types";
import { R, forestOn, glowAt, mkForest, mkRidge, mkStars, ridge, shimmer, skyFill, stars, vgrad } from "../paint2d";
import { TAU } from "../threeKit";

// Twilight sky, a crescent moon, a still lake, forest framing both sides and about 140 blinking fireflies.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const st = mkStars(160, 0.5), f = mkRidge(4);
    const back = mkForest(90, 0.7, 1.1), front = mkForest(34, 1, 1.6, (x) => x < 0.26 || x > 0.74);
    const flies = Array.from({ length: Math.round(140 * Math.max(0.5, quality)) }, () => ({ x: Math.random(), y: R(0.5, 0.95), p: R(0, TAU), q: R(0.5, 1.5), b: R(0, TAU) }));

    return {
      draw(t) {
        const { g, W, H } = s;
        const hz = H * 0.64;
        skyFill(s, [[0, "#120f33"], [0.5, "#43285f"], [0.8, "#b0506a"], [1, "#f08a5d"]], hz);
        stars(s, st, t, Math.min(1, t / 6) * 0.8);
        const mx = W * 0.24, my = H * 0.18, r = H * 0.05;
        g.globalCompositeOperation = "lighter"; glowAt(s, mx, my, r * 5, "255,240,210", 0.2); g.globalCompositeOperation = "source-over";
        // crescent: a half disc plus a half ellipse carved the other way
        g.fillStyle = "#fff3d9"; g.beginPath(); g.arc(mx, my, r, Math.PI / 2, Math.PI * 1.5, false); g.ellipse(mx, my, r * 0.45, r, 0, Math.PI * 1.5, Math.PI / 2, true); g.fill();
        ridge(s, f, hz, H * 0.03, "#1e1433"); forestOn(s, back, f, hz, H * 0.03, H * 0.08, "#1e1433");
        g.fillStyle = vgrad(s, [[0, "#6a3a5e"], [0.5, "#2c1e48"], [1, "#120d28"]], hz, H * 0.86); g.fillRect(0, hz, W, H * 0.86 - hz);
        shimmer(s, mx, hz, H * 0.84, "255,235,200", 0.25, t, 0.3);
        g.strokeStyle = "rgba(255,210,200,.12)";
        for (let i = 0; i < 8; i++) { const y = hz + 8 + i * ((H * 0.2) / 8); g.beginPath(); g.moveTo(W * 0.3 + Math.sin(t + i) * 20, y); g.lineTo(W * 0.7 + Math.sin(t * 1.3 + i) * 20, y); g.stroke(); }
        ridge(s, null, H * 0.87, 0, "#0b0716"); forestOn(s, front, null, H * 0.88, 0, H * 0.26, "#0b0716");
        g.globalCompositeOperation = "lighter";
        for (const fl of flies) {
          const x = (fl.x + Math.sin(t * 0.3 * fl.q + fl.p) * 0.03) * W, y = (fl.y + Math.cos(t * 0.25 * fl.q + fl.b) * 0.03) * H;
          const a = Math.pow(Math.max(0, Math.sin(t * fl.q * 1.5 + fl.p)), 3);
          if (a < 0.03) continue;
          glowAt(s, x, y, 12, "220,255,120", a * 0.7);
          g.fillStyle = `rgba(255,255,200,${a})`; g.fillRect(x - 1, y - 1, 2, 2);
        }
        g.globalCompositeOperation = "source-over";
      },
    };
  },
};

export default world;
