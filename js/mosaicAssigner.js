// Salience-first CIELAB color matcher + 3D spatial anti-duplicate tile solver
// Prioritizes razor-sharp color accuracy on eyes, nose, tear streaks, rosy inner ears, and bright creamy-white/fawn coat
// with 0% color tinting and strict spatial separation so duplicates never sit near each other.

import * as THREE from 'three';
import { getMaggieAnatomyTarget } from './maggieGeometry.js';

export function rgbToLab(r, g, b) {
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

export function assignMosaicTiles(parts, photosMeta) {
  const rand = mulberry32(20261201);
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
    // Strongly discourage stray neon-blue or bright-green cast on Maggie's natural cream/fawn/dark coat
    const greenCast = Math.max(0, g - Math.max(r, b));
    const blueCast = Math.max(0, b - Math.max(r, g));
    pChromaBad[i] = greenCast * 1.3 + blueCast * 1.8;
  }

  const allCells = [];
  const tmpPos = new THREE.Vector3();

  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi];
    part.mesh.updateWorldMatrix(true, false);
    const matW = part.mesh.matrixWorld;
    part.gridIds = new Uint16Array(part.cols * part.rows);

    for (let row = 0; row < part.rows; row++) {
      for (let col = 0; col < part.cols; col++) {
        const sample = part.sampleCell(col, row);
        const { rgb, priority } = getMaggieAnatomyTarget(part.name, sample);
        const [tL, tA, tB] = rgbToLab(rgb[0], rgb[1], rgb[2]);
        tmpPos.copy(sample.localPos).applyMatrix4(matW);

        allCells.push({
          partIdx: pi,
          partName: part.name,
          col,
          row,
          priority,
          tL,
          tA,
          tB,
          wx: tmpPos.x,
          wy: tmpPos.y,
          wz: tmpPos.z,
          jitter: rand(),
        });
      }
    }
  }

  // Salience-first ordering: catchlights (0) -> dark eyes & nose (1) -> eye rims, tear streaks & rosy inner ears (2) -> face (3) -> body (4)
  allCells.sort((a, b) => a.priority - b.priority || a.jitter - b.jitter);

  const usedCount = new Uint16Array(nPhotos);
  const usedPos = Array.from({ length: nPhotos }, () => []);

  let totalLabErr = 0;
  let minDupDist = Infinity;

  for (let ci = 0; ci < allCells.length; ci++) {
    const cell = allCells[ci];
    const { priority, tL, tA, tB, wx, wy, wz } = cell;

    // Anti-duplicate exclusion radius: wide separation across face & body; tight clean separation inside eyes/nose
    const minDist = priority <= 1 ? 0.085 : priority === 2 ? 0.22 : 0.42;
    const minDistSq = minDist * minDist;

    // Color fidelity weights — eyes/nose strictly demand deep dark neutral/warm tiles, never mid-tone!
    const wL = priority <= 1 ? 2.4 : priority === 2 ? 1.7 : 1.5;
    const uniqueBonus = priority <= 1 ? 0.0 : priority === 2 ? 2.8 : 4.8;
    const reuseStep = priority <= 1 ? 3.2 : priority === 2 ? 6.5 : 10.5;
    const stdWeight = priority <= 1 ? 0.04 : 0.09;

    let bestPhoto = 0;
    let bestScore = Infinity;
    let bestRawErr = 0;

    for (let i = 0; i < nPhotos; i++) {
      const dL = pL[i] - tL;
      const dA = pA[i] - tA;
      const dB = pB[i] - tB;
      const rawErr = Math.sqrt(wL * dL * dL + dA * dA + dB * dB);

      // Extra hard guardrail: never place bright tiles on dark eyes/nose, nor very dark tiles on bright cream face!
      let guardPen = 0;
      if (priority === 1 && pL[i] > 38) guardPen += (pL[i] - 38) * 3.5;
      if (priority >= 3 && tL > 72 && pL[i] < 54) guardPen += (54 - pL[i]) * 2.2;

      let score = rawErr + guardPen + pChromaBad[i] + pStd[i] * stdWeight;

      const cnt = usedCount[i];
      if (cnt === 0) {
        score -= uniqueBonus;
      } else {
        score += reuseStep * cnt * (cnt > 2 ? 1.55 : 1.0);
        const pts = usedPos[i];
        let nearestSq = Infinity;
        for (let k = 0; k < pts.length; k += 3) {
          const dx = wx - pts[k];
          const dy = wy - pts[k + 1];
          const dz = wz - pts[k + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < nearestSq) nearestSq = d2;
        }
        if (nearestSq < minDistSq) {
          const d = Math.sqrt(nearestSq);
          score += 750 * (1 - d / minDist);
        }
      }

      if (score < bestScore) {
        bestScore = score;
        bestPhoto = i;
        bestRawErr = rawErr;
      }
    }

    const prevPts = usedPos[bestPhoto];
    for (let k = 0; k < prevPts.length; k += 3) {
      const d = Math.hypot(wx - prevPts[k], wy - prevPts[k + 1], wz - prevPts[k + 2]);
      if (d < minDupDist) minDupDist = d;
    }

    usedCount[bestPhoto]++;
    prevPts.push(wx, wy, wz);
    totalLabErr += bestRawErr;

    const part = parts[cell.partIdx];
    part.gridIds[cell.row * part.cols + cell.col] = bestPhoto;
  }

  for (const part of parts) {
    const { cols, rows, gridIds } = part;
    const data = new Uint8Array(cols * rows * 4);
    for (let idx = 0; idx < gridIds.length; idx++) {
      const slot = gridIds[idx];
      const atlasIdx = slot >> 8;
      const inAtlas = slot & 255;
      const tCol = inAtlas & 15;
      const tRow = inAtlas >> 4;
      const o = idx * 4;
      data[o] = atlasIdx;
      data[o + 1] = tCol;
      data[o + 2] = tRow;
      data[o + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    part.tileTexture = tex;
    part.material.uniforms.uTileMap.value = tex;
  }

  let uniqueUsed = 0;
  let maxReuse = 0;
  for (let i = 0; i < nPhotos; i++) {
    if (usedCount[i] > 0) uniqueUsed++;
    if (usedCount[i] > maxReuse) maxReuse = usedCount[i];
  }

  return {
    totalTiles: allCells.length,
    uniqueUsed,
    totalPhotos: nPhotos,
    maxReuse,
    minDupDist: Number.isFinite(minDupDist) ? +minDupDist.toFixed(2) : null,
    avgLabErr: +(totalLabErr / Math.max(1, allCells.length)).toFixed(1),
  };
}
