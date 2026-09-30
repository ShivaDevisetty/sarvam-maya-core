import type { WorldModule } from "../types";
import { TAU, gauss, lerp, mixc } from "../threeKit";

// Lifelike Supermassive Black Hole:
// 1. Relativistic Doppler Beaming: matter orbiting towards the observer is boosted,
//    blueshifted, and incandescent; matter receding is redshifted and dimmer.
// 2. Gravitational Lensing Halos: light from the rear of the accretion disk is bent
//    over the top and under the bottom of the event horizon (Einstein ring).
// 3. Sub-Keplerian viscous shearing and photon sphere ring.
const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, camera, quality }) {
    const disk = new THREE.Group();
    disk.rotation.x = 0.22;
    disk.rotation.z = -0.14;
    root.add(disk);

    const N = Math.round(18000 * quality);
    const d = kit.points(N, 0.058);
    const R = new Float32Array(N);
    const A = new Float32Array(N);
    const Y = new Float32Array(N);
    const Wv = new Float32Array(N);
    const BaseCol = new Float32Array(N * 3);

    const cWhite = [1.0, 0.98, 0.95];
    const cGold = [1.0, 0.72, 0.32];
    const cAmber = [0.85, 0.38, 0.12];
    const cRed = [0.42, 0.12, 0.04];

    for (let i = 0; i < N; i++) {
      const r = 1.92 + Math.pow(Math.random(), 1.75) * 6.8;
      R[i] = r;
      A[i] = Math.random() * TAU;
      Y[i] = gauss() * 0.038 * (1 + r * 0.18);
      Wv[i] = 1.85 / Math.pow(r, 1.5);

      const k = (r - 1.92) / 6.8;
      let col: number[];
      if (k < 0.25) {
        col = mixc(cWhite, cGold, k / 0.25);
      } else if (k < 0.65) {
        col = mixc(cGold, cAmber, (k - 0.25) / 0.4);
      } else {
        col = mixc(cAmber, cRed, (k - 0.65) / 0.35);
      }

      BaseCol[i * 3] = col[0];
      BaseCol[i * 3 + 1] = col[1];
      BaseCol[i * 3 + 2] = col[2];
      d.col.set(col, i * 3);
    }
    disk.add(d.pts);

    const M = Math.round(5500 * quality);
    const lensed = kit.points(M, 0.052);
    const lensedR = new Float32Array(M);
    const lensedA = new Float32Array(M);
    const lensedWv = new Float32Array(M);

    for (let i = 0; i < M; i++) {
      const r = 1.88 + Math.pow(Math.random(), 1.6) * 3.8;
      lensedR[i] = r;
      lensedA[i] = Math.random() * TAU;
      lensedWv[i] = 1.85 / Math.pow(r, 1.5);
    }
    root.add(lensed.pts);

    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(1.58, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    root.add(horizon);

    const photonRing = new THREE.Group();
    root.add(photonRing);
    const prCount = Math.round(3600 * quality);
    const pr = kit.points(prCount, 0.048);
    for (let i = 0; i < pr.n; i++) {
      const a = Math.random() * TAU;
      const r = 1.64 + Math.abs(gauss()) * 0.18;
      pr.pos.set([Math.cos(a) * r, Math.sin(a) * r * 1.02, 0], i * 3);
      const intensity = (0.6 + 0.4 * Math.sin(a)) * (1 - (r - 1.64) * 3.5);
      pr.col.set([intensity * 1.0, intensity * 0.88, intensity * 0.65], i * 3);
    }
    photonRing.add(pr.pts);

    root.add(kit.glow(0xffb554, 15, 0.38));
    root.add(kit.glow(0xff7722, 22, 0.18));

    return {
      update(_t, dt) {
        for (let i = 0; i < N; i++) {
          A[i] += Wv[i] * dt * 0.6;
          const r = R[i];
          const a = A[i];

          const px = Math.cos(a) * r;
          const py = Y[i];
          const pz = Math.sin(a) * r;

          d.pos[i * 3] = px;
          d.pos[i * 3 + 1] = py;
          d.pos[i * 3 + 2] = pz;

          const velocityProj = -Math.sin(a);
          const beta = Math.min(0.48, (1.8 / Math.sqrt(r)) * 0.28);
          const doppler = Math.pow(1 + beta * velocityProj, 2.5);

          const r0 = BaseCol[i * 3];
          const g0 = BaseCol[i * 3 + 1];
          const b0 = BaseCol[i * 3 + 2];

          if (velocityProj > 0) {
            d.col[i * 3] = Math.min(1.0, r0 * doppler);
            d.col[i * 3 + 1] = Math.min(1.0, g0 * doppler * 1.05);
            d.col[i * 3 + 2] = Math.min(1.0, b0 * doppler * 1.25);
          } else {
            d.col[i * 3] = r0 * doppler * 0.9;
            d.col[i * 3 + 1] = g0 * doppler * 0.65;
            d.col[i * 3 + 2] = b0 * doppler * 0.45;
          }
        }
        d.g.attributes.position.needsUpdate = true;
        d.g.attributes.color.needsUpdate = true;

        for (let i = 0; i < M; i++) {
          lensedA[i] += lensedWv[i] * dt * 0.6;
          const r = lensedR[i];
          const a = lensedA[i];
          const hemisphere = i % 2 === 0 ? 1 : -1;
          const warpY = Math.sin(a) * r * 0.85 * hemisphere;
          const warpX = Math.cos(a) * r * 0.95;
          const warpZ = -Math.abs(Math.sin(a)) * 0.8;

          lensed.pos[i * 3] = warpX;
          lensed.pos[i * 3 + 1] = warpY;
          lensed.pos[i * 3 + 2] = warpZ;

          const lensedIntensity = 0.55 * (1 - (r - 1.88) / 3.8);
          lensed.col[i * 3] = lensedIntensity * 1.0;
          lensed.col[i * 3 + 1] = lensedIntensity * 0.75;
          lensed.col[i * 3 + 2] = lensedIntensity * 0.4;
        }
        lensed.g.attributes.position.needsUpdate = true;
        lensed.g.attributes.color.needsUpdate = true;

        photonRing.quaternion.copy(camera.quaternion);
      },
      cameraAt: (p, t) => [
        Math.sin(t * 0.04) * 2.5 * p,
        lerp(0.35, 2.2, p),
        lerp(3.4, 14, p),
        0,
        0,
        0,
      ],
    };
  },
};

export default world;
