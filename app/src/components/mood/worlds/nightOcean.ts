import type { WorldModule } from "../types";
import {
  R,
  drawSpectralStars,
  glowAt,
  mkOceanSwell,
  mkSpectralStars,
  oceanWaterLayer,
  realisticGlitterPath,
  skyFill,
  vgrad,
} from "../paint2d";
import { TAU } from "../threeKit";

// Lifelike Night Ocean: rolling midnight ocean swell, specular moonlight wave-slope track,
// astronomically-grounded twinkling starfield with occasional shooting star, and true
// bioluminescent dinoflagellate breakers that ignite with electric cyan froth.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const stars = mkSpectralStars(Math.round(280 * quality), 0.54);
    const swell = mkOceanSwell(7);
    const plankton = Array.from(
      { length: Math.round(360 * quality) },
      () => ({
        x: Math.random(),
        y: R(0.58, 0.98),
        p: R(0, TAU),
        speed: R(0.8, 2.2),
        brightness: R(0.5, 1.2),
      })
    );

    let meteor: { x: number; y: number; vx: number; vy: number; len: number; life: number } | null = null;
    let nextMeteor = R(4, 9);

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hz = H * 0.54;
        const mx = W * 0.74;
        const my = H * 0.17;

        skyFill(
          s,
          [
            [0, "#01030a"],
            [0.55, "#060d22"],
            [0.85, "#0e1a38"],
            [1, "#182a52"],
          ],
          hz
        );

        g.save();
        g.globalCompositeOperation = "lighter";
        const mwGrad = g.createLinearGradient(0, 0, W, hz);
        mwGrad.addColorStop(0.2, "rgba(80, 110, 180, 0)");
        mwGrad.addColorStop(0.5, "rgba(90, 130, 210, 0.045)");
        mwGrad.addColorStop(0.8, "rgba(80, 110, 180, 0)");
        g.fillStyle = mwGrad;
        g.fillRect(0, 0, W, hz);
        g.restore();

        drawSpectralStars(s, stars, t, 0.95);

        if (t > nextMeteor && !meteor) {
          meteor = {
            x: R(W * 0.2, W * 0.8),
            y: R(H * 0.05, H * 0.22),
            vx: -R(350, 600),
            vy: R(180, 320),
            len: R(45, 90),
            life: 1,
          };
          nextMeteor = t + R(8, 16);
        }
        if (meteor) {
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          meteor.life -= dt * 2.2;
          if (meteor.life <= 0) {
            meteor = null;
          } else {
            g.save();
            g.globalCompositeOperation = "lighter";
            g.strokeStyle = `rgba(220, 240, 255, ${meteor.life * 0.8})`;
            g.lineWidth = 1.4;
            g.beginPath();
            g.moveTo(meteor.x, meteor.y);
            const speedMag = Math.hypot(meteor.vx, meteor.vy) || 1;
            g.lineTo(
              meteor.x - (meteor.vx / speedMag) * meteor.len,
              meteor.y - (meteor.vy / speedMag) * meteor.len
            );
            g.stroke();
            g.restore();
          }
        }

        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, mx, my, H * 0.32, "160, 195, 255", 0.24);
        glowAt(s, mx, my, H * 0.09, "210, 230, 255", 0.65);
        g.restore();

        g.fillStyle = "#eef3ff";
        g.beginPath();
        g.arc(mx, my, H * 0.042, 0, TAU);
        g.fill();

        oceanWaterLayer(
          s,
          swell,
          hz,
          H,
          t,
          [
            [0, "#091428"],
            [0.35, "#040c1a"],
            [1, "#01040a"],
          ],
          "rgba(60, 230, 255, 0.25)"
        );

        realisticGlitterPath(
          s,
          swell,
          mx,
          my,
          hz,
          H,
          "190, 220, 255",
          0.52,
          t
        );

        g.save();
        g.globalCompositeOperation = "lighter";

        for (const p of plankton) {
          const a = Math.pow(Math.max(0, Math.sin(t * p.speed + p.p)), 4);
          if (a < 0.08) continue;
          const px = p.x * W;
          const py = p.y * H;
          g.fillStyle = `rgba(40, 240, 255, ${a * 0.85 * p.brightness})`;
          g.fillRect(px, py, 1.8, 1.8);
          if (a > 0.6) {
            glowAt(s, px, py, 6, "50, 245, 255", a * 0.3);
          }
        }

        const waveCount = 5;
        for (let i = 0; i < waveCount; i++) {
          const k = ((t * 0.065 + i / waveCount) % 1);
          const yBase = hz + Math.pow(k, 1.6) * (H - hz) * 0.95;
          const breakerPower = Math.pow(k, 2.5);
          const waveAmp = (4 + k * 14) * (1 + 0.2 * Math.sin(t * 1.5 + i));

          g.strokeStyle = `rgba(30, 240, 255, ${0.12 + 0.8 * breakerPower})`;
          g.lineWidth = 1.2 + 3.8 * breakerPower;
          g.beginPath();

          for (let x = 0; x <= W + 8; x += 8) {
            const waveY =
              yBase +
              Math.sin(x * 0.011 + i * 2.3 + t * 0.8) * waveAmp +
              Math.cos(x * 0.024 - t * 1.2) * (waveAmp * 0.35);
            if (x === 0) g.moveTo(x, waveY);
            else g.lineTo(x, waveY);
          }
          g.stroke();

          if (breakerPower > 0.15) {
            const foamCount = Math.round(55 * breakerPower);
            for (let f = 0; f < foamCount; f++) {
              const fx = Math.random() * W;
              const fy =
                yBase +
                Math.sin(fx * 0.011 + i * 2.3 + t * 0.8) * waveAmp +
                R(-4, 4);
              glowAt(s, fx, fy, 8 + breakerPower * 14, "40, 245, 255", 0.42 * breakerPower);
              g.fillStyle = `rgba(220, 255, 255, ${0.65 * breakerPower})`;
              g.fillRect(fx - 1, fy - 1, 2, 2);
            }
          }
        }

        g.restore();
      },
    };
  },
};

export default world;
