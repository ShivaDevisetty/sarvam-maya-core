import type { WorldModule } from "../types";
import { R, mkStars, skyFill, stars, vgrad, whale, type Surface } from "../paint2d";
import { lerp } from "../threeKit";

// Green, violet and cyan aurora curtains mirrored in the sea, stars, and a whale breaching every ~16 s
// with a splash, then its tail fluke.
function curtainStrip(c: string) {
  const cv = document.createElement("canvas");
  cv.width = 4; cv.height = 256;
  const x = cv.getContext("2d")!;
  const gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.7, `rgba(${c},.55)`); gr.addColorStop(1, `rgba(${c},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  return cv;
}

const world: WorldModule = {
  kind: "2d",
  create({ s }) {
    const st = mkStars(300, 0.6);
    const strips = ["60,255,170", "150,110,255", "60,220,255"].map(curtainStrip);
    let splash: { x: number; y: number; vx: number; vy: number; l: number }[] = [];
    let splashed = -1;

    const aurora = (sf: Surface, t: number, a: number) => {
      const { g, W, H } = sf;
      g.globalCompositeOperation = "lighter";
      for (let b = 0; b < 3; b++) for (let x = 0; x < W; x += 3) {
        const y0 = H * (0.16 + b * 0.06) + Math.sin(x * 0.004 + t * 0.25 + b) * H * 0.05 + Math.sin(x * 0.012 - t * 0.4 + b * 2) * H * 0.02;
        const h = H * (0.2 + 0.08 * Math.sin(x * 0.006 + t * 0.35 + b)), I = 0.5 + 0.5 * Math.sin(x * 0.01 + t * 0.6 + b * 1.7);
        g.globalAlpha = I * a * (b === 1 ? 0.7 : 1);
        g.drawImage(strips[b], x, y0 - h, 3, h);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    };

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hz = H * 0.62, S = Math.min(W, H) / 420;
        skyFill(s, [[0, "#010510"], [1, "#062530"]], hz);
        stars(s, st, t, 0.9);
        aurora(s, t, 1);
        const p = (t % 16) / 16;
        if (p < 0.3) {
          const u = p / 0.3, x = W * lerp(0.28, 0.52, u), y = hz + H * 0.1 - Math.sin(u * Math.PI) * H * 0.2;
          const dy = -Math.cos(u * Math.PI) * Math.PI * H * 0.2, dx = W * 0.24;
          whale(s, x, y, S, Math.atan2(dy, dx), "#0a1620");
          const cycle = Math.floor(t / 16);
          if (u > 0.82 && splashed !== cycle) { splashed = cycle; for (let i = 0; i < 90; i++) splash.push({ x: W * 0.5, y: hz, vx: R(-1, 1) * 60, vy: -R(40, 160), l: 1 }); }
        }
        if (p > 0.55 && p < 0.8) {
          const u = (p - 0.55) / 0.25, h = Math.sin(u * Math.PI) * H * 0.07;
          g.save(); g.translate(W * 0.74, hz - h + H * 0.02); g.fillStyle = "#0a1620"; g.beginPath();
          g.moveTo(-4 * S, 40 * S); g.lineTo(-3 * S, 0); g.quadraticCurveTo(-30 * S, -8 * S, -44 * S, -4 * S); g.quadraticCurveTo(-20 * S, 4 * S, 0, 6 * S);
          g.quadraticCurveTo(20 * S, 4 * S, 44 * S, -4 * S); g.quadraticCurveTo(30 * S, -8 * S, 3 * S, 0); g.lineTo(4 * S, 40 * S); g.fill(); g.restore();
        }
        g.fillStyle = vgrad(s, [[0, "rgba(3,14,24,.97)"], [1, "#01040a"]], hz, H); g.fillRect(0, hz, W, H - hz);
        // mirrored aurora in the sea
        g.save(); g.beginPath(); g.rect(0, hz, W, H - hz); g.clip(); g.translate(0, 2 * hz); g.scale(1, -1); aurora(s, t, 0.28); g.restore();
        g.strokeStyle = "rgba(120,255,210,.12)";
        for (let i = 0; i < 14; i++) { const y = hz + 4 + Math.pow(i / 14, 1.6) * (H - hz); g.beginPath(); g.moveTo(0, y + Math.sin(t + i) * 2); g.lineTo(W, y + Math.sin(t * 1.2 + i) * 2); g.stroke(); }
        g.fillStyle = "rgba(220,255,245,.8)";
        splash = splash.filter((d) => { d.vy += 220 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.l -= dt * 0.8; if (d.l <= 0 || d.y > hz + 4) return false; g.fillRect(d.x, d.y, 2, 2); return true; });
      },
    };
  },
};

export default world;
