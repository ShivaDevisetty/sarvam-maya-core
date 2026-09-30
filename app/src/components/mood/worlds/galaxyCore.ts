import type { WorldModule } from "../types";
import { TAU, easeIO, gauss, lerp, mixc } from "../threeKit";

// Lifelike Galaxy Core:
// 1. Logarithmic spiral density wave dynamics with differential rotation.
// 2. Starburst OB-associations (bright sapphire blue) and H-II emission nebulae (warm pink).
// 3. Collimated relativistic astrophysical plasma jet with pulsed relativistic shock knots.
// 4. Interstellar molecular dust lanes along the inner spiral arms.
const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, quality }) {
    root.rotation.x = 0.44;
    root.rotation.z = 0.18;
    const disk = new THREE.Group();
    root.add(disk);

    const N = Math.round(22000 * quality);
    const d = kit.points(N, 0.062);

    const cBulge = [1.0, 0.95, 0.85];
    const cGold = [1.0, 0.74, 0.42];
    const cBlue = [0.38, 0.72, 1.0];
    const cPink = [0.95, 0.42, 0.65];

    const ArmCount = 2;
    for (let i = 0; i < N; i++) {
      const r = Math.pow(Math.random(), 1.6) * 9.8 + 0.12;
      const armIndex = i % ArmCount;
      const armTheta = (armIndex * TAU) / ArmCount + Math.log(r * 1.5 + 1) * 2.8;
      const scatter = gauss() * 0.28 * (0.35 + r * 0.09);
      const a = armTheta + scatter;
      const y = gauss() * 0.42 * Math.exp(-r * 0.35) + gauss() * 0.035;

      d.pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);

      let col: number[];
      if (r < 1.2) {
        const b = 1.3 - r * 0.25;
        col = [cBulge[0] * b, cBulge[1] * b * 0.94, cBulge[2] * b * 0.78];
      } else {
        const k = Math.min(1, (r - 1.2) / 7.5);
        const isNebula = Math.random() < 0.28;
        const armCol = isNebula ? cPink : cBlue;
        col = mixc(cGold, armCol, k);
        const dimming = 0.92 - k * 0.32;
        col = col.map((v) => v * dimming);
      }
      d.col.set(col, i * 3);
    }
    disk.add(d.pts);

    const dustCount = Math.round(2800 * quality);
    const dust = kit.points(dustCount, 0.72);
    for (let i = 0; i < dust.n; i++) {
      const r = 1.6 + Math.random() * 7.8;
      const armIndex = i % ArmCount;
      const a = (armIndex * TAU) / ArmCount + Math.log(r * 1.5 + 1) * 2.8 - 0.18 + gauss() * 0.15;
      dust.pos.set([Math.cos(a) * r, -0.15 + gauss() * 0.25, Math.sin(a) * r], i * 3);
      dust.col.set([0.08, 0.04, 0.02], i * 3);
    }
    disk.add(dust.pts);

    const JetCount = Math.round(3200 * quality);
    const j = kit.points(JetCount, 0.085);
    const jetPhase = Float32Array.from({ length: j.n }, () => Math.random());
    const jetSpeed = Float32Array.from({ length: j.n }, () => 0.7 + Math.random() * 0.6);
    root.add(j.pts);

    root.add(kit.glow(0xffe2b8, 9, 0.85));
    root.add(kit.glow(0xff9840, 22, 0.28));

    return {
      update(t) {
        disk.rotation.y = t * 0.042;

        for (let i = 0; i < j.n; i++) {
          const progress = (t * 0.18 * jetSpeed[i] + jetPhase[i]) % 1;
          const direction = i % 4 === 0 ? -0.7 : 1.0;
          const jetH = progress * 12.5 * direction;

          const helixRadius = 0.03 + progress * 0.52 + Math.sin(progress * TAU * 3 + i) * 0.06;
          const helixAngle = jetPhase[i] * 50 + t * 3.2;

          j.pos[i * 3] = Math.cos(helixAngle) * helixRadius;
          j.pos[i * 3 + 1] = jetH;
          j.pos[i * 3 + 2] = Math.sin(helixAngle) * helixRadius;

          const shockKnot = Math.sin(progress * 18) > 0.6 ? 1.4 : 1.0;
          const falloff = Math.pow(1 - progress, 1.5) * shockKnot;

          j.col[i * 3] = falloff * 0.85;
          j.col[i * 3 + 1] = falloff * 0.92;
          j.col[i * 3 + 2] = falloff * 1.0;
        }
        j.g.attributes.position.needsUpdate = true;
        j.g.attributes.color.needsUpdate = true;
      },
      cameraAt: (p, t) => [
        Math.sin(t * 0.03) * 2.2 * p,
        lerp(22, 3.8, easeIO(p)),
        lerp(2.5, 15, p),
        0,
        0.5,
        0,
      ],
    };
  },
};

export default world;
