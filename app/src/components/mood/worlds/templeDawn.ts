import type { WorldModule } from "../types";
import {
  R,
  diya,
  drawSoaringFlock,
  glowAt,
  mkSoaringFlock,
  rays,
  skyFill,
  temple,
  vgrad,
} from "../paint2d";
import { TAU, ease, lerp } from "../threeKit";

// Lifelike Temple at Dawn: sacred gopuram silhouette against radiant dawn sky,
// waving saffron dhwaja flag, authentic curling incense eddy plumes,
// flickering oil diya lamps with breathing light halos, and a serene temple tank reflection.
const world: WorldModule = {
  kind: "2d",
  create({ s }) {
    const flock = mkSoaringFlock(5);
    let smokePlumes: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      radius: number;
      curlFreq: number;
      phase: number;
    }[] = [];

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const p = ease(t / 11);
        const x = W * 0.5;
        const b = H * 0.7;
        const S = Math.min(W * 0.95, H * 1.05);

        skyFill(s, [
          [0, "#221438"],
          [0.42, "#8a3c5a"],
          [0.72, "#e6793c"],
          [0.9, "#ffb858"],
          [1, "#ffe2a2"],
        ]);

        const sy = lerp(b, H * 0.23, p);

        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, x, sy, Math.max(W, H) * 0.52, "255, 160, 80", 0.42);
        glowAt(s, x, sy, H * 0.12, "255, 230, 160", 0.85);
        glowAt(s, x, sy, H * 0.05, "255, 255, 240", 1.0);
        g.restore();

        rays(s, x, sy, 18, "255, 210, 145", 0.035, t);
        drawSoaringFlock(s, flock, t, "rgba(42, 18, 28, 0.88)");

        const top = temple(s, x, b, S, "#220e1a");

        g.strokeStyle = "#220e1a";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, top + S * 0.05);
        g.lineTo(x, top - S * 0.035);
        g.stroke();

        const flagWave1 = Math.sin(t * 3.5) * S * 0.007;
        const flagWave2 = Math.cos(t * 5.2) * S * 0.005;
        g.fillStyle = "#ff7a00";
        g.beginPath();
        g.moveTo(x, top - S * 0.035);
        g.bezierCurveTo(
          x + S * 0.02,
          top - S * 0.03 + flagWave1,
          x + S * 0.035,
          top - S * 0.02 + flagWave2,
          x + S * 0.052,
          top - S * 0.015 + flagWave1
        );
        g.lineTo(x, top - S * 0.002);
        g.closePath();
        g.fill();

        const tb = H * 0.86;
        g.fillStyle = vgrad(
          s,
          [
            [0, "#4a1e28"],
            [0.5, "#220e18"],
            [1, "#10060d"],
          ],
          b,
          tb
        );
        g.fillRect(0, b, W, tb - b);

        g.save();
        g.beginPath();
        g.rect(0, b, W, tb - b);
        g.clip();
        g.translate(0, 2 * b);
        g.scale(1, -1);
        g.globalAlpha = 0.38;

        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, x, sy, H * 0.28, "255, 160, 80", 0.55);
        g.restore();

        temple(s, x, b, S, "#10050d");
        g.restore();

        g.save();
        g.strokeStyle = "rgba(255, 180, 120, 0.16)";
        g.lineWidth = 1.1;
        for (let i = 0; i < 11; i++) {
          const y = b + 5 + (i * (tb - b - 6)) / 11;
          const rw = W * (0.28 + 0.1 * Math.sin(t + i));
          g.beginPath();
          g.moveTo(x - rw + Math.sin(t * 1.1 + i) * 18, y);
          g.lineTo(x + rw + Math.sin(t * 1.3 + i) * 18, y);
          g.stroke();
        }
        g.restore();

        g.fillStyle = "#10070e";
        g.fillRect(0, tb, W, H - tb);
        g.fillStyle = "#1b0d18";
        g.fillRect(0, tb, W, 4);

        const diyaCount = W < 700 ? 7 : 11;
        const diyaSize = Math.min(W, H) / 88;
        for (let i = 0; i < diyaCount; i++) {
          const dx = W * (0.08 + (i * 0.84) / (diyaCount - 1));
          diya(s, dx, H * 0.935, diyaSize, t, i * 1.8);
        }

        for (const [sx, sy2] of [
          [0.26, 0.925],
          [0.74, 0.925],
        ]) {
          const ix = W * sx;
          const iy = H * sy2;
          g.fillStyle = "#2c1610";
          g.fillRect(ix - 1.5, iy - 20, 3, 20);

          g.save();
          g.globalCompositeOperation = "lighter";
          glowAt(s, ix, iy - 20, 4, "255, 100, 30", 0.7);
          g.restore();

          if (Math.random() < 0.65) {
            smokePlumes.push({
              x: ix,
              y: iy - 20,
              vx: R(-1.5, 1.5),
              vy: -R(22, 38),
              life: 1,
              radius: R(2.5, 4.5),
              curlFreq: R(1.8, 3.2),
              phase: R(0, TAU),
            });
          }
        }

        g.save();
        smokePlumes = smokePlumes.filter((m) => {
          m.life -= dt * 0.22;
          m.radius += dt * 5.5;
          m.vy *= 0.98;
          m.y += m.vy * dt;
          m.x += (Math.sin(t * m.curlFreq + m.y * 0.04 + m.phase) * 18 + m.vx) * dt;

          if (m.life <= 0 || m.y < H * 0.2) return false;

          glowAt(s, m.x, m.y, m.radius * 2.2, "240, 225, 215", m.life * 0.16);
          return true;
        });
        g.restore();
      },
    };
  },
};

export default world;
