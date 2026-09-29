import type { WorldModule } from "../types";
import { TAU, easeIO, fib, gauss, lerp } from "../threeKit";

// An abstract take on the Vishwaroopa: a blinding core, 32 rotating rays, counter-rotating halo rings and
// small galaxies orbiting it. Light and geometry only, never a figure. Intro: travel in from very far away.
const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, quality }) {
    root.add(kit.glow(0xffffff, 7, 1)); root.add(kit.glow(0xffd28a, 22, 0.7)); root.add(kit.glow(0xff9a40, 55, 0.25));

    const SP = 32, SK = Math.round(300 * Math.max(0.4, quality));
    const s = kit.points(SP * SK, 0.07);
    root.add(s.pts);
    for (let j = 0; j < SP; j++) for (let k = 0; k < SK; k++) {
      const i = j * SK + k, r = 0.6 + Math.pow(k / SK, 1.2) * 12, b = Math.pow(1 - r / 13, 0.8);
      s.col.set([b, b * 0.86, b * 0.55], i * 3);
    }

    const HN = Math.round(6000 * quality);
    const h = kit.points(HN, 0.06), hr = new Float32Array(HN), ha = new Float32Array(HN);
    root.add(h.pts);
    for (let i = 0; i < HN; i++) {
      const ring = i % 12;
      hr[i] = 2 + ring * 0.55 + gauss() * 0.05; ha[i] = Math.random() * TAU;
      const b = 0.35 + 0.4 * Math.random();
      h.col.set(ring % 2 ? [b, b * 0.7, b * 0.6] : [b, b * 0.85, b * 0.5], i * 3);
    }

    const MG = new THREE.Group();
    root.add(MG);
    const GK = Math.round(140 * Math.max(0.5, quality));
    const m = kit.points(36 * GK, 0.07);
    const hues = [[1, 0.8, 0.5], [0.6, 0.8, 1], [1, 0.6, 0.8], [0.75, 0.7, 1]];
    for (let gi = 0; gi < 36; gi++) {
      const [cx, cy, cz] = fib(gi, 36).map((v) => v * 16), hue = hues[gi % 4];
      for (let k = 0; k < GK; k++) {
        const i = gi * GK + k, r = Math.random() * 0.8, a = (k % 2) * Math.PI + r * 4 + gauss() * 0.3;
        m.pos.set([cx + Math.cos(a) * r, cy + gauss() * 0.05, cz + Math.sin(a) * r], i * 3);
        const b = 1 - r;
        m.col.set(hue.map((v) => v * b), i * 3);
      }
    }
    MG.add(m.pts);

    return {
      update(t) {
        for (let j = 0; j < SP; j++) for (let k = 0; k < SK; k++) {
          const i = j * SK + k, r = 0.6 + Math.pow(k / SK, 1.2) * 12;
          const a = (j / SP) * TAU + r * 0.06 + t * 0.07 * (j % 2 ? 1 : -1) * 0.6;
          s.pos[i * 3] = Math.cos(a) * r; s.pos[i * 3 + 1] = Math.sin(a) * r; s.pos[i * 3 + 2] = Math.sin(r + t) * 0.1;
        }
        s.g.attributes.position.needsUpdate = true;
        for (let i = 0; i < HN; i++) {
          const ring = i % 12, a = ha[i] + t * (ring % 2 ? 0.08 : -0.06);
          h.pos[i * 3] = Math.cos(a) * hr[i]; h.pos[i * 3 + 1] = Math.sin(a) * hr[i]; h.pos[i * 3 + 2] = -0.2;
        }
        h.g.attributes.position.needsUpdate = true;
        MG.rotation.y = t * 0.03; MG.rotation.x = t * 0.012;
      },
      cameraAt: (p, t) => [Math.sin(t * 0.05) * 3 * p, Math.cos(t * 0.04) * 1.5 * p, lerp(150, 27, easeIO(p)), 0, 0, 0],
    };
  },
};

export default world;
