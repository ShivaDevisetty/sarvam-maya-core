// Painted-look & lifelike physical simulation helpers for 2D worlds.
// A Surface is the 2D canvas context plus its CSS-pixel size; the engine updates W/H on resize.
import { TAU, lerp } from "./threeKit";

export type Surface = { g: CanvasRenderingContext2D; W: number; H: number };

export const R = (a: number, b: number) => a + Math.random() * (b - a);

export function vgrad(s: Surface, stops: [number, string][], y0: number, y1: number) {
  const gr = s.g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}

export function skyFill(s: Surface, stops: [number, string][], y1 = s.H) {
  s.g.fillStyle = vgrad(s, stops, 0, y1);
  s.g.fillRect(0, 0, s.W, y1);
}

// Soft radial light with smooth quadratic falloff. c is "r,g,b".
export function glowAt(s: Surface, x: number, y: number, r: number, c: string, a: number) {
  if (r <= 0 || a <= 0) return;
  const gr = s.g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${c},${a})`);
  gr.addColorStop(0.35, `rgba(${c},${a * 0.65})`);
  gr.addColorStop(0.7, `rgba(${c},${a * 0.2})`);
  gr.addColorStop(1, `rgba(${c},0)`);
  s.g.fillStyle = gr;
  s.g.fillRect(x - r, y - r, r * 2, r * 2);
}

// -------------------------------------------------------------
// Procedural Fractal Ridges & Alpine Mountains
// -------------------------------------------------------------

export type RidgeFn = (x: number) => number;

export function mkRidge(n: number): RidgeFn {
  const ph = Array.from({ length: n }, () => [R(0, TAU), R(0.5, 1)]);
  return (x) => {
    let sum = 0;
    ph.forEach(([p, a], i) => {
      sum += (Math.sin(x * (i + 1) * 2.1 + p) * a) / (i + 1);
    });
    return sum;
  };
}

export function ridge(s: Surface, f: RidgeFn | null, base: number, amp: number, col: string) {
  const g = s.g;
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, s.H);
  for (let x = 0; x <= s.W + 6; x += 6) {
    g.lineTo(x, base - (f ? f((x / s.W) * 3) * amp : 0));
  }
  g.lineTo(s.W, s.H);
  g.closePath();
  g.fill();
}

// Fractal Alpine Mountain Ridgeline with rocky peaks and snow crevices
export type AlpinePeak = {
  getElevation: (u: number) => number;
  getSnowLine: (u: number) => number;
};

export function mkAlpineRidge(seed = 1): AlpinePeak {
  const octaves = [
    { freq: 1.2, amp: 0.38, ph: (seed * 1.618) % TAU },
    { freq: 2.8, amp: 0.22, ph: (seed * 2.718) % TAU },
    { freq: 5.6, amp: 0.12, ph: (seed * 4.141) % TAU },
    { freq: 11.2, amp: 0.05, ph: (seed * 7.389) % TAU },
    { freq: 22.4, amp: 0.02, ph: (seed * 9.123) % TAU },
  ];
  return {
    getElevation(u: number) {
      let elev = 0;
      // Primary peak envelope: majestic pyramid centered around 0.5
      const peakShape = Math.exp(-Math.pow((u - 0.5) * 3.2, 2)) * 0.45 + Math.exp(-Math.pow((u - 0.35) * 4.5, 2)) * 0.2;
      for (const o of octaves) {
        elev += Math.sin(u * TAU * o.freq + o.ph) * o.amp;
      }
      return peakShape + elev * 0.25;
    },
    getSnowLine(u: number) {
      return 0.18 + Math.sin(u * 28 + seed) * 0.04 + Math.cos(u * 14) * 0.03;
    },
  };
}

export function drawAlpineMountain(
  s: Surface,
  mountain: AlpinePeak,
  baseY: number,
  height: number,
  rockColor: string,
  sunlitColor: string,
  snowColor = "rgba(255, 245, 240, 0.92)",
  shadowColor = "rgba(40, 35, 65, 0.7)"
) {
  const g = s.g;
  const step = 4;
  const pts: [number, number][] = [];

  for (let x = 0; x <= s.W; x += step) {
    const u = x / s.W;
    const y = baseY - mountain.getElevation(u) * height;
    pts.push([x, y]);
  }

  // Base mountain mass
  g.beginPath();
  g.moveTo(0, s.H);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.lineTo(s.W, s.H);
  g.closePath();
  g.fillStyle = rockColor;
  g.fill();

  // Sunlit facet shading (East-facing slopes illuminated by morning/setting sun)
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const prevY = pts[i - 1][1];
    const slope = (y - prevY) / step;
    if (slope > 0.05) {
      g.lineTo(x, y);
      g.lineTo(x, y + 18);
      g.lineTo(pts[i - 1][0], prevY + 18);
    } else {
      g.moveTo(x, y);
    }
  }
  g.fillStyle = sunlitColor;
  g.fill();

  // Procedural snow cap clinging to peaks and saddles
  g.beginPath();
  let inSnow = false;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const u = x / s.W;
    const elev = mountain.getElevation(u);
    const snowThreshold = mountain.getSnowLine(u);
    if (elev > snowThreshold) {
      if (!inSnow) {
        g.moveTo(x, y);
        inSnow = true;
      } else {
        g.lineTo(x, y);
      }
    } else if (inSnow) {
      inSnow = false;
    }
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const [x, y] = pts[i];
    const u = x / s.W;
    const elev = mountain.getElevation(u);
    const snowThreshold = mountain.getSnowLine(u);
    if (elev > snowThreshold) {
      const depth = (elev - snowThreshold) * height * 0.45;
      g.lineTo(x, y + depth);
    }
  }
  g.closePath();
  g.fillStyle = snowColor;
  g.fill();

  // Alpine crag shadow lines
  g.beginPath();
  for (let i = 2; i < pts.length - 2; i += 3) {
    const [x, y] = pts[i];
    const u = x / s.W;
    if (mountain.getElevation(u) > 0.15) {
      g.moveTo(x, y);
      g.lineTo(x - 6, y + 24);
    }
  }
  g.strokeStyle = shadowColor;
  g.lineWidth = 1.2;
  g.stroke();
}

// -------------------------------------------------------------
// Lifelike Multi-Octave Oceanic Waves & Fluid Physics
// -------------------------------------------------------------

export type WaveHarmonic = {
  wavelength: number;
  speed: number;
  amp: number;
  phase: number;
};

export function mkOceanSwell(baseAmp = 6): WaveHarmonic[] {
  return [
    { wavelength: 260, speed: 28, amp: baseAmp, phase: 0 },
    { wavelength: 130, speed: 38, amp: baseAmp * 0.52, phase: 1.4 },
    { wavelength: 65, speed: 52, amp: baseAmp * 0.28, phase: 2.8 },
    { wavelength: 28, speed: 74, amp: baseAmp * 0.14, phase: 4.2 },
    { wavelength: 12, speed: 96, amp: baseAmp * 0.06, phase: 5.6 },
  ];
}

// Calculates exact multi-octave water surface height and slope at point x and time t
export function getWaveHeightAndSlope(
  x: number,
  t: number,
  harmonics: WaveHarmonic[]
): { y: number; slope: number } {
  let y = 0;
  let slope = 0;
  for (const h of harmonics) {
    const k = TAU / h.wavelength;
    const w = k * h.speed;
    const angle = k * x - w * t + h.phase;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    y += (sinA - 0.25 * Math.sin(2 * angle)) * h.amp;
    slope += (cosA - 0.5 * Math.cos(2 * angle)) * k * h.amp;
  }
  return { y, slope };
}

// Renders physical ocean water layer with Gerstner swells and translucent depth
export function oceanWaterLayer(
  s: Surface,
  harmonics: WaveHarmonic[],
  baseY: number,
  bottomY: number,
  t: number,
  gradientStops: [number, string][],
  foamColor = "rgba(255, 255, 255, 0.45)"
) {
  const g = s.g;
  g.fillStyle = vgrad(s, gradientStops, baseY, bottomY);
  g.beginPath();
  g.moveTo(0, bottomY);

  const step = 6;
  const crests: [number, number][] = [];

  for (let x = 0; x <= s.W + step; x += step) {
    const { y, slope } = getWaveHeightAndSlope(x, t, harmonics);
    const waveY = baseY + y;
    g.lineTo(x, waveY);

    if (y < -harmonics[0].amp * 0.65 && Math.abs(slope) < 0.25) {
      crests.push([x, waveY]);
    }
  }
  g.lineTo(s.W, bottomY);
  g.closePath();
  g.fill();

  if (crests.length > 0 && foamColor) {
    g.fillStyle = foamColor;
    for (const [cx, cy] of crests) {
      g.beginPath();
      g.ellipse(cx, cy - 0.5, 9 + Math.sin(cx + t * 4) * 4, 1.8, 0, 0, TAU);
      g.fill();
    }
  }
}

// Photorealistic Specular Glitter Path / Sunlight Reflection on Water
export function realisticGlitterPath(
  s: Surface,
  harmonics: WaveHarmonic[],
  lightX: number,
  lightY: number,
  waterY: number,
  bottomY: number,
  colorRGB: string,
  alpha: number,
  t: number
) {
  const g = s.g;
  g.save();
  g.globalCompositeOperation = "lighter";

  const rows = 36;
  for (let r = 0; r < rows; r++) {
    const v = r / rows;
    const currentY = waterY + Math.pow(v, 1.45) * (bottomY - waterY);
    const spreadWidth = (28 + Math.pow(v, 1.2) * (s.W * 0.45)) * (0.8 + 0.2 * Math.sin(r * 4.3 + t * 1.5));
    const sparklesCount = Math.round(14 + v * 32);

    for (let i = 0; i < sparklesCount; i++) {
      const u = (i / sparklesCount - 0.5) * 2;
      const x = lightX + u * spreadWidth * 0.5 + Math.sin(r * 11.7 + i * 5.3 + t * 2) * 8;
      if (x < 0 || x > s.W) continue;

      const { slope } = getWaveHeightAndSlope(x, t, harmonics);
      const facetAlignment = Math.max(0, 1 - Math.abs(slope - 0.08) * 3.5);
      const intensity = Math.pow(facetAlignment, 2) * (1 - Math.abs(u) * 0.75) * (1 - v * 0.4);

      if (intensity > 0.05) {
        const sparkleWidth = (6 + v * 14) * (0.4 + 0.6 * Math.sin(i * 17.1 + t * 3.5));
        g.fillStyle = `rgba(${colorRGB},${alpha * intensity})`;
        g.fillRect(x - sparkleWidth * 0.5, currentY, sparkleWidth, 1.6 + v * 1.2);
      }
    }
  }

  g.restore();
}

// -------------------------------------------------------------
// Atmospheric Volumetric Clouds with Sun-Lit Edges & Wind Shear
// -------------------------------------------------------------

export type LifelikeCloud = {
  x: number;
  y: number;
  scale: number;
  speed: number;
  aspect: number;
  billows: { dx: number; dy: number; r: number; density: number }[];
};

export function mkLifelikeClouds(n: number, minY: number, maxY: number): LifelikeCloud[] {
  return Array.from({ length: n }, () => {
    const scale = R(0.7, 1.4);
    const aspect = R(1.8, 3.2);
    const billowCount = Math.floor(R(9, 15));
    const billows = Array.from({ length: billowCount }, () => ({
      dx: (Math.random() - 0.5) * 2,
      dy: (Math.random() - 0.5) * 0.65 - 0.15,
      r: R(0.35, 0.8),
      density: R(0.4, 0.95),
    }));
    return {
      x: Math.random(),
      y: R(minY, maxY),
      scale,
      speed: R(0.003, 0.009) * (1.6 - scale * 0.4),
      aspect,
      billows,
    };
  });
}

export function drawLifelikeClouds(
  s: Surface,
  cloudsArr: LifelikeCloud[],
  t: number,
  ambientRGB: string,
  sunlitRGB: string,
  alpha = 0.28,
  sunX = s.W * 0.5,
  sunY = s.H * 0.3
) {
  for (const c of cloudsArr) {
    const cx = (((c.x + t * c.speed) % 1.4) - 0.2) * s.W;
    const cy = c.y * s.H + Math.sin(t * 0.15 + c.x * 10) * 3;
    const baseRadius = c.scale * Math.min(s.W, 1000) * 0.08;

    const toSunX = sunX - cx;
    const toSunY = sunY - cy;
    const distToSun = Math.hypot(toSunX, toSunY) || 1;
    const sunDirX = toSunX / distToSun;
    const sunDirY = toSunY / distToSun;

    for (const b of c.billows) {
      const bx = cx + b.dx * baseRadius * c.aspect * 0.6;
      const by = cy + b.dy * baseRadius;
      const br = b.r * baseRadius;

      glowAt(s, bx, by, br * 1.5, ambientRGB, alpha * b.density * 0.35);

      const edgeX = bx + sunDirX * br * 0.35;
      const edgeY = by + sunDirY * br * 0.35;
      glowAt(s, edgeX, edgeY, br * 0.9, sunlitRGB, alpha * b.density * 0.45);
    }
  }
}

// -------------------------------------------------------------
// Aerodynamic Soaring Birds (Eagles & Gulls)
// -------------------------------------------------------------

export type SoaringBird = {
  x: number;
  y: number;
  size: number;
  speed: number;
  glidePhase: number;
  bankingFreq: number;
  amplitude: number;
};

export function mkSoaringFlock(n: number): SoaringBird[] {
  return Array.from({ length: n }, (_, i) => ({
    x: (i / n) * 0.8 + R(0, 0.2),
    y: R(0.12, 0.38),
    size: R(0.7, 1.3),
    speed: R(0.012, 0.022),
    glidePhase: R(0, TAU),
    bankingFreq: R(0.2, 0.5),
    amplitude: R(12, 28),
  }));
}

export function drawSoaringFlock(
  s: Surface,
  flock: SoaringBird[],
  t: number,
  color = "rgba(35, 25, 45, 0.88)"
) {
  const g = s.g;
  g.save();
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineCap = "round";
  g.lineJoin = "round";

  for (const b of flock) {
    const flightX = (((b.x + t * b.speed) % 1.3) - 0.15) * s.W;
    const wavePhase = t * b.bankingFreq + b.glidePhase;
    const flightY = b.y * s.H + Math.sin(wavePhase) * b.amplitude;

    const rollAngle = Math.cos(wavePhase) * 0.18;

    const flapCycle = (t * 1.8 + b.glidePhase) % 8;
    const isFlapping = flapCycle < 1.8;
    const wingFlap = isFlapping ? Math.sin(flapCycle * Math.PI * 2.2) * 0.35 : 0;

    const span = b.size * 14;
    const chord = b.size * 3.5;

    g.save();
    g.translate(flightX, flightY);
    g.rotate(rollAngle);

    g.beginPath();
    g.ellipse(0, 0, chord * 1.1, chord * 0.38, 0, 0, TAU);
    g.moveTo(-chord * 0.8, -chord * 0.1);
    g.lineTo(-chord * 2.2, -chord * 0.5);
    g.lineTo(-chord * 2.2, chord * 0.5);
    g.closePath();
    g.fill();

    g.lineWidth = 1.4 * b.size;
    g.beginPath();
    g.moveTo(0, -chord * 0.2);
    g.bezierCurveTo(
      span * 0.35,
      -span * 0.28 - wingFlap * span * 0.4,
      span * 0.75,
      -span * 0.22 - wingFlap * span * 0.6,
      span,
      -span * 0.08 - wingFlap * span * 0.8
    );
    g.lineTo(span * 0.92, -span * 0.02 - wingFlap * span * 0.7);
    g.bezierCurveTo(span * 0.65, chord * 0.3, span * 0.3, chord * 0.4, 0, chord * 0.2);

    g.moveTo(0, -chord * 0.2);
    g.bezierCurveTo(
      -span * 0.35,
      -span * 0.28 - wingFlap * span * 0.4,
      -span * 0.75,
      -span * 0.22 - wingFlap * span * 0.6,
      -span,
      -span * 0.08 - wingFlap * span * 0.8
    );
    g.lineTo(-span * 0.92, -span * 0.02 - wingFlap * span * 0.7);
    g.bezierCurveTo(-span * 0.65, chord * 0.3, -span * 0.3, chord * 0.4, 0, chord * 0.2);
    g.closePath();
    g.fill();

    g.restore();
  }

  g.restore();
}

// -------------------------------------------------------------
// Photorealistic Rain & Ballistic Splash Dynamics
// -------------------------------------------------------------

export type RainDrop = {
  x: number;
  y: number;
  speed: number;
  length: number;
  layer: number;
};

export type SplashParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
};

export type CapillaryRipple = {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
};

export function mkRealisticRain(count: number): RainDrop[] {
  return Array.from({ length: count }, () => {
    const layer = Math.random() < 0.25 ? 2 : Math.random() < 0.6 ? 1 : 0;
    return {
      x: Math.random(),
      y: Math.random(),
      speed: layer === 2 ? R(1.4, 2.0) : layer === 1 ? R(1.0, 1.4) : R(0.6, 0.9),
      length: layer === 2 ? R(22, 38) : layer === 1 ? R(12, 22) : R(6, 12),
      layer,
    };
  });
}

export function updateAndDrawRain(
  s: Surface,
  rain: RainDrop[],
  splashes: SplashParticle[],
  ripples: CapillaryRipple[],
  dt: number,
  t: number,
  groundY: number
) {
  const g = s.g;
  const { W, H } = s;

  const windAngle = Math.sin(t * 0.45) * 0.12 + Math.cos(t * 1.1) * 0.05 - 0.08;
  const windDx = Math.sin(windAngle);
  const windDy = Math.cos(windAngle);

  for (let layer = 0; layer < 3; layer++) {
    g.beginPath();
    if (layer === 0) {
      g.strokeStyle = "rgba(180, 205, 215, 0.16)";
      g.lineWidth = 0.8;
    } else if (layer === 1) {
      g.strokeStyle = "rgba(195, 220, 230, 0.32)";
      g.lineWidth = 1.1;
    } else {
      g.strokeStyle = "rgba(225, 242, 255, 0.55)";
      g.lineWidth = 1.6;
    }

    for (const d of rain) {
      if (d.layer !== layer) continue;
      d.y += d.speed * dt * 1.4;
      d.x += windDx * d.speed * dt * 0.5;

      if (d.y * H >= groundY) {
        if (layer >= 1 && Math.random() < 0.35) {
          ripples.push({
            x: d.x * W,
            y: groundY + R(-2, 4),
            radius: 1,
            maxRadius: R(8, 18),
            life: 1,
          });
        }
        if (layer === 2 && Math.random() < 0.4) {
          for (let k = 0; k < 3; k++) {
            splashes.push({
              x: d.x * W,
              y: groundY,
              vx: R(-35, 35) + windDx * 20,
              vy: -R(25, 80),
              life: 1,
              maxLife: R(0.2, 0.38),
            });
          }
        }
        d.y = 0;
        d.x = Math.random();
      }

      const endX = d.x * W;
      const endY = d.y * H;
      const startX = endX - windDx * d.length;
      const startY = endY - windDy * d.length;

      g.moveTo(startX, startY);
      g.lineTo(endX, endY);
    }
    g.stroke();
  }

  g.strokeStyle = "rgba(180, 215, 225, 0.38)";
  g.lineWidth = 1;
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rip = ripples[i];
    rip.radius += dt * 26;
    rip.life = 1 - rip.radius / rip.maxRadius;
    if (rip.life <= 0) {
      ripples.splice(i, 1);
      continue;
    }
    g.globalAlpha = Math.pow(rip.life, 1.5) * 0.5;
    g.beginPath();
    g.ellipse(rip.x, rip.y, rip.radius, rip.radius * 0.32, 0, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 1;

  g.fillStyle = "rgba(220, 240, 255, 0.75)";
  for (let i = splashes.length - 1; i >= 0; i--) {
    const sp = splashes[i];
    sp.vy += 380 * dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.life -= dt / sp.maxLife;

    if (sp.life <= 0 || sp.y > groundY + 4) {
      splashes.splice(i, 1);
      continue;
    }
    g.globalAlpha = Math.max(0, sp.life);
    g.fillRect(sp.x - 0.7, sp.y - 0.7, 1.4, 1.4);
  }
  g.globalAlpha = 1;
}

// -------------------------------------------------------------
// Multi-Spectral Stars & Atmospheric Scintillation
// -------------------------------------------------------------

export type SpectralStar = {
  x: number;
  y: number;
  size: number;
  phase: number;
  freq: number;
  color: string;
};

const STELLAR_COLORS = [
  "200, 225, 255",
  "255, 255, 255",
  "255, 244, 215",
  "255, 210, 160",
  "180, 210, 255",
];

export function mkSpectralStars(n: number, ymax: number): SpectralStar[] {
  return Array.from({ length: n }, () => ({
    x: Math.random(),
    y: Math.random() * ymax,
    size: R(0.5, 1.8),
    phase: R(0, TAU),
    freq: R(1.2, 4.5),
    color: STELLAR_COLORS[Math.floor(Math.random() * STELLAR_COLORS.length)],
  }));
}

export function drawSpectralStars(s: Surface, starList: SpectralStar[], t: number, globalAlpha = 1) {
  const g = s.g;
  for (const st of starList) {
    const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * st.freq + st.phase), 2);
    const alpha = globalAlpha * twinkle;
    if (alpha <= 0.05) continue;

    const px = st.x * s.W;
    const py = st.y * s.H;
    g.fillStyle = `rgba(${st.color}, ${alpha})`;
    g.fillRect(px - st.size * 0.5, py - st.size * 0.5, st.size, st.size);

    if (st.size > 1.3 && alpha > 0.6) {
      glowAt(s, px, py, st.size * 3.5, st.color, alpha * 0.25);
    }
  }
}

// -------------------------------------------------------------
// Lifelike Firefly Swarm with Enzymatic Flash Kinetics
// -------------------------------------------------------------

export type LifelikeFirefly = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  period: number;
  speed: number;
  color: string;
};

export function mkFireflySwarm(n: number, minY = 0.45, maxY = 0.95): LifelikeFirefly[] {
  const colors = ["220, 255, 130", "245, 255, 150", "180, 255, 120"];
  return Array.from({ length: n }, () => ({
    x: Math.random(),
    y: R(minY, maxY),
    vx: R(-0.015, 0.015),
    vy: R(-0.01, 0.01),
    phase: R(0, TAU),
    period: R(2.2, 4.8),
    speed: R(0.4, 1.2),
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
}

export function updateAndDrawFireflies(
  s: Surface,
  swarm: LifelikeFirefly[],
  t: number,
  dt: number
) {
  const g = s.g;
  g.save();
  g.globalCompositeOperation = "lighter";

  for (const fl of swarm) {
    fl.vx += (Math.random() - 0.5) * dt * 0.08;
    fl.vy += (Math.random() - 0.5) * dt * 0.06;
    fl.vx = Math.max(-0.03, Math.min(0.03, fl.vx * 0.98));
    fl.vy = Math.max(-0.02, Math.min(0.02, fl.vy * 0.98));

    fl.x = (((fl.x + fl.vx * dt * fl.speed) % 1) + 1) % 1;
    fl.y = Math.max(0.42, Math.min(0.96, fl.y + fl.vy * dt * fl.speed));

    const cycle = ((t / fl.period + fl.phase) % 1);
    let flash = 0;
    if (cycle < 0.12) {
      flash = Math.sin((cycle / 0.12) * (Math.PI / 2));
    } else if (cycle < 0.38) {
      const decay = (cycle - 0.12) / 0.26;
      flash = Math.exp(-decay * 3.2);
    }

    if (flash > 0.03) {
      const px = fl.x * s.W;
      const py = fl.y * s.H;
      glowAt(s, px, py, 14 * flash, fl.color, flash * 0.65);
      g.fillStyle = `rgba(255, 255, 230, ${flash})`;
      g.beginPath();
      g.arc(px, py, 1.2 * flash, 0, TAU);
      g.fill();
    }
  }

  g.restore();
}

// -------------------------------------------------------------
// Backward-Compatible Stubs & Standard Helpers
// -------------------------------------------------------------

export function pine(s: Surface, x: number, y: number, h: number, col: string) {
  const g = s.g,
    w = h * 0.3;
  g.fillStyle = col;
  g.beginPath();
  for (let k = 0; k < 3; k++) {
    const by = y - h * k * 0.27,
      ww = w * (1 - k * 0.25);
    g.moveTo(x, by - h * 0.45);
    g.lineTo(x - ww, by);
    g.lineTo(x + ww, by);
  }
  g.fill();
  g.fillRect(x - h * 0.025, y - h * 0.05, h * 0.05, h * 0.08);
}

export type Tree = { x: number; h: number };
export function mkForest(n: number, a: number, b: number, keep?: (x: number) => boolean): Tree[] {
  return Array.from({ length: n }, () => ({ x: Math.random(), h: R(a, b) }))
    .filter((t) => !keep || keep(t.x))
    .sort((p, q) => p.x - q.x);
}
export function forestOn(
  s: Surface,
  arr: Tree[],
  f: RidgeFn | null,
  base: number,
  amp: number,
  scale: number,
  col: string
) {
  for (const t of arr) pine(s, t.x * s.W, base - (f ? f(t.x * 3) * amp : 0) + 3, t.h * scale, col);
}

export type Cloud = { x: number; y: number; s: number; sp: number; p: number[][] };
export function mkClouds(n: number, a: number, b: number): Cloud[] {
  return Array.from({ length: n }, () => ({
    x: Math.random(),
    y: R(a, b),
    s: R(0.6, 1.4),
    sp: R(0.004, 0.012),
    p: Array.from({ length: 7 }, () => [R(-1, 1), R(-0.25, 0.25), R(0.35, 0.7)]),
  }));
}
export function clouds(s: Surface, arr: Cloud[], t: number, col: string, a: number) {
  for (const c of arr) {
    const x = (((c.x + t * c.sp) % 1.3) - 0.15) * s.W,
      y = c.y * s.H,
      sz = c.s * Math.min(s.W, 900) * 0.09;
    for (const [dx, dy, r] of c.p) glowAt(s, x + dx * sz * 1.6, y + dy * sz, r * sz * 1.4, col, a);
  }
}

export type Bird = { x: number; y: number; s: number; sp: number; ph: number };
export function mkBirds(n: number): Bird[] {
  return Array.from({ length: n }, () => ({
    x: Math.random(),
    y: R(0.12, 0.4),
    s: R(0.6, 1.2),
    sp: R(0.012, 0.025),
    ph: R(0, TAU),
  }));
}
export function birds(s: Surface, arr: Bird[], t: number, col: string, flap = 7) {
  const g = s.g;
  g.strokeStyle = col;
  g.lineWidth = 1.6;
  g.lineCap = "round";
  for (const b of arr) {
    const x = (((b.x + t * b.sp) % 1.2) - 0.1) * s.W,
      y = b.y * s.H + Math.sin(t * 0.8 + b.ph) * 8,
      sz = b.s * 9,
      w = Math.sin(t * flap + b.ph) * sz * 0.6;
    g.beginPath();
    g.moveTo(x - sz, y - w);
    g.quadraticCurveTo(x - sz * 0.4, y - w * 0.2 - 2, x, y);
    g.quadraticCurveTo(x + sz * 0.4, y - w * 0.2 - 2, x + sz, y - w);
    g.stroke();
  }
}

export type Star = { x: number; y: number; r: number; p: number };
export function mkStars(n: number, ymax: number): Star[] {
  return Array.from({ length: n }, () => ({
    x: Math.random(),
    y: Math.random() * ymax,
    r: R(0.4, 1.5),
    p: R(0, TAU),
  }));
}
export function stars(s: Surface, arr: Star[], t: number, a: number) {
  const g = s.g;
  g.fillStyle = "#fff";
  for (const st of arr) {
    g.globalAlpha = a * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.3 + st.p)));
    g.fillRect(st.x * s.W, st.y * s.H, st.r, st.r);
  }
  g.globalAlpha = 1;
}

export function rays(
  s: Surface,
  x: number,
  y: number,
  n: number,
  c: string,
  a: number,
  t: number
) {
  const g = s.g;
  g.globalCompositeOperation = "lighter";
  g.fillStyle = `rgba(${c},${a})`;
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + t * 0.02;
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, Math.max(s.W, s.H) * 1.2, an, an + 0.07);
    g.closePath();
    g.fill();
  }
  g.globalCompositeOperation = "source-over";
}

export function shimmer(
  s: Surface,
  x: number,
  y0: number,
  y1: number,
  c: string,
  a: number,
  t: number,
  wide = 0.8
) {
  const g = s.g;
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 80; i++) {
    const k = i / 80,
      yy = y0 + Math.pow(k, 1.4) * (y1 - y0),
      w = (14 + (yy - y0) * wide) * (0.3 + 0.7 * Math.abs(Math.sin(i * 12.9 + t * 1.8)));
    g.fillStyle = `rgba(${c},${a * (1 - k * 0.8)})`;
    g.fillRect(x - w / 2 + Math.sin(i + t) * 6, yy, w, 1.5);
  }
  g.globalCompositeOperation = "source-over";
}

export { TAU, lerp };

// ---- Figures (silhouettes and small props) used by the Nature and Spiritual 2D worlds ----

export function deer(s: Surface, x: number, y: number, sz: number, k: number, col: string) {
  const g = s.g;
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineCap = "round";
  g.beginPath();
  g.ellipse(x, y, 34 * sz, 13 * sz, 0, 0, TAU);
  g.fill();
  g.lineWidth = 4 * sz;
  ([
    [-24, -2],
    [-16, 2],
    [18, 2],
    [26, -1],
  ] as const).forEach(([dx, q]) => {
    g.beginPath();
    g.moveTo(x + dx * sz, y + 6 * sz);
    g.lineTo(x + (dx + q) * sz, y + 42 * sz);
    g.stroke();
  });
  const hx = x + lerp(42, 48, k) * sz,
    hy = y + lerp(-34, 26, k) * sz;
  g.lineWidth = 9 * sz;
  g.beginPath();
  g.moveTo(x + 24 * sz, y - 5 * sz);
  g.lineTo(hx - 4 * sz, hy + lerp(6, -4, k) * sz);
  g.stroke();
  g.beginPath();
  g.ellipse(hx, hy, 11 * sz, 6 * sz, lerp(0.35, 1.2, k), 0, TAU);
  g.fill();
  g.lineWidth = 2 * sz;
  [-1, 1].forEach((d) => {
    g.beginPath();
    g.moveTo(hx - 3 * sz, hy - 4 * sz);
    g.lineTo(hx - (7 + d * 3) * sz, hy - 20 * sz);
    g.lineTo(hx - (13 + d * 6) * sz, hy - 28 * sz);
    g.moveTo(hx - (7 + d * 3) * sz, hy - 14 * sz);
    g.lineTo(hx + 2 * sz, hy - 22 * sz);
    g.stroke();
  });
  g.beginPath();
  g.ellipse(x - 34 * sz, y - 6 * sz, 5 * sz, 3 * sz, -0.5, 0, TAU);
  g.fill();
}

export function fish(
  s: Surface,
  x: number,
  y: number,
  sz: number,
  dir: number,
  c: string,
  t: number
) {
  const g = s.g;
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(0, 0, sz * 1.4, sz * 0.6, 0, 0, TAU);
  g.fill();
  const w = Math.sin(t * 8) * sz * 0.25;
  g.beginPath();
  g.moveTo(-sz * 1.2, 0);
  g.lineTo(-sz * 2.1, -sz * 0.6 + w);
  g.lineTo(-sz * 2.1, sz * 0.6 + w);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(0,20,30,.9)";
  g.beginPath();
  g.arc(sz * 0.8, -sz * 0.12, sz * 0.13, 0, TAU);
  g.fill();
  g.restore();
}

export function whale(s: Surface, x: number, y: number, sz: number, ang: number, col: string) {
  const g = s.g;
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(-60 * sz, 0);
  g.bezierCurveTo(-20 * sz, -26 * sz, 40 * sz, -24 * sz, 72 * sz, -2 * sz);
  g.bezierCurveTo(44 * sz, 22 * sz, -20 * sz, 18 * sz, -60 * sz, 0);
  g.fill();
  g.beginPath();
  g.moveTo(-58 * sz, -3 * sz);
  g.lineTo(-92 * sz, 0);
  g.lineTo(-58 * sz, 4 * sz);
  g.fill();
  g.beginPath();
  g.moveTo(-90 * sz, 0);
  g.quadraticCurveTo(-104 * sz, -20 * sz, -112 * sz, -16 * sz);
  g.quadraticCurveTo(-100 * sz, -4 * sz, -90 * sz, 0);
  g.quadraticCurveTo(-100 * sz, 6 * sz, -112 * sz, 16 * sz);
  g.quadraticCurveTo(-104 * sz, 20 * sz, -90 * sz, 0);
  g.fill();
  g.beginPath();
  g.moveTo(14 * sz, 10 * sz);
  g.quadraticCurveTo(0, 40 * sz, -16 * sz, 46 * sz);
  g.quadraticCurveTo(0, 30 * sz, 4 * sz, 12 * sz);
  g.fill();
  g.strokeStyle = "rgba(120,255,200,.35)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-40 * sz, -12 * sz);
  g.bezierCurveTo(-10 * sz, -24 * sz, 40 * sz, -22 * sz, 70 * sz, -4 * sz);
  g.stroke();
  g.restore();
}

export function diya(s: Surface, x: number, y: number, sz: number, t: number, ph: number) {
  const g = s.g;
  glowAt(s, x, y - sz * 1.4, sz * 7, "255,170,60", 0.35);
  g.fillStyle = "#6a3416";
  g.beginPath();
  g.ellipse(x, y, sz * 1.4, sz * 0.6, 0, 0, Math.PI);
  g.fill();
  g.fillRect(x - sz * 1.4, y - sz * 0.12, sz * 2.8, sz * 0.24);
  const f = 1 + 0.15 * Math.sin(t * 13 + ph) + 0.1 * Math.sin(t * 7.3 + ph * 2);
  g.fillStyle = "#ffc86b";
  g.beginPath();
  g.moveTo(x, y - sz * 2.4 * f);
  g.quadraticCurveTo(x + sz * 0.6, y - sz * 0.8, x, y - sz * 0.25);
  g.quadraticCurveTo(x - sz * 0.6, y - sz * 0.8, x, y - sz * 2.4 * f);
  g.fill();
  g.fillStyle = "#fff6d8";
  g.beginPath();
  g.ellipse(x, y - sz * 0.8, sz * 0.18, sz * 0.4, 0, 0, TAU);
  g.fill();
}

export function temple(s: Surface, x: number, b: number, S: number, col: string) {
  const g = s.g;
  g.fillStyle = col;
  g.fillRect(x - S * 0.47, b - S * 0.03, S * 0.94, S * 0.03);
  [-1, 1].forEach((d) => {
    const mx = x + d * S * 0.28;
    g.fillStyle = col;
    g.fillRect(mx - S * 0.13, b - S * 0.14, S * 0.26, S * 0.11);
    g.beginPath();
    g.moveTo(mx - S * 0.15, b - S * 0.14);
    g.lineTo(mx + S * 0.15, b - S * 0.14);
    g.lineTo(mx + S * 0.11, b - S * 0.18);
    g.lineTo(mx - S * 0.11, b - S * 0.18);
    g.fill();
    g.beginPath();
    g.moveTo(mx - S * 0.055, b - S * 0.18);
    g.quadraticCurveTo(mx - S * 0.05, b - S * 0.3, mx, b - S * 0.32);
    g.quadraticCurveTo(mx + S * 0.05, b - S * 0.3, mx + S * 0.055, b - S * 0.18);
    g.fill();
    g.fillRect(mx - S * 0.004, b - S * 0.35, S * 0.008, S * 0.04);
    g.beginPath();
    g.arc(mx, b - S * 0.335, S * 0.01, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255,170,90,.28)";
    for (let k = 0; k < 5; k++)
      g.fillRect(mx - S * 0.11 + k * S * 0.05, b - S * 0.11, S * 0.025, S * 0.08);
  });
  g.fillStyle = col;
  let w = S * 0.26,
    y = b - S * 0.03;
  g.fillRect(x - w / 2, y - S * 0.1, w, S * 0.1);
  g.fillStyle = "rgba(255,190,110,.45)";
  g.beginPath();
  g.moveTo(x - S * 0.025, y);
  g.lineTo(x - S * 0.025, y - S * 0.05);
  g.quadraticCurveTo(x, y - S * 0.08, x + S * 0.025, y - S * 0.05);
  g.lineTo(x + S * 0.025, y);
  g.fill();
  y -= S * 0.1;
  const hT = S * 0.052;
  for (let i = 0; i < 7; i++) {
    const w2 = w * 0.87;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.lineTo(x + w / 2, y);
    g.lineTo(x + w2 / 2, y - hT);
    g.lineTo(x - w2 / 2, y - hT);
    g.fill();
    g.fillStyle = "rgba(255,170,90,.22)";
    g.fillRect(x - w / 2, y - 2, w, 2);
    for (let k = 1; k < 5; k++) {
      g.fillStyle = col;
      g.fillRect(x - w2 / 2 + (k * w2) / 5 - S * 0.006, y - hT - S * 0.012, S * 0.012, S * 0.012);
    }
    y -= hT;
    w = w2;
  }
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x - w / 2 - S * 0.012, y);
  g.lineTo(x + w / 2 + S * 0.012, y);
  g.quadraticCurveTo(x + w / 2, y - S * 0.07, x, y - S * 0.075);
  g.quadraticCurveTo(x - w / 2, y - S * 0.07, x - w / 2 - S * 0.012, y);
  g.fill();
  [-1, 0, 1].forEach((k) => {
    const cx = x + k * w * 0.25,
      cy = y - S * 0.07 + Math.abs(k) * S * 0.012;
    g.beginPath();
    g.ellipse(cx, cy - S * 0.012, S * 0.012, S * 0.014, 0, 0, TAU);
    g.fill();
    g.fillRect(cx - S * 0.003, cy - S * 0.05, S * 0.006, S * 0.04);
  });
  return y - S * 0.13;
}
