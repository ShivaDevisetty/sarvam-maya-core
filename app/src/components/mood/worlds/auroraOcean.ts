import type { WorldModule } from "../types";
import {
  R,
  drawSpectralStars,
  mkOceanSwell,
  mkSpectralStars,
  oceanWaterLayer,
  skyFill,
  whale,
  type Surface,
} from "../paint2d";
import { lerp } from "../threeKit";

// Lifelike Aurora Ocean: fluidly folding curtains of Aurora Borealis with geomagnetic
// rayed drapery, multi-spectral starry polar sky, fluid ocean swells mirroring the lights,
// and a humpback whale breaching with realistic ballistic hydraulics and splash cascade.
function makeCurtainTexture(colorRGB: string) {
  const cv = document.createElement("canvas");
  cv.width = 8;
  cv.height = 320;
  const ctx = cv.getContext("2d")!;
  const gr = ctx.createLinearGradient(0, 0, 0, 320);
  gr.addColorStop(0, `rgba(${colorRGB}, 0)`);
  gr.addColorStop(0.3, `rgba(${colorRGB}, 0.22)`);
  gr.addColorStop(0.68, `rgba(${colorRGB}, 0.65)`);
  gr.addColorStop(0.9, `rgba(${colorRGB}, 0.4)`);
  gr.addColorStop(1, `rgba(${colorRGB}, 0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 8, 320);
  return cv;
}

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const stars = mkSpectralStars(Math.round(320 * quality), 0.58);
    const swell = mkOceanSwell(6);

    const auroraStrips = [
      makeCurtainTexture("64, 255, 170"),
      makeCurtainTexture("165, 110, 255"),
      makeCurtainTexture("55, 230, 255"),
    ];

    let splashDroplets: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    let lastBreachCycle = -1;

    const renderAurora = (sf: Surface, t: number, globalAlpha: number) => {
      const { g, W, H } = sf;
      g.save();
      g.globalCompositeOperation = "lighter";

      const step = 4;
      for (let b = 0; b < 3; b++) {
        const strip = auroraStrips[b];
        const bandOffset = b * 0.07;
        const speed = 0.22 + b * 0.08;

        for (let x = 0; x < W; x += step) {
          const u = x / W;
          const foldPhase = u * 7.5 + t * speed + b * 1.8;
          const yBase =
            H * (0.14 + bandOffset) +
            Math.sin(foldPhase) * H * 0.065 +
            Math.sin(u * 14 - t * 0.35 + b * 3) * H * 0.025;

          const curtainH = H * (0.24 + 0.09 * Math.sin(u * 9 + t * 0.4 + b));
          const rayIntensity =
            0.45 +
            0.35 * Math.sin(u * 32 + t * 0.75 + b * 2) +
            0.2 * Math.cos(u * 64 - t * 1.2);

          const alpha = rayIntensity * globalAlpha * (b === 1 ? 0.75 : 1);
          if (alpha > 0.04) {
            g.globalAlpha = Math.min(1, alpha);
            g.drawImage(strip, x, yBase - curtainH, step + 1, curtainH);
          }
        }
      }

      g.restore();
    };

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hz = H * 0.62;
        const S = Math.min(W, H) / 410;

        skyFill(
          s,
          [
            [0, "#01040d"],
            [0.6, "#041525"],
            [1, "#072432"],
          ],
          hz
        );

        drawSpectralStars(s, stars, t, 0.92);
        renderAurora(s, t, 1.0);

        const breachPeriod = 16;
        const cycleProgress = (t % breachPeriod) / breachPeriod;
        const currentCycle = Math.floor(t / breachPeriod);

        if (cycleProgress < 0.32) {
          const u = cycleProgress / 0.32;
          const breachX = W * lerp(0.26, 0.54, u);
          const breachY = hz + H * 0.08 - Math.sin(u * Math.PI) * H * 0.22;
          const dy = -Math.cos(u * Math.PI) * Math.PI * H * 0.22;
          const dx = W * 0.28;
          const pitchAngle = Math.atan2(dy, dx);

          whale(s, breachX, breachY, S, pitchAngle, "#08141d");

          if (u > 0.8 && lastBreachCycle !== currentCycle) {
            lastBreachCycle = currentCycle;
            for (let i = 0; i < 110; i++) {
              splashDroplets.push({
                x: W * 0.52 + R(-18, 18),
                y: hz,
                vx: R(-75, 75),
                vy: -R(60, 210),
                life: 1,
              });
            }
          }
        }

        if (cycleProgress > 0.54 && cycleProgress < 0.78) {
          const u = (cycleProgress - 0.54) / 0.24;
          const flukeY = Math.sin(u * Math.PI) * H * 0.08;
          g.save();
          g.translate(W * 0.76, hz - flukeY + H * 0.02);
          g.fillStyle = "#08141d";
          g.beginPath();
          g.moveTo(-4 * S, 42 * S);
          g.lineTo(-3 * S, 0);
          g.quadraticCurveTo(-32 * S, -9 * S, -46 * S, -5 * S);
          g.quadraticCurveTo(-22 * S, 4 * S, 0, 7 * S);
          g.quadraticCurveTo(22 * S, 4 * S, 46 * S, -5 * S);
          g.quadraticCurveTo(32 * S, -9 * S, 3 * S, 0);
          g.lineTo(4 * S, 42 * S);
          g.closePath();
          g.fill();
          g.restore();
        }

        oceanWaterLayer(
          s,
          swell,
          hz,
          H,
          t,
          [
            [0, "rgba(4, 16, 26, 0.98)"],
            [0.4, "#020b14"],
            [1, "#010409"],
          ],
          "rgba(100, 255, 200, 0.2)"
        );

        g.save();
        g.beginPath();
        g.rect(0, hz, W, H - hz);
        g.clip();
        g.translate(0, 2 * hz);
        g.scale(1, -1);
        renderAurora(s, t, 0.32);
        g.restore();

        g.save();
        g.strokeStyle = "rgba(100, 255, 210, 0.16)";
        g.lineWidth = 1.2;
        for (let i = 0; i < 12; i++) {
          const y = hz + 4 + Math.pow(i / 12, 1.5) * (H - hz);
          g.beginPath();
          g.moveTo(0, y + Math.sin(t * 1.2 + i) * 2.5);
          g.lineTo(W, y + Math.sin(t * 1.5 + i) * 2.5);
          g.stroke();
        }
        g.restore();

        g.save();
        g.fillStyle = "rgba(220, 255, 245, 0.85)";
        splashDroplets = splashDroplets.filter((d) => {
          d.vy += 260 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.life -= dt * 0.9;
          if (d.life <= 0 || d.y > hz + 6) return false;
          g.globalAlpha = Math.max(0, d.life);
          g.fillRect(d.x, d.y, 2.2, 2.2);
          return true;
        });
        g.restore();
      },
    };
  },
};

export default world;
