// Smooth, anatomically sculpted 3D Maggie geometry with conformal arc-length square photo-tile UVs
// Coordinates: +Y up, +Z forward (nose), +X Maggie's left. Standing paws rest cleanly on y = 0.

import * as THREE from 'three';

/**
 * Build a smooth anatomical loft mesh from cross-section rings.
 * Supports optional shifted closure poles (`capStartOffset`, `capEndOffset`) so tiny poles tuck cleanly
 * inside adjacent joints (neck, nose, tail, torso) — ZERO visible polar starburst distortion!
 */
export function buildLoftPart({
  rings,
  radialSegs = 28,
  tileSize = 0.044,
  axis = 'z',
  minCols = 6,
  minRows = 4,
  closeStart = true,
  closeEnd = true,
  capStartOffset = null, // optional [dx, dy, dz] to tuck start pole inside adjacent joint
  capEndOffset = null,   // optional [dx, dy, dz] to tuck end pole inside adjacent joint
  uvColsOverride = null,
  uvRowsOverride = null,
}) {
  const work = rings.map((r) => ({
    x: r.x || 0,
    y: r.y || 0,
    z: r.z || 0,
    rx: r.rx,
    ry: r.ry,
    topScale: r.topScale ?? 1.0,
    botScale: r.botScale ?? 1.0,
    pinchTop: r.pinchTop ?? 0.0,
    pinchBot: r.pinchBot ?? 0.0,
    flatBot: r.flatBot ?? 0.0,
    skewY: r.skewY ?? 0.0,
  }));

  const fullRings = [];
  if (closeStart) {
    const r0 = work[0];
    const r1 = work[1] || r0;
    const dx = r0.x - r1.x, dy = r0.y - r1.y, dz = r0.z - r1.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const capPush = Math.min(r0.rx, r0.ry) * 0.34;
    const ox = capStartOffset ? capStartOffset[0] : (dx / len) * capPush;
    const oy = capStartOffset ? capStartOffset[1] : (dy / len) * capPush;
    const oz = capStartOffset ? capStartOffset[2] : (dz / len) * capPush;
    fullRings.push({
      ...r0,
      x: r0.x + ox, y: r0.y + oy, z: r0.z + oz,
      rx: Math.max(0.002, r0.rx * 0.08),
      ry: Math.max(0.002, r0.ry * 0.08),
    });
    fullRings.push({
      ...r0,
      x: r0.x + ox * 0.52, y: r0.y + oy * 0.52, z: r0.z + oz * 0.52,
      rx: r0.rx * 0.65,
      ry: r0.ry * 0.65,
    });
  }
  for (const r of work) fullRings.push(r);
  if (closeEnd) {
    const rn = work[work.length - 1];
    const rp = work[work.length - 2] || rn;
    const dx = rn.x - rp.x, dy = rn.y - rp.y, dz = rn.z - rp.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const capPush = Math.min(rn.rx, rn.ry) * 0.34;
    const ox = capEndOffset ? capEndOffset[0] : (dx / len) * capPush;
    const oy = capEndOffset ? capEndOffset[1] : (dy / len) * capPush;
    const oz = capEndOffset ? capEndOffset[2] : (dz / len) * capPush;
    fullRings.push({
      ...rn,
      x: rn.x + ox * 0.52, y: rn.y + oy * 0.52, z: rn.z + oz * 0.52,
      rx: rn.rx * 0.65,
      ry: rn.ry * 0.65,
    });
    fullRings.push({
      ...rn,
      x: rn.x + ox, y: rn.y + oy, z: rn.z + oz,
      rx: Math.max(0.002, rn.rx * 0.08),
      ry: Math.max(0.002, rn.ry * 0.08),
    });
  }

  const vCum = [0];
  let avgPerim = 0;
  let perimWeight = 0;
  for (let i = 0; i < fullRings.length; i++) {
    const r = fullRings[i];
    const perim = Math.PI * (3 * (r.rx + r.ry) - Math.sqrt((3 * r.rx + r.ry) * (r.rx + 3 * r.ry)));
    if (i > 0) {
      const prev = fullRings[i - 1];
      const seg = Math.hypot(r.x - prev.x, r.y - prev.y, r.z - prev.z);
      vCum.push(vCum[i - 1] + seg);
      avgPerim += perim * seg;
      perimWeight += seg;
    }
  }
  const totalLen = Math.max(0.001, vCum[vCum.length - 1]);
  avgPerim = perimWeight > 0 ? avgPerim / perimWeight : 0.2;

  const cols = uvColsOverride || Math.max(minCols, Math.round(avgPerim / tileSize));
  const rows = uvRowsOverride || Math.max(minRows, Math.round(totalLen / tileSize));

  const ringCount = fullRings.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  function evalRingPoint(r, theta) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    let lx = c * r.rx;
    let ly = s * r.ry;

    if (s > 0) {
      ly *= r.topScale;
      if (r.pinchTop) lx *= 1 - r.pinchTop * Math.pow(s, 1.5);
    } else {
      ly *= r.botScale;
      if (r.pinchBot) lx *= 1 - r.pinchBot * Math.pow(-s, 1.5);
      if (r.flatBot) ly = ly * (1 - r.flatBot * 0.45 * (-s));
    }
    ly += r.skewY * (1 - Math.abs(c));

    if (axis === 'z') {
      return [r.x + lx, r.y + ly, r.z];
    }
    return [r.x + lx, r.y, r.z + ly];
  }

  for (let i = 0; i < ringCount; i++) {
    const v = vCum[i] / totalLen;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const [px, py, pz] = evalRingPoint(fullRings[i], theta);
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (axis === 'z') {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Verify outward winding
  const posAttr = geometry.attributes.position;
  const normAttr = geometry.attributes.normal;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < posAttr.count; i++) {
    cx += posAttr.getX(i); cy += posAttr.getY(i); cz += posAttr.getZ(i);
  }
  cx /= posAttr.count; cy /= posAttr.count; cz /= posAttr.count;
  let dotSum = 0;
  for (let i = 0; i < posAttr.count; i += 3) {
    dotSum +=
      (posAttr.getX(i) - cx) * normAttr.getX(i) +
      (posAttr.getY(i) - cy) * normAttr.getY(i) +
      (posAttr.getZ(i) - cz) * normAttr.getZ(i);
  }
  if (dotSum < 0) {
    const idx = geometry.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
    geometry.index.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  function sampleCell(col, row) {
    const u = (col + 0.5) / cols;
    const v = (row + 0.5) / rows;
    const targetLen = v * totalLen;
    let ri = 0;
    while (ri < ringCount - 2 && vCum[ri + 1] < targetLen) ri++;
    const segLen = Math.max(1e-5, vCum[ri + 1] - vCum[ri]);
    const t = Math.max(0, Math.min(1, (targetLen - vCum[ri]) / segLen));
    const rA = fullRings[ri];
    const rB = fullRings[ri + 1];
    const interp = {
      x: rA.x + (rB.x - rA.x) * t,
      y: rA.y + (rB.y - rA.y) * t,
      z: rA.z + (rB.z - rA.z) * t,
      rx: rA.rx + (rB.rx - rA.rx) * t,
      ry: rA.ry + (rB.ry - rA.ry) * t,
      topScale: rA.topScale + (rB.topScale - rA.topScale) * t,
      botScale: rA.botScale + (rB.botScale - rA.botScale) * t,
      pinchTop: rA.pinchTop + (rB.pinchTop - rA.pinchTop) * t,
      pinchBot: rA.pinchBot + (rB.pinchBot - rA.pinchBot) * t,
      flatBot: rA.flatBot + (rB.flatBot - rA.flatBot) * t,
      skewY: rA.skewY + (rB.skewY - rA.skewY) * t,
    };
    const theta = u * Math.PI * 2;
    const p = evalRingPoint(interp, theta);
    const localPos = new THREE.Vector3(p[0], p[1], p[2]);
    const center = new THREE.Vector3(interp.x, interp.y, interp.z);
    const localNormal = localPos.clone().sub(center).normalize();
    return { localPos, localNormal, u, v, theta };
  }

  return { geometry, cols, rows, sampleCell };
}

/**
 * Maggie's iconic tall, cupped, rounded-point triangular radar ear!
 * Tapered smoothly at the base (v=0) so the ear root embeds seamlessly into her skull with zero corner overhang!
 */
export function buildRadarEarParts({
  height = 0.37,
  baseWidth = 0.195,
  depth = 0.036,
  tileSize = 0.036,
  mirrorX = 1,
}) {
  const segU = 14;
  const segV = 18;

  // Smooth leaf/teardrop outline: gently rounded/narrowed right at the skull attachment root (v=0..0.14),
  // widest around v=0.18, then gracefully tapering into Maggie's signature rounded triangular tip!
  function halfWidth(v) {
    const rootBlend = v < 0.16 ? 0.62 + 0.38 * Math.sin((v / 0.16) * Math.PI * 0.5) : 1.0;
    const taper = Math.sin(Math.pow(1 - Math.max(0, (v - 0.10) / 0.90), 0.78) * Math.PI * 0.56);
    const tipRound = Math.sqrt(Math.max(0.015, 1 - Math.pow(Math.max(0, (v - 0.85) / 0.15), 2)));
    return (baseWidth * 0.5) * rootBlend * Math.max(0.11, taper) * (v > 0.85 ? tipRound : 1.0);
  }

  function centerOffsetX(v) {
    return mirrorX * (0.010 * Math.sin(v * Math.PI) + 0.012 * v * v);
  }

  function evalEarPoint(u, v, isInner) {
    const s = u * 2 - 1;
    const hw = halfWidth(v);
    const x = centerOffsetX(v) + s * hw;
    const y = v * height - 0.032; // embed root slightly into skull crown!
    const cup = (1 - s * s) * Math.sin(v * Math.PI * 0.92);
    const thick = (0.012 + 0.014 * (1 - v)) * Math.sqrt(Math.max(0.04, 1 - s * s * 0.96));
    const baseCurveZ = -0.024 * Math.pow(v, 1.8);
    const z = isInner
      ? baseCurveZ - depth * 0.82 * cup + thick * 0.35
      : baseCurveZ - depth * 0.42 * cup - thick * 1.15;
    return [x, y, z];
  }

  function makeShell(isInner) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const [x, y, z] = evalEarPoint(u, v, isInner);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = (iv + 1) * stride + iu;
        const d = c + 1;
        if (isInner) {
          indices.push(a, b, c);
          indices.push(b, d, c);
        } else {
          indices.push(a, c, b);
          indices.push(b, c, d);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const cols = Math.max(5, Math.round((baseWidth * 0.72) / tileSize));
    const rows = Math.max(8, Math.round(height / tileSize));

    function sampleCell(col, row) {
      const u = (col + 0.5) / cols;
      const v = (row + 0.5) / rows;
      const [x, y, z] = evalEarPoint(u, v, isInner);
      return {
        localPos: new THREE.Vector3(x, y, z),
        localNormal: new THREE.Vector3(0, 0, isInner ? 1 : -1),
        u,
        v,
      };
    }

    return { geometry, cols, rows, sampleCell };
  }

  return { inner: makeShell(true), outer: makeShell(false) };
}

/**
 * Smooth ellipsoid dome (eyes, nose, eyelids, paws) with clean spherical grid UVs.
 */
export function buildEllipsoidPart({
  rx, ry, rz,
  cols = 5,
  rows = 4,
  phiStart = 0,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI,
  segW = 20,
  segH = 14,
}) {
  const geo = new THREE.SphereGeometry(1, segW, segH, phiStart, phiLength, thetaStart, thetaLength);
  geo.scale(rx, ry, rz);
  geo.computeVertexNormals();

  function sampleCell(col, row) {
    const u = (col + 0.5) / cols;
    const v = (row + 0.5) / rows;
    const phi = phiStart + u * phiLength;
    const theta = thetaStart + (1 - v) * thetaLength;
    const sx = -Math.cos(phi) * Math.sin(theta);
    const sy = Math.cos(theta);
    const sz = Math.sin(phi) * Math.sin(theta);
    return {
      localPos: new THREE.Vector3(sx * rx, sy * ry, sz * rz),
      localNormal: new THREE.Vector3(sx, sy, sz).normalize(),
      u,
      v,
    };
  }

  return { geometry: geo, cols, rows, sampleCell };
}

/**
 * Anatomical Maggie coat & facial markings target color (0..255 RGB) for 0%-tint CIELAB matching!
 * Calibrated directly to Maggie's real photos (#883, #43, #822, #133, #494, #121):
 *   - Crisp bright creamy-white face, muzzle, brow, chest, legs & paws
 *   - Warm pale toasted-fawn saddle on back, nape & outer ear backs
 *   - Soft rosy-pink inner radar ears & cute pink tongue
 *   - Distinct warm amber-brown tear streaks curving beneath inner eyes
 *   - Ultra-dark espresso/black eyes (with 1 bright creamy-white catchlight tile!) & dark chocolate-black leather nose
 */
export function getMaggieAnatomyTarget(partName, sample) {
  const { localPos: p, localNormal: n, u, v } = sample;

  const BRIGHT_WHITE = [228, 224, 214];
  const CREAM_WHITE  = [212, 204, 190];
  const LIGHT_FAWN   = [196, 174, 142];
  const WARM_FAWN    = [180, 148, 108];
  const ROSY_PINK    = [196, 128, 120];
  const TONGUE_PINK  = [202, 118, 118];
  const TEAR_STREAK  = [112, 76, 56];
  const DARK_RIM     = [44, 34, 28];
  const DEEP_DARK    = [18, 15, 13];
  const NOSE_BLACK   = [16, 13, 12];
  const BELLY_BLUSH  = [192, 154, 136];

  const mix = (c1, c2, t) => {
    const k = Math.max(0, Math.min(1, t));
    return [
      c1[0] + (c2[0] - c1[0]) * k,
      c1[1] + (c2[1] - c1[1]) * k,
      c1[2] + (c2[2] - c1[2]) * k,
    ];
  };

  // Eyes: 100% deep dark real Maggie photos + 1 single delicate bright-white catchlight sparkle tile!
  if (partName === 'eyeL' || partName === 'eyeR') {
    const isCatch = p.z > 0.026 && p.y > 0.015 && p.y < 0.032 && p.x > 0.004 && p.x < 0.024;
    if (isCatch) {
      return { rgb: BRIGHT_WHITE, priority: 0 };
    }
    return { rgb: DEEP_DARK, priority: 1 };
  }

  // Eyelids: creamy white fur with dark lash rim at lower lip
  if (partName === 'lidL' || partName === 'lidR') {
    if (v < 0.25) return { rgb: DARK_RIM, priority: 2 };
    return { rgb: CREAM_WHITE, priority: 3 };
  }

  // Sculpted Leather Nose: ultra-dark chocolate-black real Maggie photos!
  if (partName === 'nose') {
    return { rgb: NOSE_BLACK, priority: 1 };
  }

  // Happy pink tongue
  if (partName === 'tongue') {
    return { rgb: TONGUE_PINK, priority: 2 };
  }

  // Radar Ears — rosy pink concave interior framed by creamy-white rim!
  if (partName === 'earInnerL' || partName === 'earInnerR') {
    const edgeDist = Math.min(u, 1 - u);
    const pinkMask = Math.min(1, Math.max(0, (edgeDist - 0.14) / 0.20)) * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.90);
    const rgb = mix(BRIGHT_WHITE, ROSY_PINK, pinkMask * 0.96);
    return { rgb, priority: pinkMask > 0.35 ? 2 : 3 };
  }

  // Radar Ears — warm pale biscuit-fawn outer back
  if (partName === 'earOuterL' || partName === 'earOuterR') {
    const fawnMask = Math.min(1, Math.max(0, (v - 0.12) * 1.15));
    return { rgb: mix(LIGHT_FAWN, WARM_FAWN, fawnMask), priority: 3 };
  }

  // Head & Snout — bright creamy-white face, distinct dark eye sockets, warm tear streaks & subtle dark mouth line!
  if (partName === 'head') {
    const absX = Math.abs(p.x);

    // 1. Dark orbital eye rims tightly hugging each eye (eyes at x=±0.088, y=0.078, z=0.118)
    const dEye = Math.hypot(absX - 0.088, p.y - 0.078, p.z - 0.118);
    if (dEye < 0.068) {
      return { rgb: DARK_RIM, priority: 2 };
    }

    // 2. Iconic warm amber-brown tear streaks curving down from Maggie's inner eye corners
    const tearCenterX = 0.062 - Math.max(0, (0.058 - p.y)) * 0.16;
    if (p.y < 0.052 && p.y > -0.022 && p.z > 0.115 && p.z < 0.205 && Math.abs(absX - tearCenterX) < 0.020) {
      return { rgb: TEAR_STREAK, priority: 2 };
    }

    // 3. Delicate dark mouth line along lower muzzle edges
    if (p.z > 0.155 && p.z < 0.285 && p.y < -0.020 && p.y > -0.048 && absX > 0.016) {
      return { rgb: DARK_RIM, priority: 2 };
    }

    // 4. Warm pale biscuit crown fading cleanly into crisp creamy-white forehead, cheeks & muzzle
    const backWarm = Math.max(0, Math.min(1, (-p.z + 0.02) / 0.18)) * Math.max(0, Math.min(1, (p.y + 0.01) / 0.15));
    const frontBright = Math.max(0, Math.min(1, (p.z - 0.04) / 0.18));
    let rgb = mix(CREAM_WHITE, WARM_FAWN, backWarm * 0.80);
    rgb = mix(rgb, BRIGHT_WHITE, frontBright * 0.55);
    return { rgb, priority: 3 };
  }

  // Neck — bright creamy-white chest throat, warm pale fawn back of neck
  if (partName === 'neck') {
    const backMask = Math.max(0, Math.min(1, (-n.z + 0.15) * 0.85));
    return { rgb: mix(BRIGHT_WHITE, WARM_FAWN, backMask * 0.80), priority: 4 };
  }

  // Torso — warm toasted-fawn dorsal saddle, bright creamy-white chest & flanks, warm rosy belly blush
  if (partName === 'torso') {
    if (n.y < -0.45 && p.z < 0.14 && p.z > -0.34) {
      return { rgb: mix(CREAM_WHITE, BELLY_BLUSH, 0.72), priority: 4 };
    }
    const dorsalMask = Math.max(0, Math.min(1, (n.y + 0.12) / 0.88)) * Math.max(0, Math.min(1, (0.26 - p.z) / 0.34));
    const chestBright = Math.max(0, Math.min(1, (p.z - 0.18) / 0.22));
    let rgb = mix(CREAM_WHITE, WARM_FAWN, dorsalMask * 0.90);
    rgb = mix(rgb, BRIGHT_WHITE, chestBright * 0.50);
    return { rgb, priority: 4 };
  }

  // Paws — bright creamy white toes, dark neutral paw pads strictly underneath
  if (partName.startsWith('paw')) {
    if (n.y < -0.70) return { rgb: DARK_RIM, priority: 3 };
    return { rgb: BRIGHT_WHITE, priority: 4 };
  }

  if (partName.includes('_up')) {
    const outerWarm = Math.max(0, Math.min(1, v * 0.65));
    return { rgb: mix(LIGHT_FAWN, CREAM_WHITE, outerWarm), priority: 4 };
  }

  if (partName.includes('_lo')) {
    return { rgb: BRIGHT_WHITE, priority: 4 };
  }

  if (partName.startsWith('tail')) {
    const tipMask = partName === 'tail3' ? 0.92 : partName === 'tail2' ? 0.55 : 0.25;
    return { rgb: mix(WARM_FAWN, BRIGHT_WHITE, tipMask), priority: 4 };
  }

  return { rgb: CREAM_WHITE, priority: 4 };
}
