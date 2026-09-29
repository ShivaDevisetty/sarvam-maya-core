import type { WorldModule } from "../types";
import { TAU, easeIO, fib, lerp } from "../threeKit";

// Inspired by Brahmanda: a golden particle ocean with breathing waves, and universe-bubbles rising from it
// and drifting upward. Symbolic light and geometry only.
const world: WorldModule = {
  kind: "3d",
  create({ kit, root, quality }) {
    const side = Math.round(130 * Math.sqrt(quality));
    const nx = side, nz = side;
    const o = kit.points(nx * nz, 0.07);
    root.add(o.pts);

    const B = 26, BP = Math.round(140 * Math.max(0.5, quality));
    const b = kit.points(B * BP, 0.06);
    root.add(b.pts);
    const hues = [[1, 0.8, 0.45], [0.6, 0.9, 1], [1, 0.62, 0.7], [0.8, 0.7, 1]];
    const bubbles = Array.from({ length: B }, (_, i) => ({ x: (Math.random() - 0.5) * 26, z: -Math.random() * 26 + 4, y: -3 + Math.random() * 12, sp: 0.25 + Math.random() * 0.35, c: hues[i % 4], rs: Math.random() * TAU }));
    const shell = Array.from({ length: BP }, (_, i) => fib(i, BP));

    const g1 = kit.glow(0xffc46b, 60, 0.28); g1.position.set(0, 12, -30); root.add(g1);
    const g2 = kit.glow(0xfff0d0, 14, 0.5); g2.position.set(0, 12, -30); root.add(g2);

    return {
      update(t, dt) {
        let k = 0;
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          const x = -24 + (i * 48) / nx, z = -34 + (j * 44) / nz;
          const h = 0.45 * Math.sin(x * 0.3 + t * 0.55) + 0.32 * Math.sin(z * 0.42 + t * 0.45) + 0.15 * Math.sin((x + z) * 0.8 + t * 0.9);
          o.pos[k * 3] = x; o.pos[k * 3 + 1] = h - 3; o.pos[k * 3 + 2] = z;
          const f = Math.max(0, 1 - -z / 36) * 0.8 + 0.2, br = (0.3 + (0.7 * (h + 0.9)) / 1.8) * f;
          o.col[k * 3] = br; o.col[k * 3 + 1] = br * 0.7; o.col[k * 3 + 2] = br * 0.32; k++;
        }
        o.g.attributes.position.needsUpdate = true; o.g.attributes.color.needsUpdate = true;

        let m = 0;
        for (const s of bubbles) {
          s.y += s.sp * dt;
          if (s.y > 13) { s.y = -3; s.x = (Math.random() - 0.5) * 26; s.z = -Math.random() * 26 + 4; }
          const life = (s.y + 3) / 16, R = 0.25 + life * 1.4, a = Math.min(1, life * 4) * Math.min(1, (1 - life) * 3), rot = t * 0.3 + s.rs;
          for (const [x, y, z] of shell) {
            const cx = x * Math.cos(rot) - z * Math.sin(rot), cz = x * Math.sin(rot) + z * Math.cos(rot);
            b.pos[m * 3] = s.x + cx * R; b.pos[m * 3 + 1] = s.y + y * R; b.pos[m * 3 + 2] = s.z + cz * R;
            b.col[m * 3] = s.c[0] * a; b.col[m * 3 + 1] = s.c[1] * a; b.col[m * 3 + 2] = s.c[2] * a; m++;
          }
        }
        b.g.attributes.position.needsUpdate = true; b.g.attributes.color.needsUpdate = true;
      },
      cameraAt: (p, t) => [Math.sin(t * 0.04) * 3 * p, lerp(18, 2.2, easeIO(p)), lerp(28, 15, p), 0, lerp(0, 2.5, p), -6],
    };
  },
};

export default world;
