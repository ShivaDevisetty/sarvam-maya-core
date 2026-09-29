import type { WorldModule } from "../types";
import { R, birds, diya, glowAt, mkBirds, rays, skyFill, temple, vgrad } from "../paint2d";
import { TAU, ease, lerp } from "../threeKit";

// A gopuram silhouette against the sunrise with side shrines, a waving saffron flag, its reflection in the
// temple tank, a row of flickering diyas and curling incense smoke. Architecture and light only, no figures.
const world: WorldModule = {
  kind: "2d",
  create({ s }) {
    const bd = mkBirds(6);
    let smoke: { x: number; y: number; l: number; r: number; o: number }[] = [];

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const p = ease(t / 10), x = W * 0.5, b = H * 0.7, S = Math.min(W * 0.95, H * 1.05);
        skyFill(s, [[0, "#2b1d44"], [0.45, "#a0506a"], [0.72, "#f08c4a"], [0.9, "#ffc56b"]]);
        const sy = lerp(b, H * 0.24, p);
        g.globalCompositeOperation = "lighter";
        glowAt(s, x, sy, Math.max(W, H) * 0.5, "255,170,90", 0.4); glowAt(s, x, sy, H * 0.07, "255,245,215", 1);
        g.globalCompositeOperation = "source-over";
        rays(s, x, sy, 16, "255,210,150", 0.03, t);
        birds(s, bd, t, "rgba(50,20,30,.8)");
        const top = temple(s, x, b, S, "#2a1420");
        // saffron flag on the tower
        g.strokeStyle = "#2a1420"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, top + S * 0.05); g.lineTo(x, top - S * 0.03); g.stroke();
        const wave = Math.sin(t * 3) * S * 0.006;
        g.fillStyle = "#ff8c1a"; g.beginPath(); g.moveTo(x, top - S * 0.03); g.quadraticCurveTo(x + S * 0.02, top - S * 0.025 + wave, x + S * 0.045, top - S * 0.018 + wave); g.lineTo(x, top); g.fill();
        // temple tank with the reflection
        const tb = H * 0.86;
        g.fillStyle = vgrad(s, [[0, "#5a2a30"], [1, "#1a0c14"]], b, tb); g.fillRect(0, b, W, tb - b);
        g.save(); g.beginPath(); g.rect(0, b, W, tb - b); g.clip(); g.translate(0, 2 * b); g.scale(1, -1); g.globalAlpha = 0.35;
        g.globalCompositeOperation = "lighter"; glowAt(s, x, sy, H * 0.25, "255,170,90", 0.6); g.globalCompositeOperation = "source-over";
        temple(s, x, b, S, "#140810"); g.restore(); g.globalAlpha = 1;
        g.strokeStyle = "rgba(255,190,130,.15)";
        for (let i = 0; i < 10; i++) { const y = b + 6 + (i * (tb - b)) / 10; g.beginPath(); g.moveTo(x - W * 0.3 + Math.sin(t + i) * 15, y); g.lineTo(x + W * 0.3 + Math.sin(t * 1.2 + i) * 15, y); g.stroke(); }
        g.fillStyle = "#140a10"; g.fillRect(0, tb, W, H - tb);
        const n = W < 700 ? 7 : 11, ds = Math.min(W, H) / 90;
        for (let i = 0; i < n; i++) diya(s, W * (0.08 + (i * 0.84) / (n - 1)), H * 0.93, ds, t, i * 1.7);
        // incense sticks and smoke
        for (const [sx, sy2] of [[0.27, 0.92], [0.73, 0.92]]) {
          g.fillStyle = "#3a2018"; g.fillRect(W * sx - 1, H * sy2 - 18, 2, 18);
          if (Math.random() < 0.7) smoke.push({ x: W * sx, y: H * sy2 - 18, l: 1, r: 2, o: R(0, TAU) });
        }
        smoke = smoke.filter((m) => { m.y -= dt * 28; m.l -= dt * 0.22; m.r += dt * 4; m.x += Math.sin(t * 1.5 + m.y * 0.03 + m.o) * 0.5; if (m.l <= 0) return false; glowAt(s, m.x, m.y, m.r * 2, "230,220,215", m.l * 0.14); return true; });
      },
    };
  },
};

export default world;
