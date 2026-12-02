// Shifting 2D-in-3D Holographic Photo Cloud of Maggie!
// ~1,800 real, un-stretched, untinted (0% tint) Maggie photographs floating in true 3D depth.
// Every photo faces the camera cleanly at its true natural aspect ratio (portrait/landscape/square),
// springs organically between poses (Roam, Walk, Sit, Roll Over, Nap, Scatter), ripples under petting,
// and lets you click ANY floating Maggie photo to open it in HD.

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

const BRIGHT_WHITE = [232, 228, 218];
const CREAM_WHITE  = [216, 208, 194];
const LIGHT_FAWN   = [198, 176, 144];
const WARM_FAWN    = [178, 144, 102];
const ROSY_PINK    = [202, 126, 118];
const TONGUE_PINK  = [206, 114, 114];
const TEAR_STREAK  = [108, 72, 52];
const DARK_RIM     = [36, 28, 22];
const DEEP_DARK    = [14, 12, 11];
const BELLY_BLUSH  = [196, 154, 136];

function buildMaggieCloudCards(skeleton) {
  const rand = mulberry32(20261203);
  const cards = [];

  function addCard({ bone, lx, ly, lz, rgb, priority, size, region, isHalo = false, special = null }) {
    const sAng = rand() * Math.PI * 2;
    const sRad = 1.25 + rand() * 2.15;
    const sY = 0.25 + rand() * 1.95;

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
      driftAmp: isHalo ? 0.034 + rand() * 0.022 : priority <= 1 ? 0.002 : 0.009 + rand() * 0.010,
      tilt: (rand() - 0.5) * 0.16,
      springLambda: isHalo ? 2.6 + rand() * 1.8 : priority <= 1 ? 14.0 : 5.0 + rand() * 4.2,
      scatterPos: new THREE.Vector3(Math.cos(sAng) * sRad, sY, Math.sin(sAng) * sRad),
      wx: 0, wy: 0, wz: 0,
      vx: 0, vy: 0, vz: 0,
      photoSlot: 0,
      cardW: size,
      cardH: size,
    });
  }

  function sampleLoftCloud({ bone, rings, axis = 'z', count, sizeRange, region, colorFn, volumeJitter = 0.014, haloCount = 0, excludeFn = null }) {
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

      const radialScale = isHalo ? 1.18 + rand() * 0.26 : 0.86 + rand() * 0.20;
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
      const size = (sizeRange[0] + rand() * (sizeRange[1] - sizeRange[0])) * (isHalo ? 0.72 : 1.0);
      addCard({ bone, lx, ly, lz, rgb, priority: isHalo ? 5 : priority, size, region, isHalo });
    }
  }

  // ==================== 1. UNMISTAKABLE BIG DARK SOULFUL EYES + SPARKLE CATCHLIGHT ====================
  function addEyeCluster(boneName, signX, region) {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const n = 24;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      addCard({
        bone: boneName,
        lx: Math.cos(theta) * r * 0.043,
        ly: y * 0.045,
        lz: Math.sin(theta) * r * 0.036,
        rgb: DEEP_DARK,
        priority: 1,
        size: 0.025 + rand() * 0.005,
        region,
      });
    }
    // Delicate bright white Maggie photo sparkling right on upper-front eye catchlight!
    addCard({
      bone: boneName,
      lx: signX * 0.010 + 0.008,
      ly: 0.020,
      lz: 0.042,
      rgb: BRIGHT_WHITE,
      priority: 0,
      size: 0.018,
      region,
      special: 'catchlight',
    });
    // Creamy eyelid cards that drift cleanly over eyes when blinking or napping
    const lidBone = signX > 0 ? 'lidL' : 'lidR';
    for (let i = 0; i < 8; i++) {
      const u = (i / 7) * 2 - 1;
      addCard({
        bone: lidBone,
        lx: u * 0.038,
        ly: 0.024 - Math.abs(u) * 0.012,
        lz: 0.042 - Math.abs(u) * 0.008,
        rgb: CREAM_WHITE,
        priority: 3,
        size: 0.026,
        region,
        special: 'lid',
      });
    }
  }
  addEyeCluster('eyeL', 1, 'Left Eye');
  addEyeCluster('eyeR', -1, 'Right Eye');

  // ==================== 2. UNMISTAKABLE JET-DARK LEATHER NOSE ====================
  {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const n = 26;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      addCard({
        bone: 'nose',
        lx: Math.cos(theta) * r * 0.049,
        ly: y * 0.036,
        lz: Math.sin(theta) * r * 0.032,
        rgb: DEEP_DARK,
        priority: 1,
        size: 0.026 + rand() * 0.005,
        region: 'Nose',
      });
    }
  }

  // ==================== 3. HAPPY ROSY PINK TONGUE ====================
  for (let i = 0; i < 12; i++) {
    const f = i / 11;
    addCard({
      bone: 'tongue',
      lx: ((i % 3) - 1) * 0.016 * (1 - f * 0.35),
      ly: -0.008 - f * 0.036,
      lz: f * 0.11,
      rgb: TONGUE_PINK,
      priority: 2,
      size: 0.026,
      region: 'Happy Tongue',
      special: 'tongue',
    });
  }

  // ==================== 4. LUMINOUS CREAMY-WHITE FACE, CHEEKS, TEAR STREAKS & SLENDER SNOUT ====================
  // Strictly clears orbital buffer around eyes & nose so eyes/nose NEVER get hidden behind big cheek cards!
  sampleLoftCloud({
    bone: 'head',
    axis: 'z',
    count: 340,
    haloCount: 16,
    sizeRange: [0.036, 0.049],
    volumeJitter: 0.008,
    region: 'Face & Snout',
    excludeFn: (x, y, z) => {
      const absX = Math.abs(x);
      if (Math.hypot(absX - 0.088, y - 0.078, z - 0.132) < 0.068) return true;
      if (Math.hypot(x, y - 0.026, z - 0.328) < 0.056) return true;
      return false;
    },
    rings: [
      { z: -0.16, y: 0.056, rx: 0.125, ry: 0.122 },
      { z: -0.06, y: 0.072, rx: 0.174, ry: 0.164 },
      { z:  0.03, y: 0.068, rx: 0.178, ry: 0.162 },
      { z:  0.10, y: 0.050, rx: 0.148, ry: 0.132 },
      { z:  0.15, y: 0.030, rx: 0.112, ry: 0.095 },
      { z:  0.22, y: 0.018, rx: 0.082, ry: 0.072 },
      { z:  0.29, y: 0.016, rx: 0.055, ry: 0.050 },
    ],
    colorFn: (x, y, z) => {
      const absX = Math.abs(x);
      // Delicate dark rim right around eye edge
      const dEye = Math.hypot(absX - 0.088, y - 0.078, z - 0.132);
      if (dEye < 0.079) return { rgb: DARK_RIM, priority: 2 };
      // Subtle dark mouth line along lower snout
      if (z > 0.17 && z < 0.285 && y < -0.024 && y > -0.050 && absX > 0.014) {
        return { rgb: DARK_RIM, priority: 2 };
      }
      const backWarm = Math.max(0, Math.min(1, (-z + 0.01) / 0.18)) * Math.max(0, Math.min(1, (y + 0.01) / 0.15));
      const frontBright = Math.max(0, Math.min(1, (z - 0.02) / 0.18));
      let rgb = mixRGB(CREAM_WHITE, WARM_FAWN, backWarm * 0.78);
      rgb = mixRGB(rgb, BRIGHT_WHITE, frontBright * 0.65);
      return { rgb, priority: 3 };
    },
  });

  // Iconic warm amber-brown tear streaks curving down from inner eye corners
  for (const signX of [1, -1]) {
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      addCard({
        bone: 'head',
        lx: signX * (0.060 - f * 0.010),
        ly: 0.038 - f * 0.044,
        lz: 0.156 + f * 0.034,
        rgb: TEAR_STREAK,
        priority: 2,
        size: 0.026,
        region: 'Face & Snout',
      });
    }
  }

  // ==================== 5. ICONIC GIANT V-SHAPED RADAR EARS (ROSY PINK INNER + CREAM RIM + FAWN OUTER) ====================
  function addRadarEarCloud(boneName, mirrorX, region) {
    const height = 0.39;
    const baseW = 0.21;
    const count = 136;
    for (let k = 0; k < count; k++) {
      const v = 1 - Math.sqrt(1 - (k + 0.5) / count);
      const rootBlend = v < 0.16 ? 0.66 + 0.34 * Math.sin((v / 0.16) * Math.PI * 0.5) : 1.0;
      const taper = Math.sin(Math.pow(1 - Math.max(0, (v - 0.08) / 0.92), 0.78) * Math.PI * 0.56);
      const hw = (baseW * 0.5) * rootBlend * Math.max(0.11, taper);

      const s = rand() * 2 - 1;
      const isInner = k % 2 === 0;
      const lx = mirrorX * (0.012 * Math.sin(v * Math.PI) + 0.012 * v * v) + s * hw;
      const ly = v * height - 0.025;
      const cup = (1 - s * s) * Math.sin(v * Math.PI * 0.92);
      const lz = -0.022 * v * v - 0.026 * cup + (isInner ? 0.016 : -0.018) + (rand() - 0.5) * 0.006;

      let rgb, priority;
      if (isInner) {
        const edgeDist = 1 - Math.abs(s);
        const pinkMask = Math.min(1, Math.max(0, (edgeDist - 0.22) / 0.36)) * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.90);
        rgb = mixRGB(BRIGHT_WHITE, ROSY_PINK, pinkMask);
        priority = pinkMask > 0.32 ? 2 : 3;
      } else {
        rgb = mixRGB(LIGHT_FAWN, WARM_FAWN, Math.min(1, v * 1.1));
        priority = 3;
      }

      addCard({
        bone: boneName,
        lx, ly, lz,
        rgb,
        priority,
        size: 0.039 + rand() * 0.014,
        region,
      });
    }
  }
  addRadarEarCloud('earL', 1, 'Left Radar Ear');
  addRadarEarCloud('earR', -1, 'Right Radar Ear');

  // ==================== 6. NECK & TORSO (AIRY FLOATING HOLOGRAM CLOUD) ====================
  sampleLoftCloud({
    bone: 'neck',
    axis: 'y',
    count: 96,
    haloCount: 6,
    sizeRange: [0.048, 0.064],
    volumeJitter: 0.014,
    region: 'Neck & Ruff',
    rings: [
      { y: -0.09, z: -0.02, rx: 0.144, ry: 0.156 },
      { y:  0.02, z:  0.03, rx: 0.126, ry: 0.138 },
      { y:  0.14, z:  0.08, rx: 0.114, ry: 0.124 },
      { y:  0.24, z:  0.11, rx: 0.106, ry: 0.114 },
    ],
    colorFn: (x, y, z, ny, nz) => {
      const backMask = Math.max(0, Math.min(1, (-nz + 0.15) * 0.85));
      return { rgb: mixRGB(BRIGHT_WHITE, WARM_FAWN, backMask * 0.82), priority: 4 };
    },
  });

  sampleLoftCloud({
    bone: 'body',
    axis: 'z',
    count: 420,
    haloCount: 30,
    sizeRange: [0.056, 0.076],
    volumeJitter: 0.020,
    region: 'Torso & Coat',
    rings: [
      { z: -0.44, y: 0.03, rx: 0.118, ry: 0.128 },
      { z: -0.32, y: 0.03, rx: 0.164, ry: 0.164 },
      { z: -0.16, y: 0.04, rx: 0.140, ry: 0.142 },
      { z:  0.02, y: 0.02, rx: 0.162, ry: 0.174 },
      { z:  0.18, y: 0.00, rx: 0.174, ry: 0.204 },
      { z:  0.34, y: 0.02, rx: 0.150, ry: 0.172 },
      { z:  0.41, y: 0.05, rx: 0.105, ry: 0.114 },
    ],
    colorFn: (x, y, z, ny) => {
      if (ny < -0.45 && z < 0.14 && z > -0.34) {
        return { rgb: mixRGB(CREAM_WHITE, BELLY_BLUSH, 0.72), priority: 4 };
      }
      const dorsalMask = Math.max(0, Math.min(1, (ny + 0.12) / 0.88)) * Math.max(0, Math.min(1, (0.26 - z) / 0.34));
      const chestBright = Math.max(0, Math.min(1, (z - 0.18) / 0.22));
      let rgb = mixRGB(CREAM_WHITE, WARM_FAWN, dorsalMask * 0.92);
      rgb = mixRGB(rgb, BRIGHT_WHITE, chestBright * 0.55);
      return { rgb, priority: 4 };
    },
  });

  // ==================== 7. FOUR SLENDER ARTICULATED LEGS & PAWS ====================
  function addLegCloud(prefix, isBack, sideName) {
    sampleLoftCloud({
      bone: `${prefix}_up`,
      axis: 'y',
      count: isBack ? 56 : 48,
      haloCount: 3,
      sizeRange: [0.044, 0.058],
      volumeJitter: 0.011,
      region: `${sideName} Leg`,
      rings: isBack
        ? [
            { y:  0.05, z: 0.01, rx: 0.078, ry: 0.100 },
            { y: -0.09, z: 0.02, rx: 0.068, ry: 0.084 },
            { y: -0.26, z: -0.01, rx: 0.044, ry: 0.048 },
          ]
        : [
            { y:  0.04, z: 0.00, rx: 0.066, ry: 0.074 },
            { y: -0.10, z: 0.00, rx: 0.056, ry: 0.060 },
            { y: -0.26, z: -0.005, rx: 0.042, ry: 0.044 },
          ],
      colorFn: (x, y, z, ny, nz, v) => ({ rgb: mixRGB(LIGHT_FAWN, CREAM_WHITE, v * 0.78), priority: 4 }),
    });

    sampleLoftCloud({
      bone: `${prefix}_lo`,
      axis: 'y',
      count: 42,
      haloCount: 2,
      sizeRange: [0.036, 0.048],
      volumeJitter: 0.009,
      region: `${sideName} Leg`,
      rings: [
        { y:  0.01, z: 0.00, rx: 0.040, ry: 0.044 },
        { y: -0.13, z: isBack ? -0.010 : 0.004, rx: 0.036, ry: 0.038 },
        { y: -0.27, z: 0.008, rx: 0.032, ry: 0.034 },
      ],
      colorFn: () => ({ rgb: BRIGHT_WHITE, priority: 4 }),
    });

    const pawBone = prefix.replace('leg', 'paw');
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const under = i < 4;
      addCard({
        bone: pawBone,
        lx: Math.cos(ang) * 0.036 * (under ? 0.6 : 1),
        ly: under ? -0.024 : (rand() - 0.35) * 0.030,
        lz: Math.sin(ang) * 0.050 * (under ? 0.6 : 1),
        rgb: under ? DARK_RIM : BRIGHT_WHITE,
        priority: under ? 3 : 4,
        size: 0.034 + rand() * 0.010,
        region: `${sideName} Paw`,
      });
    }
  }
  addLegCloud('legFL', false, 'Front Left');
  addLegCloud('legFR', false, 'Front Right');
  addLegCloud('legBL', true, 'Back Left');
  addLegCloud('legBR', true, 'Back Right');

  // ==================== 8. WAGGING SICKLE TAIL ====================
  const tailDefs = [
    ['tail1', 28, [0.044, 0.034], 0.25],
    ['tail2', 24, [0.034, 0.023], 0.55],
    ['tail3', 20, [0.022, 0.011], 0.90],
  ];
  for (const [bName, cnt, [r0, r1], tipW] of tailDefs) {
    sampleLoftCloud({
      bone: bName,
      axis: 'y',
      count: cnt,
      haloCount: 2,
      sizeRange: [0.036, 0.048],
      volumeJitter: 0.008,
      region: 'Wagging Tail',
      rings: [
        { y: -0.01, z: 0.00, rx: r0, ry: r0 },
        { y:  0.15, z: bName === 'tail1' ? -0.03 : 0.03, rx: r1, ry: r1 },
      ],
      colorFn: () => ({ rgb: mixRGB(WARM_FAWN, BRIGHT_WHITE, tipW), priority: 4 }),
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
    const minDist = priority <= 1 ? 0.075 : priority === 2 ? 0.22 : 0.46;
    const minDistSq = minDist * minDist;

    const wL = priority <= 1 ? 2.8 : priority === 2 ? 1.8 : 1.55;
    // Keep face & eyes super color-faithful while body/halo sweeps in nearly all 950 unique Maggie photos!
    const uniqueBonus = priority <= 1 ? 0.0 : priority === 2 ? 2.2 : priority === 3 ? 3.8 : 7.5;
    const reuseStep = priority <= 1 ? 2.8 : priority === 2 ? 6.0 : priority === 3 ? 10.5 : 15.0;

    let bestPhoto = 0;
    let bestScore = Infinity;
    let bestRawErr = 0;

    for (let p = 0; p < nPhotos; p++) {
      const dL = pL[p] - tL;
      const dA = pA[p] - tA;
      const dB = pB[p] - tB;
      const rawErr = Math.sqrt(wL * dL * dL + dA * dA + dB * dB);

      let guard = 0;
      if (priority === 1 && pL[p] > 32) guard += (pL[p] - 32) * 4.5;
      if (priority === 3 && tL > 72 && pL[p] < 60) guard += (60 - pL[p]) * 2.8;
      if (priority >= 4 && tL > 72 && pL[p] < 54) guard += (54 - pL[p]) * 2.0;

      let score = rawErr + guard + pChromaBad[p] + pStd[p] * (priority <= 1 ? 0.03 : 0.09);

      const cnt = usedCount[p];
      if (cnt === 0) {
        score -= uniqueBonus;
      } else {
        score += reuseStep * cnt * (cnt > 2 ? 1.55 : 1.0);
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
  // Relative depth across Maggie's hologram (+1 = closest front cards, -1 = far back cards)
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
    // Whisper-thin neutral edge definition so overlapping 2D photographs read clearly as crisp layered prints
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
    uCloudCenter: { value: new THREE.Vector3(0, 0.72, 0.05) },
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
    const safeDt = Math.min(dt, 0.05);
    const t = skeleton.state.time;
    const isScattered = skeleton.state.scattered;
    const blinkAmt = skeleton.state.blinkAmt;
    const tongueAmt = skeleton.state.tongueAmt;
    const air = settings.airiness;
    const bones = skeleton.bones;

    skeleton.getBodyWorldPosition(uniforms.uCloudCenter.value);

    for (let i = 0; i < count; i++) {
      const c = cards[i];
      let visScale = 1.0;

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
        let ly = c.ly;
        if (c.special === 'lid') {
          visScale = Math.max(0.001, blinkAmt);
          ly = c.ly + (1 - blinkAmt) * 0.032;
        } else if (c.special === 'tongue') {
          visScale = Math.max(0.001, tongueAmt);
        }
        tmpTgt.set(c.lx, ly, c.lz).applyMatrix4(boneObj.matrixWorld);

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

      if (c.wy < 0.025) c.wy = 0.025;

      posArr[i * 3] = c.wx;
      posArr[i * 3 + 1] = c.wy;
      posArr[i * 3 + 2] = c.wz;

      if (c.special === 'lid' || c.special === 'tongue') {
        sizeArr[i * 2] = c.cardW * visScale;
        sizeArr[i * 2 + 1] = c.cardH * visScale;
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
