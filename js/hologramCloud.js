// Shifting 2D-in-3D Holographic Photo Cloud of Real Maggie!
// ~1,900 real, un-stretched, untinted (0% tint) Maggie photographs floating in true 3D depth.
// Sculpted directly from Maggie's photographs: domed brow, clear stop, sleek tapered wedge snout,
// broad chocolate-black nose, soulful dark eyes (morphing into crisp horizontal sunbeam squint slits!),
// unmistakable vertical dark tear streaks, sleek tapered airplane ears, plush short ruff neck,
// low-slung golden-biscuit blanket torso with bright white chest, dainty white legs with dark paw pads,
// and plush feathered plume tail.

import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgbToLab(r, g, b) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rl = lin(r), gl = lin(g), bl = lin(b);
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.00000;
  const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function mixRGB(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    c1[0] + (c2[0] - c1[0]) * k,
    c1[1] + (c2[1] - c1[1]) * k,
    c1[2] + (c2[2] - c1[2]) * k,
  ];
}

// Target coat palette sampled directly from real Maggie photos (used ONLY to select untinted photos!)
const BRIGHT_WHITE = [238, 234, 226];
const CREAM_WHITE  = [224, 216, 202];
const LIGHT_FAWN   = [204, 182, 148];
const WARM_FAWN    = [182, 148, 106];
const INNER_PEACH  = [212, 160, 148];
const TONGUE_PINK  = [206, 114, 114];
const TEAR_STREAK  = [66, 38, 28];
const DARK_RIM     = [30, 24, 20];
const DEEP_DARK    = [12, 10, 10];
const BELLY_BLUSH  = [208, 176, 160];

function buildMaggieCloudCards(skeleton) {
  const rand = mulberry32(20261205);
  const cards = [];

  function addCard({ bone, lx, ly, lz, rgb, priority, size, region, isHalo = false, special = null }) {
    const sAng = rand() * Math.PI * 2;
    const sRad = 1.25 + rand() * 2.15;
    const sY = 0.25 + rand() * 1.90;

    cards.push({
      bone,
      lx, ly, lz,
      rgb,
      priority,
      baseSize: size,
      region,
      isHalo,
      special,
      phase: rand() * Math.PI * 2,
      freq: 0.65 + rand() * 0.95,
      driftAmp: isHalo ? 0.032 + rand() * 0.020 : priority <= 1 ? 0.0014 : priority === 2 ? 0.003 : 0.0075 + rand() * 0.008,
      tilt: (rand() - 0.5) * 0.14,
      springLambda: isHalo ? 2.6 + rand() * 1.8 : priority <= 1 ? 16.0 : 5.6 + rand() * 4.2,
      scatterPos: new THREE.Vector3(Math.cos(sAng) * sRad, sY, Math.sin(sAng) * sRad),
      wx: 0, wy: 0, wz: 0,
      vx: 0, vy: 0, vz: 0,
      photoSlot: 0,
      cardW: size,
      cardH: size,
    });
  }

  function sampleLoftCloud({
    bone, rings, axis = 'z', count, sizeRange, region, colorFn,
    volumeJitter = 0.012, radialRange = [0.87, 1.06], haloCount = 0, excludeFn = null, sizeFn = null,
  }) {
    const vCum = [0];
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1], b = rings[i];
      vCum.push(vCum[i - 1] + Math.hypot((b.x || 0) - (a.x || 0), (b.y || 0) - (a.y || 0), (b.z || 0) - (a.z || 0)));
    }
    const totalLen = Math.max(0.001, vCum[vCum.length - 1]);
    const golden = Math.PI * (3 - Math.sqrt(5));

    const total = count + haloCount;
    for (let k = 0; k < total; k++) {
      const isHalo = k >= count;
      const tNorm = (k + 0.5) / total;
      const v = Math.max(0.01, Math.min(0.99, tNorm + (rand() - 0.5) * (1.2 / Math.sqrt(total))));
      const targetLen = v * totalLen;
      let ri = 0;
      while (ri < rings.length - 2 && vCum[ri + 1] < targetLen) ri++;
      const seg = Math.max(1e-5, vCum[ri + 1] - vCum[ri]);
      const f = Math.max(0, Math.min(1, (targetLen - vCum[ri]) / seg));
      const rA = rings[ri], rB = rings[ri + 1];

      const cx = (rA.x || 0) + ((rB.x || 0) - (rA.x || 0)) * f;
      const cy = (rA.y || 0) + ((rB.y || 0) - (rA.y || 0)) * f;
      const cz = (rA.z || 0) + ((rB.z || 0) - (rA.z || 0)) * f;
      const rx = rA.rx + (rB.rx - rA.rx) * f;
      const ry = rA.ry + (rB.ry - rA.ry) * f;

      const theta = k * golden * 3.0 + rand() * 0.45;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      const radialScale = isHalo
        ? 1.16 + rand() * 0.24
        : radialRange[0] + rand() * (radialRange[1] - radialRange[0]);
      const offX = ct * rx * radialScale + (rand() - 0.5) * volumeJitter;
      const offY = st * ry * radialScale + (rand() - 0.5) * volumeJitter;

      let lx, ly, lz;
      if (axis === 'z') {
        lx = cx + offX;
        ly = cy + offY;
        lz = cz + (rand() - 0.5) * volumeJitter;
      } else {
        lx = cx + offX;
        ly = cy + (rand() - 0.5) * volumeJitter;
        lz = cz + offY;
      }

      if (!isHalo && excludeFn && excludeFn(lx, ly, lz)) continue;

      const ny = axis === 'z' ? st : 0;
      const nz = axis === 'z' ? 0 : st;
      const { rgb, priority } = colorFn(lx, ly, lz, ny, nz, v);
      const baseSz = sizeFn
        ? sizeFn(lx, ly, lz, v, rand())
        : (sizeRange[0] + rand() * (sizeRange[1] - sizeRange[0]));
      const size = baseSz * (isHalo ? 0.72 : 1.0);
      addCard({ bone, lx, ly, lz, rgb, priority: isHalo ? 5 : priority, size, region, isHalo });
    }
  }

  // ==================== 1. UNMISTAKABLE SOULFUL DARK EYES + CRISP SUNBEAM SQUINT SLITS ====================
  function addEyeCluster(boneName, signX, region) {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const n = 24;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      addCard({
        bone: boneName,
        lx: Math.cos(theta) * r * 0.036,
        ly: y * 0.035,
        lz: Math.sin(theta) * r * 0.026 + 0.008,
        rgb: DEEP_DARK,
        priority: 1,
        size: 0.022 + rand() * 0.005,
        region,
        special: 'eye',
      });
    }
    // Delicate bright white sparkle catchlight on upper-front eye (fades away cleanly when squinting/sleeping)
    addCard({
      bone: boneName,
      lx: signX * 0.009 + 0.007,
      ly: 0.015,
      lz: 0.038,
      rgb: BRIGHT_WHITE,
      priority: 0,
      size: 0.014,
      region,
      special: 'catchlight',
    });
    // Creamy eyelid cards ONLY for full blinks & peaceful closed-eye Side Flop naps (NEVER hides squint slits!)
    const lidBone = signX > 0 ? 'lidL' : 'lidR';
    for (let i = 0; i < 8; i++) {
      const u = (i / 7) * 2 - 1;
      addCard({
        bone: lidBone,
        lx: u * 0.036,
        ly: 0.018 - Math.abs(u) * 0.008,
        lz: 0.036 - Math.abs(u) * 0.006,
        rgb: BRIGHT_WHITE,
        priority: 3,
        size: 0.024,
        region,
        special: 'lid',
      });
    }
  }
  addEyeCluster('eyeL', 1, 'Left Eye');
  addEyeCluster('eyeR', -1, 'Right Eye');

  // ==================== 2. BROAD DARK CHOCOLATE-BLACK BUTTON NOSE (image_2.png, image_5.png) ====================
  {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const n = 26;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      addCard({
        bone: 'nose',
        lx: Math.cos(theta) * r * 0.042,
        ly: y * 0.029,
        lz: Math.sin(theta) * r * 0.024,
        rgb: DEEP_DARK,
        priority: 1,
        size: 0.023 + rand() * 0.004,
        region: 'Nose',
      });
    }
  }

  // ==================== 3. HAPPY ROSY PINK TONGUE ====================
  for (let i = 0; i < 12; i++) {
    const f = i / 11;
    addCard({
      bone: 'tongue',
      lx: ((i % 3) - 1) * 0.014 * (1 - f * 0.35),
      ly: -0.006 - f * 0.032,
      lz: f * 0.090,
      rgb: TONGUE_PINK,
      priority: 2,
      size: 0.023,
      region: 'Happy Tongue',
      special: 'tongue',
    });
  }

  // ==================== 4. LUMINOUS WHITE MAGGIE FACE, DOMED FOREHEAD, CLEAR STOP & SLEEK WEDGE SNOUT ====================
  // Tightly packed bright-white face cards with smaller crisp cards on the snout so image_5.png's exact stop & taper shine!
  sampleLoftCloud({
    bone: 'head',
    axis: 'z',
    count: 425,
    haloCount: 12,
    sizeRange: [0.026, 0.042],
    sizeFn: (x, y, z, v, r) => {
      // Crisp smaller cards on the tapered snout (z > 0.09) so the snout never looks bloated/boxy!
      const snoutT = Math.max(0, Math.min(1, (z - 0.07) / 0.16));
      const lo = 0.034 - snoutT * 0.010;
      const hi = 0.044 - snoutT * 0.012;
      return lo + r * (hi - lo);
    },
    volumeJitter: 0.0045,
    radialRange: [0.93, 1.04],
    region: 'Face & Snout',
    excludeFn: (x, y, z) => {
      const absX = Math.abs(x);
      // Tight orbital pocket matching the actual eyeball so white brow & forehead stay 100% solid (zero holes!)
      if (Math.hypot(absX - 0.078, y - 0.082, z - 0.118) < 0.042) return true;
      if (Math.hypot(x, y - 0.026, z - 0.268) < 0.044) return true;
      return false;
    },
    // Exact 90° profile measured from image_5.png: smooth rounded forehead dome -> clear brow stop -> sleek tapered wedge snout!
    rings: [
      { z: -0.155, y: 0.068, rx: 0.126, ry: 0.122 },
      { z: -0.065, y: 0.086, rx: 0.168, ry: 0.156 },
      { z:  0.020, y: 0.080, rx: 0.166, ry: 0.150 },
      { z:  0.084, y: 0.056, rx: 0.132, ry: 0.112 },
      { z:  0.126, y: 0.024, rx: 0.092, ry: 0.068 },
      { z:  0.186, y: 0.016, rx: 0.068, ry: 0.052 },
      { z:  0.240, y: 0.014, rx: 0.048, ry: 0.040 },
    ],
    colorFn: (x, y, z) => {
      const absX = Math.abs(x);
      // Crisp dark lash rim tightly hugging Maggie's eyes
      const dEye = Math.hypot(absX - 0.078, y - 0.082, z - 0.118);
      if (dEye < 0.052) return { rgb: DARK_RIM, priority: 2 };
      // Subtle dark chin/lip shadow directly under her white whisker pad (image_2.png)
      if (z > 0.155 && z < 0.242 && y < -0.016 && y > -0.036 && absX < 0.046) {
        return { rgb: DARK_RIM, priority: 2 };
      }
      // Subtle warm golden-cream at the very back crown; bright pure luminous white across her whole face, forehead & snout!
      const backWarm = Math.max(0, Math.min(1, (-z - 0.04) / 0.14)) * Math.max(0, Math.min(1, (y + 0.01) / 0.15));
      const rgb = mixRGB(BRIGHT_WHITE, LIGHT_FAWN, backWarm * 0.65);
      return { rgb, priority: 3 };
    },
  });

  // Solid luminous white brow, forehead & nose-bridge cards so eyes & squint slits sit on a clean solid white face (zero holes!)
  for (let k = 0; k < 12; k++) {
    const f = k / 11;
    addCard({
      bone: 'head',
      lx: ((k % 3) - 1) * 0.015,
      ly: 0.145 - f * 0.105,
      lz: 0.112 + f * 0.095,
      rgb: BRIGHT_WHITE,
      priority: 3,
      size: 0.031 - f * 0.005,
      region: 'Face & Snout',
    });
  }
  for (const signX of [1, -1]) {
    for (let k = 0; k < 10; k++) {
      const row = Math.floor(k / 5);
      const col = (k % 5) / 4;
      addCard({
        bone: 'head',
        lx: signX * (0.036 + col * 0.082),
        ly: 0.116 + row * 0.030 - col * 0.010,
        lz: 0.092 + (1 - col) * 0.022 - row * 0.016,
        rgb: BRIGHT_WHITE,
        priority: 3,
        size: 0.032,
        region: 'Face & Snout',
      });
    }
  }

  // UNMISTAKABLE VERTICAL DARK RUSSET-BROWN TEAR STREAKS sitting cleanly proud of her bright white face (image_2..5!)
  for (const signX of [1, -1]) {
    for (let k = 0; k < 8; k++) {
      const f = k / 7;
      addCard({
        bone: 'head',
        lx: signX * (0.056 - f * 0.012),
        ly: 0.054 - f * 0.068,
        lz: 0.146 + f * 0.034,
        rgb: TEAR_STREAK,
        priority: 2,
        size: 0.020 + (1 - f) * 0.003,
        region: 'Tear Streak',
      });
    }
  }

  // ==================== 5. SLEEK TAPERED TRIANGULAR MAGGIE AIRPLANE EARS (image_2..5!) ====================
  // Card size tapers smoothly toward the tip (0.034 -> 0.020) so the ear reads as a crisp sleek triangle, never a blocky rectangle!
  function addAirplaneEarCloud(boneName, mirrorX, region) {
    const height = 0.275;
    const baseW = 0.168;
    const count = 104;
    for (let k = 0; k < count; k++) {
      const v = 1 - Math.sqrt(1 - (k + 0.5) / count);
      const rootBlend = v < 0.16 ? 0.76 + 0.24 * Math.sin((v / 0.16) * Math.PI * 0.5) : 1.0;
      const taper = Math.sin(Math.pow(1 - Math.max(0, (v - 0.05) / 0.95), 0.80) * Math.PI * 0.54);
      const hw = (baseW * 0.5) * rootBlend * Math.max(0.055, taper);

      const s = rand() * 2 - 1;
      const isInner = k % 2 === 0;
      const lx = mirrorX * (0.008 * Math.sin(v * Math.PI) + 0.008 * v * v) + s * hw;
      const ly = v * height - 0.020;
      const cup = (1 - s * s) * Math.sin(v * Math.PI * 0.90);
      const lz = -0.018 * v * v - 0.020 * cup + (isInner ? 0.013 : -0.015) + (rand() - 0.5) * 0.004;

      let rgb, priority;
      if (isInner) {
        const edgeDist = 1 - Math.abs(s);
        const peachMask = Math.min(1, Math.max(0, (edgeDist - 0.28) / 0.40)) * Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.85);
        rgb = mixRGB(BRIGHT_WHITE, INNER_PEACH, peachMask * 0.88);
        priority = peachMask > 0.35 ? 2 : 3;
      } else {
        rgb = mixRGB(LIGHT_FAWN, WARM_FAWN, Math.min(1, 0.25 + v * 0.85));
        priority = 4;
      }

      addCard({
        bone: boneName,
        lx, ly, lz,
        rgb,
        priority,
        size: (0.035 - v * 0.015) + rand() * 0.006,
        region,
      });
    }
  }
  addAirplaneEarCloud('earL', 1, 'Left Airplane Ear');
  addAirplaneEarCloud('earR', -1, 'Right Airplane Ear');

  // ==================== 6. SHORT PLUSH WHITE RUFF NECK & LOW-SLUNG GOLDEN-BLANKET TORSO ====================
  sampleLoftCloud({
    bone: 'neck',
    axis: 'y',
    count: 108,
    haloCount: 5,
    sizeRange: [0.044, 0.058],
    volumeJitter: 0.011,
    region: 'Plush Chest Ruff',
    rings: [
      { y: -0.08, z: -0.01, rx: 0.168, ry: 0.180 },
      { y:  0.01, z:  0.03, rx: 0.152, ry: 0.160 },
      { y:  0.10, z:  0.08, rx: 0.136, ry: 0.142 },
      { y:  0.17, z:  0.11, rx: 0.122, ry: 0.126 },
    ],
    colorFn: (x, y, z, ny, nz) => {
      const backMask = Math.max(0, Math.min(1, (-nz + 0.10) * 0.88));
      return {
        rgb: mixRGB(BRIGHT_WHITE, WARM_FAWN, backMask * 0.85),
        priority: backMask < 0.28 ? 3 : 4,
      };
    },
  });

  // Real Maggie's longer, fuller, sturdy torso (image.png, image_3.png, image_4.png, #39):
  // Broad bright-white pigeon chest -> warm golden-biscuit blanket covering back & flanks -> gentle waist tuck -> muscular rump!
  sampleLoftCloud({
    bone: 'body',
    axis: 'z',
    count: 460,
    haloCount: 24,
    sizeRange: [0.052, 0.072],
    volumeJitter: 0.017,
    region: 'Torso & Golden Coat',
    rings: [
      { z: -0.49, y: 0.025, rx: 0.128, ry: 0.130 },
      { z: -0.35, y: 0.028, rx: 0.186, ry: 0.174 },
      { z: -0.17, y: 0.042, rx: 0.162, ry: 0.152 },
      { z:  0.04, y: 0.016, rx: 0.188, ry: 0.190 },
      { z:  0.24, y: -0.005, rx: 0.196, ry: 0.210 },
      { z:  0.39, y: 0.018, rx: 0.162, ry: 0.176 },
      { z:  0.46, y: 0.045, rx: 0.116, ry: 0.120 },
    ],
    colorFn: (x, y, z, ny) => {
      // Soft creamy-blush belly underneath (visible during Roll Over!)
      if (ny < -0.52 && z < 0.16 && z > -0.36) {
        return { rgb: mixRGB(CREAM_WHITE, BELLY_BLUSH, 0.65), priority: 4 };
      }
      // Broad toasted golden-biscuit blanket covering her whole upper back AND upper-to-mid sides/flanks (image_4.png!)
      const flankMask = Math.max(0, Math.min(1, (ny + 0.34) / 0.86)) * Math.max(0, Math.min(1, (0.30 - z) / 0.36));
      const chestBright = Math.max(0, Math.min(1, (z - 0.18) / 0.22));
      let rgb = mixRGB(CREAM_WHITE, WARM_FAWN, flankMask * 0.94);
      rgb = mixRGB(rgb, BRIGHT_WHITE, chestBright * 0.78);
      return { rgb, priority: chestBright > 0.65 && ny < 0.25 ? 3 : 4 };
    },
  });

  // ==================== 7. FOUR DAINTY SLENDER LEGS + MUSCULAR THIGHS + CRISP DARK PAW PADS ====================
  function addLegCloud(prefix, isBack, sideName) {
    sampleLoftCloud({
      bone: `${prefix}_up`,
      axis: 'y',
      count: isBack ? 60 : 42,
      haloCount: 2,
      sizeRange: [0.038, 0.052],
      volumeJitter: 0.009,
      region: `${sideName} Leg`,
      rings: isBack
        ? [
            { y:  0.04, z:  0.015, rx: 0.088, ry: 0.116 },
            { y: -0.08, z:  0.015, rx: 0.072, ry: 0.092 },
            { y: -0.21, z: -0.012, rx: 0.040, ry: 0.046 },
          ]
        : [
            { y:  0.04, z:  0.00, rx: 0.066, ry: 0.074 },
            { y: -0.08, z:  0.00, rx: 0.050, ry: 0.056 },
            { y: -0.195, z: -0.005, rx: 0.035, ry: 0.038 },
          ],
      colorFn: (x, y, z, ny, nz, v) => ({
        rgb: mixRGB(isBack ? WARM_FAWN : LIGHT_FAWN, BRIGHT_WHITE, isBack ? v * 0.82 : 0.32 + v * 0.68),
        priority: 4,
      }),
    });

    // Sleek, dainty lower legs (smaller card sizes so ankles look genuinely slender like image_2.png & image_3.png!)
    sampleLoftCloud({
      bone: `${prefix}_lo`,
      axis: 'y',
      count: 38,
      haloCount: 1,
      sizeRange: [0.025, 0.035],
      volumeJitter: 0.006,
      region: `${sideName} Leg`,
      rings: [
        { y:  0.01, z: 0.00, rx: 0.034, ry: 0.038 },
        { y: isBack ? -0.11 : -0.10, z: isBack ? -0.008 : 0.003, rx: 0.028, ry: 0.031 },
        { y: isBack ? -0.215 : -0.20, z: 0.008, rx: 0.024, ry: 0.026 },
      ],
      colorFn: () => ({ rgb: BRIGHT_WHITE, priority: 4 }),
    });

    // Dainty oval white paws with unmistakable DARK BLACK PAW PADS underneath (image.png!) & tiny dark front claws
    const pawBone = prefix.replace('leg', 'paw');
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const isPad = i < 6;
      const isClaw = i >= 6 && i < 9;
      let lx, ly, lz, rgb, priority, sz;
      if (isPad) {
        const pa = (i / 6) * Math.PI * 2;
        lx = Math.cos(pa) * 0.020;
        ly = -0.022;
        lz = Math.sin(pa) * 0.030 + 0.005;
        rgb = DEEP_DARK;
        priority = 2;
        sz = 0.022 + rand() * 0.005;
      } else if (isClaw) {
        const ci = i - 7;
        lx = ci * 0.016;
        ly = -0.012;
        lz = 0.048;
        rgb = DARK_RIM;
        priority = 2;
        sz = 0.018;
      } else {
        lx = Math.cos(ang) * 0.032;
        ly = (rand() - 0.25) * 0.022;
        lz = Math.sin(ang) * 0.044;
        rgb = BRIGHT_WHITE;
        priority = 4;
        sz = 0.027 + rand() * 0.007;
      }
      addCard({ bone: pawBone, lx, ly, lz, rgb, priority, size: sz, region: `${sideName} Paw` });
    }
  }
  addLegCloud('legFL', false, 'Front Left');
  addLegCloud('legFR', false, 'Front Right');
  addLegCloud('legBL', true, 'Back Left');
  addLegCloud('legBR', true, 'Back Right');

  // ==================== 8. PLUSH BUSHY FEATHERED PLUME TAIL (image.png, image_3.png, image_4.png!) ====================
  const tailDefs = [
    ['tail1', 36, [0.060, 0.052], [0.072, 0.066], 0.25],
    ['tail2', 34, [0.052, 0.042], [0.068, 0.056], 0.52],
    ['tail3', 28, [0.040, 0.018], [0.050, 0.024], 0.85],
  ];
  for (const [bName, cnt, [rx0, rx1], [ry0, ry1], tipW] of tailDefs) {
    sampleLoftCloud({
      bone: bName,
      axis: 'y',
      count: cnt,
      haloCount: 2,
      sizeRange: [0.038, 0.052],
      volumeJitter: 0.009,
      region: 'Fluffy Plume Tail',
      rings: [
        { y: -0.01, z: 0.00, rx: rx0, ry: ry0 },
        { y:  0.145, z: bName === 'tail1' ? -0.022 : 0.022, rx: rx1, ry: ry1 },
      ],
      colorFn: (x, y, z, ny, nz) => {
        const creamFeather = Math.max(0, Math.min(1, nz * 0.5 + 0.5)) * 0.55 + tipW * 0.45;
        return { rgb: mixRGB(WARM_FAWN, BRIGHT_WHITE, creamFeather), priority: 4 };
      },
    });
  }

  return cards;
}

function assignPhotosToCloud(cards, skeleton, photosMeta) {
  const nPhotos = photosMeta.length;
  const pL = new Float32Array(nPhotos);
  const pA = new Float32Array(nPhotos);
  const pB = new Float32Array(nPhotos);
  const pStd = new Float32Array(nPhotos);
  const pChromaBad = new Float32Array(nPhotos);

  for (let i = 0; i < nPhotos; i++) {
    const m = photosMeta[i];
    pL[i] = m.lab[0];
    pA[i] = m.lab[1];
    pB[i] = m.lab[2];
    pStd[i] = m.std || 35;
    const [r, g, b] = m.rgb;
    pChromaBad[i] = Math.max(0, g - Math.max(r, b)) * 1.5 + Math.max(0, b - Math.max(r, g)) * 2.0;
  }

  skeleton.root.updateMatrixWorld(true);
  const tmp = new THREE.Vector3();
  const order = [];

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const boneObj = skeleton.bones[c.bone];
    tmp.set(c.lx, c.ly, c.lz).applyMatrix4(boneObj.matrixWorld);
    c.wx = tmp.x;
    c.wy = tmp.y;
    c.wz = tmp.z;
    const [tL, tA, tB] = rgbToLab(c.rgb[0], c.rgb[1], c.rgb[2]);
    order.push({ idx: i, priority: c.priority, tL, tA, tB, wx: tmp.x, wy: tmp.y, wz: tmp.z });
  }

  order.sort((a, b) => a.priority - b.priority);

  const usedCount = new Uint16Array(nPhotos);
  const usedPos = Array.from({ length: nPhotos }, () => []);
  let totalLabErr = 0;

  for (let oi = 0; oi < order.length; oi++) {
    const item = order[oi];
    const { idx, priority, tL, tA, tB, wx, wy, wz } = item;
    // Spatial anti-duplicate distance keeps neighbors unique while preserving luminous white-face vs dark-feature contrast!
    const minDist = priority <= 1 ? 0.065 : priority === 2 ? 0.16 : priority === 3 ? 0.22 : 0.42;
    const minDistSq = minDist * minDist;

    const wL = priority <= 1 ? 3.2 : priority === 2 ? 2.4 : priority === 3 ? 2.6 : 1.55;
    // Face (p=3) strongly favors our brightest clean Maggie photos (L>=62) so eyes, nose & tear streaks pop with 0% tint!
    // Body/legs/tail/halo (p=4..5) sweep in ~920+ unique Maggie photos across her whole silhouette!
    const uniqueBonus = priority <= 1 ? 0.0 : priority === 2 ? 1.2 : priority === 3 ? 1.6 : 9.2;
    const reuseStep = priority <= 1 ? 2.2 : priority === 2 ? 3.2 : priority === 3 ? 3.4 : 16.5;

    let bestPhoto = 0;
    let bestScore = Infinity;
    let bestRawErr = 0;

    for (let p = 0; p < nPhotos; p++) {
      const dL = pL[p] - tL;
      const dA = pA[p] - tA;
      const dB = pB[p] - tB;
      const rawErr = Math.sqrt(wL * dL * dL + dA * dA + dB * dB);

      let guard = 0;
      // Pitch-dark eyes & nose (L <= 28)
      if (priority === 1 && pL[p] > 28) guard += (pL[p] - 28) * 6.0;
      // Crisp dark tear streaks, lash rims & paw pads (L <= 42)
      if (priority === 2 && tL < 45 && pL[p] > 42) guard += (pL[p] - 42) * 5.0;
      // Luminous bright creamy-white face, snout & chest ruff (L >= 63, low clutter)
      if (priority === 3 && tL > 76 && pL[p] < 63) guard += (63 - pL[p]) * 6.5;
      // Clean white lower legs/paws vs warm golden-biscuit blanket
      if (priority >= 4 && tL > 86 && pL[p] < 57) guard += (57 - pL[p]) * 2.2;

      const stdW = priority <= 1 ? 0.03 : priority === 3 ? 0.16 : 0.07;
      let score = rawErr + guard + pChromaBad[p] + pStd[p] * stdW;

      const cnt = usedCount[p];
      if (cnt === 0) {
        score -= uniqueBonus;
      } else {
        score += reuseStep * cnt * (cnt > 2 ? 1.45 : 1.0);
        const pts = usedPos[p];
        let nearestSq = Infinity;
        for (let k = 0; k < pts.length; k += 3) {
          const dx = wx - pts[k], dy = wy - pts[k + 1], dz = wz - pts[k + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < nearestSq) nearestSq = d2;
        }
        if (nearestSq < minDistSq) {
          score += 900 * (1 - Math.sqrt(nearestSq) / minDist);
        }
      }

      if (score < bestScore) {
        bestScore = score;
        bestPhoto = p;
        bestRawErr = rawErr;
      }
    }

    usedCount[bestPhoto]++;
    usedPos[bestPhoto].push(wx, wy, wz);
    totalLabErr += bestRawErr;

    const card = cards[idx];
    card.photoSlot = bestPhoto;
    const ar = photosMeta[bestPhoto].ar || 0.75;
    const sqrtAr = Math.sqrt(ar);
    card.cardW = card.baseSize * sqrtAr;
    card.cardH = card.baseSize / sqrtAr;
  }

  let uniqueUsed = 0;
  let maxReuse = 0;
  for (let p = 0; p < nPhotos; p++) {
    if (usedCount[p] > 0) uniqueUsed++;
    if (usedCount[p] > maxReuse) maxReuse = usedCount[p];
  }

  return {
    totalCards: cards.length,
    uniqueUsed,
    totalPhotos: nPhotos,
    maxReuse,
    avgLabErr: +(totalLabErr / Math.max(1, cards.length)).toFixed(1),
  };
}

// ==================== WEBGL2 2D-IN-3D BILLBOARD PHOTO CLOUD SHADER (0% TINT + NEUTRAL DEPTH CLARITY) ====================
const CLOUD_VERT = /* glsl */ `
attribute vec3 aCardPos;
attribute vec2 aCardSize;
attribute vec4 aTileInfo;
attribute float aCardIndex;

uniform float uHoverIdx;
uniform float uSizeMul;
uniform vec3 uCloudCenter;

out vec2 vUv;
out vec3 vTile;
out float vIsHover;
out float vDepthRel;

void main() {
  vUv = uv;
  vTile = aTileInfo.xyz;
  vIsHover = (abs(aCardIndex - uHoverIdx) < 0.25) ? 1.0 : 0.0;

  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 camFwd   = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);

  float ang = mix(aTileInfo.w, 0.0, vIsHover);
  float c = cos(ang);
  float s = sin(ang);
  vec2 local = position.xy * aCardSize * uSizeMul * mix(1.0, 1.32, vIsHover);
  vec2 rotLocal = vec2(local.x * c - local.y * s, local.x * s + local.y * c);

  vec3 worldPos = aCardPos + camRight * rotLocal.x + camUp * rotLocal.y + camFwd * (vIsHover * 0.045);
  vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
  vec4 centerMv = viewMatrix * vec4(uCloudCenter, 1.0);
  vDepthRel = clamp((centerMv.z - mvPos.z) / -0.55, -1.0, 1.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

const CLOUD_FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas0;
uniform sampler2D uAtlas1;
uniform sampler2D uAtlas2;
uniform sampler2D uAtlas3;

in vec2 vUv;
in vec3 vTile;
in float vIsHover;
in float vDepthRel;

out vec4 fragColor;

vec3 sampleAtlas(int aIdx, vec2 uv) {
  if (aIdx == 0) return texture(uAtlas0, uv).rgb;
  if (aIdx == 1) return texture(uAtlas1, uv).rgb;
  if (aIdx == 2) return texture(uAtlas2, uv).rgb;
  return texture(uAtlas3, uv).rgb;
}

void main() {
  vec2 centered = abs(vUv - 0.5);
  float radius = 0.075;
  vec2 q = centered - (vec2(0.5) - vec2(radius));
  float cornerDist = length(max(q, 0.0)) - radius;
  if (cornerDist > 0.0) discard;

  const float INV_GRID = 1.0 / 16.0;
  const float PAD = 0.85 / 2048.0;
  vec2 photoUv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 atlasUv = vec2(
    vTile.y * INV_GRID + PAD + photoUv.x * (INV_GRID - 2.0 * PAD),
    1.0 - (vTile.z * INV_GRID + PAD + photoUv.y * (INV_GRID - 2.0 * PAD))
  );

  // 100% RAW, UNTINTED MAGGIE PHOTO PIXEL!
  int aIdx = int(floor(vTile.x + 0.5));
  vec3 color = sampleAtlas(aIdx, atlasUv);

  // Pure neutral luminance depth separation (0% hue tint!) so front face/snout/paws pop cleanly from back torso
  float depthShade = mix(0.88, 1.02, vDepthRel * 0.5 + 0.5);
  color *= mix(depthShade, 1.04, vIsHover);

  float edgeDist = -cornerDist;
  if (vIsHover > 0.5 && edgeDist < 0.055) {
    color = mix(color, vec3(1.0, 0.97, 0.90), 0.92);
  } else if (edgeDist < 0.016) {
    color *= 0.90;
  }

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

export function createMaggieHologramCloud(skeleton, photosMeta, atlases) {
  const cards = buildMaggieCloudCards(skeleton);
  const stats = assignPhotosToCloud(cards, skeleton, photosMeta);
  const count = cards.length;

  const basePlane = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = basePlane.index;
  geo.attributes.position = basePlane.attributes.position;
  geo.attributes.uv = basePlane.attributes.uv;
  geo.instanceCount = count;

  const posArr = new Float32Array(count * 3);
  const sizeArr = new Float32Array(count * 2);
  const tileArr = new Float32Array(count * 4);
  const idxArr = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const c = cards[i];
    posArr[i * 3] = c.wx;
    posArr[i * 3 + 1] = c.wy;
    posArr[i * 3 + 2] = c.wz;

    sizeArr[i * 2] = c.cardW;
    sizeArr[i * 2 + 1] = c.cardH;

    const slot = c.photoSlot;
    tileArr[i * 4] = slot >> 8;
    tileArr[i * 4 + 1] = (slot & 255) & 15;
    tileArr[i * 4 + 2] = (slot & 255) >> 4;
    tileArr[i * 4 + 3] = c.tilt;

    idxArr[i] = i;
  }

  const posAttr = new THREE.InstancedBufferAttribute(posArr, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const sizeAttr = new THREE.InstancedBufferAttribute(sizeArr, 2);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('aCardPos', posAttr);
  geo.setAttribute('aCardSize', sizeAttr);
  geo.setAttribute('aTileInfo', new THREE.InstancedBufferAttribute(tileArr, 4));
  geo.setAttribute('aCardIndex', new THREE.InstancedBufferAttribute(idxArr, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 25);

  const uniforms = {
    uAtlas0: { value: atlases[0] },
    uAtlas1: { value: atlases[1] },
    uAtlas2: { value: atlases[2] },
    uAtlas3: { value: atlases[3] },
    uHoverIdx: { value: -1 },
    uSizeMul: { value: 1.0 },
    uCloudCenter: { value: new THREE.Vector3(0, 0.56, 0.05) },
  };

  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    uniforms,
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.name = 'MaggieHologramCloud';

  const settings = { airiness: 1.0 };
  const tmpTgt = new THREE.Vector3();

  function impulseAtPoint(worldPoint, strength = 0.65, radius = 0.38) {
    const r2 = radius * radius;
    for (let i = 0; i < count; i++) {
      const c = cards[i];
      const dx = c.wx - worldPoint.x;
      const dy = c.wy - worldPoint.y;
      const dz = c.wz - worldPoint.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r2 && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const f = (1 - d / radius) * strength;
        c.vx += (dx / d) * f;
        c.vy += (dy / d + 0.35) * f;
        c.vz += (dz / d) * f;
      }
    }
  }

  function update(dt) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    const t = skeleton.state.time;
    const isScattered = skeleton.state.scattered;
    const blinkAmt = skeleton.state.blinkAmt;
    const squintAmt = skeleton.state.squintAmt;
    const tongueAmt = skeleton.state.tongueAmt;
    const air = settings.airiness;
    const bones = skeleton.bones;

    skeleton.getBodyWorldPosition(uniforms.uCloudCenter.value);

    for (let i = 0; i < count; i++) {
      const c = cards[i];
      let visW = 1.0;
      let visH = 1.0;

      if (isScattered) {
        const orbitAng = t * 0.22 + c.phase * 0.5;
        const cos = Math.cos(orbitAng * 0.15);
        const sin = Math.sin(orbitAng * 0.15);
        tmpTgt.set(
          c.scatterPos.x * cos - c.scatterPos.z * sin,
          c.scatterPos.y + Math.sin(t * c.freq + c.phase) * 0.12,
          c.scatterPos.x * sin + c.scatterPos.z * cos
        );
      } else {
        const boneObj = bones[c.bone];
        let lx = c.lx;
        let ly = c.ly;
        let lz = c.lz;

        if (c.special === 'eye') {
          // Iconic sunbeam squint (image_2.png): bold, unmistakable dark horizontal slits!
          ly = c.ly * (1 - squintAmt * 0.78);
          lx = c.lx * (1 + squintAmt * 0.42);
          lz = c.lz + squintAmt * 0.012;
          visW = 1 + squintAmt * 0.14;
          visH = 1 - squintAmt * 0.30;
        } else if (c.special === 'catchlight') {
          const hide = Math.max(blinkAmt, squintAmt);
          visW = Math.max(0.001, 1 - hide);
          visH = visW;
        } else if (c.special === 'lid') {
          // Lid ONLY closes on actual blinks & peaceful sleeping Side Flop — NEVER hides squint slits!
          visW = Math.max(0.001, blinkAmt);
          visH = Math.max(0.001, blinkAmt);
          ly = c.ly + (1 - blinkAmt) * 0.026;
        } else if (c.special === 'tongue') {
          visW = Math.max(0.001, tongueAmt);
          visH = visW;
        }

        tmpTgt.set(lx, ly, lz).applyMatrix4(boneObj.matrixWorld);

        const drift = c.driftAmp * air;
        tmpTgt.x += Math.sin(t * c.freq + c.phase) * drift;
        tmpTgt.y += Math.cos(t * c.freq * 0.85 + c.phase * 1.3) * drift * 1.15;
        tmpTgt.z += Math.sin(t * c.freq * 0.72 + c.phase * 0.7) * drift;
      }

      c.vx *= Math.exp(-6.5 * safeDt);
      c.vy *= Math.exp(-6.5 * safeDt);
      c.vz *= Math.exp(-6.5 * safeDt);
      c.wx += c.vx * safeDt;
      c.wy += c.vy * safeDt;
      c.wz += c.vz * safeDt;

      const lambda = isScattered ? 2.4 : c.springLambda;
      const pull = 1 - Math.exp(-lambda * safeDt);
      c.wx += (tmpTgt.x - c.wx) * pull;
      c.wy += (tmpTgt.y - c.wy) * pull;
      c.wz += (tmpTgt.z - c.wz) * pull;

      if (c.wy < 0.022) c.wy = 0.022;

      posArr[i * 3] = c.wx;
      posArr[i * 3 + 1] = c.wy;
      posArr[i * 3 + 2] = c.wz;

      if (c.special) {
        sizeArr[i * 2] = c.cardW * visW;
        sizeArr[i * 2 + 1] = c.cardH * visH;
      }
    }

    posAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  }

  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const camFwd = new THREE.Vector3();
  const toCard = new THREE.Vector3();
  const hitPt = new THREE.Vector3();

  function pickCard(ray, camera) {
    camera.matrixWorld.extractBasis(camRight, camUp, camFwd);
    const denom = ray.direction.dot(camFwd);
    if (Math.abs(denom) < 1e-5) return null;

    const sizeMul = uniforms.uSizeMul.value;
    let bestIdx = -1;
    let bestDist = Infinity;
    const bestPoint = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const c = cards[i];
      const halfW = sizeArr[i * 2] * sizeMul * 0.52;
      const halfH = sizeArr[i * 2 + 1] * sizeMul * 0.52;
      if (halfW < 0.004) continue;

      toCard.set(c.wx - ray.origin.x, c.wy - ray.origin.y, c.wz - ray.origin.z);
      const tHit = toCard.dot(camFwd) / denom;
      if (tHit <= 0.02 || tHit >= bestDist) continue;

      hitPt.copy(ray.origin).addScaledVector(ray.direction, tHit);
      const dx = hitPt.x - c.wx;
      const dy = hitPt.y - c.wy;
      const dz = hitPt.z - c.wz;
      const localX = dx * camRight.x + dy * camRight.y + dz * camRight.z;
      const localY = dx * camUp.x + dy * camUp.y + dz * camUp.z;

      if (Math.abs(localX) <= halfW && Math.abs(localY) <= halfH) {
        bestDist = tHit;
        bestIdx = i;
        bestPoint.copy(hitPt);
      }
    }

    if (bestIdx < 0) return null;
    const card = cards[bestIdx];
    return {
      cardIndex: bestIdx,
      card,
      photo: photosMeta[card.photoSlot],
      point: bestPoint,
      distance: bestDist,
    };
  }

  return { mesh, cards, stats, uniforms, settings, update, pickCard, impulseAtPoint };
}
