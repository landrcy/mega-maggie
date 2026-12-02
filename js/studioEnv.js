// Warm sunlit pale-oak studio floor, soft dynamic hologram shadow, click-to-call ripples & petting sparkles

import * as THREE from 'three';

function createPaleOakFloorTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ece3d6';
  ctx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const plankH = size / plankCount;

  let seed = 4219;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = 0; row < plankCount; row++) {
    const y0 = row * plankH;
    const toneShift = (rnd() - 0.5) * 9;
    const r = Math.round(237 + toneShift);
    const g = Math.round(227 + toneShift * 0.9);
    const b = Math.round(213 + toneShift * 0.8);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y0, size, plankH);

    for (let k = 0; k < 26; k++) {
      const gy = y0 + rnd() * plankH;
      const alpha = 0.022 + rnd() * 0.032;
      ctx.strokeStyle = rnd() > 0.4 ? `rgba(165, 138, 108, ${alpha})` : `rgba(255, 250, 244, ${alpha * 1.4})`;
      ctx.lineWidth = 0.8 + rnd() * 2.0;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const bend = (rnd() - 0.5) * 7;
      ctx.bezierCurveTo(size * 0.33, gy + bend, size * 0.66, gy - bend, size, gy);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(155, 134, 112, 0.14)';
    ctx.fillRect(0, y0, size, 1.5);
    const jointX = Math.floor(((row * 0.37 + 0.18) % 1) * size);
    ctx.fillRect(jointX, y0, 1.5, plankH);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0.0, 'rgba(92, 72, 54, 0.34)');
  grad.addColorStop(0.45, 'rgba(92, 72, 54, 0.18)');
  grad.addColorStop(0.78, 'rgba(92, 72, 54, 0.05)');
  grad.addColorStop(1.0, 'rgba(92, 72, 54, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStudioEnvironment(scene, maxAniso = 8) {
  scene.background = new THREE.Color('#f5efe7');
  scene.fog = new THREE.Fog('#f5efe7', 6.5, 16.5);

  const hemi = new THREE.HemisphereLight(0xfffdf9, 0xe4d9ca, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffaf2, 0.65);
  sun.position.set(3.2, 6.2, 3.6);
  scene.add(sun);

  const oakTex = createPaleOakFloorTexture();
  oakTex.anisotropy = Math.min(8, maxAniso);

  const floorGeo = new THREE.CircleGeometry(24, 72);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    roughness: 0.86,
    metalness: 0.0,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = 'StudioFloor';
  scene.add(floor);

  // Soft ambient ground shadow pool floating gently beneath the Maggie hologram cloud
  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.65);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createSoftShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const cloudShadow = new THREE.Mesh(shadowGeo, shadowMat);
  cloudShadow.position.y = 0.004;
  scene.add(cloudShadow);

  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.11, 0.145, 36);
  rippleGeo.rotateX(-Math.PI / 2);

  function spawnFloorRipple(x, z) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xa05d2c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.position.set(x, 0.006, z);
    scene.add(mesh);
    ripples.push({ mesh, mat, age: 0, dur: 0.85 });
  }

  const sparkles = [];
  const sparkGeo = new THREE.SphereGeometry(0.017, 8, 8);

  function spawnPetSparkle(worldPos) {
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() > 0.45 ? 0xf2a65a : 0xe87d7d,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.14,
      worldPos.y + 0.04 + Math.random() * 0.08,
      worldPos.z + (Math.random() - 0.5) * 0.14
    );
    scene.add(mesh);
    sparkles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 0.18,
      vy: 0.35 + Math.random() * 0.25,
      vz: (Math.random() - 0.5) * 0.18,
      age: 0,
      dur: 0.85 + Math.random() * 0.35,
    });
  }

  function update(dt, maggieRoot, isScattered = false) {
    if (maggieRoot) {
      cloudShadow.position.x = maggieRoot.position.x;
      cloudShadow.position.z = maggieRoot.position.z;
      cloudShadow.rotation.y = maggieRoot.rotation.y;
      const tgtOp = isScattered ? 0.18 : 0.92;
      shadowMat.opacity += (tgtOp - shadowMat.opacity) * Math.min(1, dt * 5);
      const tgtSc = isScattered ? 2.4 : 1.0;
      cloudShadow.scale.x += (tgtSc - cloudShadow.scale.x) * Math.min(1, dt * 4);
      cloudShadow.scale.z += (tgtSc - cloudShadow.scale.z) * Math.min(1, dt * 4);
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      const p = r.age / r.dur;
      if (p >= 1) {
        scene.remove(r.mesh);
        r.mat.dispose();
        ripples.splice(i, 1);
      } else {
        const s = 0.55 + p * 2.4;
        r.mesh.scale.set(s, s, s);
        r.mat.opacity = 0.72 * (1 - p) * (1 - p);
      }
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.age += dt;
      const p = s.age / s.dur;
      if (p >= 1) {
        scene.remove(s.mesh);
        s.mat.dispose();
        sparkles.splice(i, 1);
      } else {
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        const sc = 1 - p * 0.65;
        s.mesh.scale.set(sc, sc, sc);
        s.mat.opacity = 0.9 * (1 - p);
      }
    }
  }

  return { floor, sun, spawnFloorRipple, spawnPetSparkle, update };
}
