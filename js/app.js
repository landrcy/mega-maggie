// Mega Maggie — Shifting 2D-in-3D Holographic Photo Cloud (DDOM Spin-Off)

import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { createMaggieSkeleton } from './maggieSkeleton.js';
import { createMaggieHologramCloud } from './hologramCloud.js';
import { createStudioEnvironment } from './studioEnv.js';

const $ = (id) => document.getElementById(id);

function fmtDate(iso) {
  if (!iso) return 'Maggie Archive';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${m[parts[1] - 1]} ${parts[2]}, ${parts[0]}`;
}

function loadTexture(loader, url, maxAniso) {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.NoColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = maxAniso;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => reject(new Error(`Failed to load ${url}`))
    );
  });
}

async function init() {
  const canvas = $('viewport');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.03, 45);
  camera.position.set(1.88, 0.88, 1.54);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.target.set(0, 0.49, 0.04);
  controls.minDistance = 0.18; // lets you fly RIGHT INSIDE the floating photo cloud!
  controls.maxDistance = 6.8;
  controls.maxPolarAngle = Math.PI * 0.492;
  controls.minPolarAngle = 0.08;
  controls.update();

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const env = createStudioEnvironment(scene, maxAniso);

  const loader = new THREE.TextureLoader();
  const [photosMeta, atlases] = await Promise.all([
    fetch('data/photos_meta.json').then((r) => r.json()),
    Promise.all([
      loadTexture(loader, 'data/atlas_0.jpg', maxAniso),
      loadTexture(loader, 'data/atlas_1.jpg', maxAniso),
      loadTexture(loader, 'data/atlas_2.jpg', maxAniso),
      loadTexture(loader, 'data/atlas_3.jpg', maxAniso),
    ]),
  ]);

  const maggie = createMaggieSkeleton();
  scene.add(maggie.root);

  const cloud = createMaggieHologramCloud(maggie, photosMeta, atlases);
  scene.add(cloud.mesh);
  console.info('Mega Maggie hologram cloud ready:', cloud.stats);

  $('statsPill').textContent = `${cloud.stats.totalCards.toLocaleString()} floating photos · ${cloud.stats.uniqueUsed} unique · 0% tint`;
  $('loadingOverlay').classList.add('is-hidden');
  setTimeout(() => { $('loadingOverlay').hidden = true; }, 420);

  let interactionTool = 'inspect'; // 'inspect' | 'pet'
  let cloudMode = 'airy';          // 'airy' | 'tight'
  let cameraTween = null;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const prevMaggiePos = maggie.root.position.clone();

  let pointerDownInfo = null;
  let isPettingDrag = false;
  let lastSparkleTime = 0;

  window.__MEGA_MAGGIE__ = { stats: cloud.stats, maggie, cloud, camera, controls };

  function setPointerNdc(e) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function hitTestCloud() {
    raycaster.setFromCamera(pointerNdc, camera);
    return cloud.pickCard(raycaster.ray, camera);
  }

  function hitTestFloor() {
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(env.floor, false);
    return hits.length ? hits[0].point : null;
  }

  function startCameraTween(endPos, endTarget, dur = 0.72) {
    cameraTween = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: endPos.clone(),
      endTarget: endTarget.clone(),
      t: 0,
      dur,
    };
  }

  function focusCamera(preset) {
    const headPos = maggie.getHeadWorldPosition(new THREE.Vector3());
    const bodyPos = maggie.getBodyWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(Math.sin(maggie.state.heading), 0, Math.cos(maggie.state.heading));
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);

    if (preset === 'full') {
      const target = new THREE.Vector3(bodyPos.x, 0.50, bodyPos.z);
      const pos = target.clone().addScaledVector(fwd, 2.24).addScaledVector(right, 1.38);
      pos.y = 1.04;
      startCameraTween(pos, target);
    } else if (preset === 'face') {
      const target = headPos.clone().add(new THREE.Vector3(0, 0.05, 0)).addScaledVector(fwd, 0.06);
      const pos = target.clone().addScaledVector(fwd, 1.02).addScaledVector(right, 0.22);
      pos.y = target.y + 0.06;
      startCameraTween(pos, target);
    } else if (preset === 'closeup') {
      if (maggie.state.action === 'walk') maggie.setMode('stand');
      const target = headPos.clone().add(new THREE.Vector3(0, 0.03, 0)).addScaledVector(fwd, 0.06);
      const pos = target.clone().addScaledVector(fwd, 0.44).addScaledVector(right, 0.14);
      pos.y = target.y + 0.03;
      startCameraTween(pos, target);
    }
  }

  function openLightbox(hit) {
    const { photo, card } = hit;
    const [r, g, b] = photo.rgb;
    const shapeLbl = photo.ar < 0.9 ? 'Portrait' : photo.ar > 1.1 ? 'Landscape' : 'Square';

    $('lbTitle').textContent = `Maggie #${photo.id}`;
    $('lbMeta').textContent = `${fmtDate(photo.d)} · Floating in ${card.region} (${shapeLbl})`;
    $('lbSwatch').style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
    $('lbRgb').textContent = `Natural color RGB(${r}, ${g}, ${b}) · 0% tint`;

    const imgEl = $('lbImg');
    $('lbLoading').hidden = false;
    imgEl.classList.remove('is-loaded');
    imgEl.onload = () => {
      $('lbLoading').hidden = true;
      imgEl.classList.add('is-loaded');
    };
    imgEl.onerror = () => {
      $('lbLoading').textContent = 'High-res preview unavailable offline';
    };
    imgEl.src = photo.u ? `${photo.u}=w1400` : '';
    imgEl.alt = `Maggie photo #${photo.id} (${fmtDate(photo.d)})`;
    $('lightbox').hidden = false;
  }

  function closeLightbox() {
    $('lightbox').hidden = true;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cameraTween = null;
    setPointerNdc(e);
    const hit = hitTestCloud();
    pointerDownInfo = { x: e.clientX, y: e.clientY, time: performance.now(), onCloud: !!hit, hit };

    if (interactionTool === 'pet' && hit) {
      isPettingDrag = true;
      controls.enabled = false;
      maggie.applyPet(hit.card.bone, 0.08);
      cloud.impulseAtPoint(hit.point, 0.72, 0.36);
      env.spawnPetSparkle(hit.point);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    setPointerNdc(e);
    const hit = hitTestCloud();

    if (hit) {
      cloud.uniforms.uHoverIdx.value = hit.cardIndex;
      $('hoverChip').hidden = false;
      $('hoverChipDate').textContent = `${fmtDate(hit.photo.d)} · #${hit.photo.id}`;
      $('hoverChipPart').textContent = interactionTool === 'pet'
        ? `Swipe to ripple & pet (${hit.card.region})`
        : `${hit.card.region} · click for HD photo`;
      canvas.style.cursor = interactionTool === 'pet' ? 'grab' : 'pointer';
    } else {
      cloud.uniforms.uHoverIdx.value = -1;
      $('hoverChip').hidden = true;
      canvas.style.cursor = 'grab';
    }

    if (isPettingDrag && hit) {
      maggie.applyPet(hit.card.bone, 0.045);
      cloud.impulseAtPoint(hit.point, 0.65, 0.36);
      const now = performance.now();
      if (now - lastSparkleTime > 90) {
        lastSparkleTime = now;
        env.spawnPetSparkle(hit.point);
      }
      return;
    }

    if (pointerDownInfo?.onCloud && e.shiftKey && hit) {
      controls.enabled = false;
      isPettingDrag = true;
      maggie.applyPet(hit.card.bone, 0.05);
      cloud.impulseAtPoint(hit.point, 0.65, 0.36);
      env.spawnPetSparkle(hit.point);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (isPettingDrag) {
      isPettingDrag = false;
      controls.enabled = true;
      pointerDownInfo = null;
      return;
    }

    if (!pointerDownInfo) return;
    const dist = Math.hypot(e.clientX - pointerDownInfo.x, e.clientY - pointerDownInfo.y);
    const elapsed = performance.now() - pointerDownInfo.time;
    const wasTap = dist < 7 && elapsed < 380;

    if (wasTap) {
      setPointerNdc(e);
      const hit = hitTestCloud();
      if (hit) {
        if (interactionTool === 'pet') {
          maggie.applyPet(hit.card.bone, 0.24);
          cloud.impulseAtPoint(hit.point, 0.95, 0.42);
          env.spawnPetSparkle(hit.point);
          env.spawnPetSparkle(hit.point);
        } else {
          openLightbox(hit);
        }
      } else {
        const floorPt = hitTestFloor();
        if (floorPt && Math.hypot(floorPt.x, floorPt.z) < 3.4) {
          env.spawnFloorRipple(floorPt.x, floorPt.z);
          maggie.callToPoint(floorPt.x, floorPt.z);
          syncCommandButtons();
        }
      }
    }
    pointerDownInfo = null;
  });

  canvas.addEventListener('pointerleave', () => {
    cloud.uniforms.uHoverIdx.value = -1;
    $('hoverChip').hidden = true;
    if (isPettingDrag) {
      isPettingDrag = false;
      controls.enabled = true;
    }
  });

  // Command dock wiring
  const cmdBtns = Array.from(document.querySelectorAll('[data-cmd]'));
  function syncCommandButtons() {
    const isScat = maggie.state.scattered;
    cmdBtns.forEach((btn) => {
      const cmd = btn.dataset.cmd;
      const active =
        (cmd === 'scatter' && isScat) ||
        (!isScat && (
          (cmd === 'roam' && maggie.state.mode === 'roam') ||
          (cmd === 'walk' && maggie.state.mode === 'walk') ||
          (cmd === 'sit' && maggie.state.action === 'sit' && maggie.state.mode === 'sit') ||
          (cmd === 'sphinx' && maggie.state.action === 'sphinx' && maggie.state.mode === 'sphinx') ||
          (cmd === 'squint' && maggie.state.action === 'squint' && maggie.state.mode === 'squint') ||
          (cmd === 'roll' && maggie.state.action === 'roll' && maggie.state.mode === 'roll') ||
          (cmd === 'flop' && maggie.state.action === 'flop' && maggie.state.mode === 'flop')
        ));
      btn.classList.toggle('is-active', active);
    });
    const labels = {
      idle: 'Shimmering & looking around',
      walk: 'Trotting across the studio',
      sit: 'Sitting pretty',
      sphinx: 'Lounging in Maggie sphinx pose',
      squint: 'Happy sunbeam airplane-ear squint',
      roll: 'Rolling over for belly rubs',
      flop: 'Side-flopped in a full stretch nap',
    };
    $('statusAction').textContent = isScat
      ? 'Scattered into a Maggie memory galaxy'
      : (labels[maggie.state.action] || 'Hanging out');
  }

  maggie.state.onActionChange = syncCommandButtons;
  syncCommandButtons();

  cmdBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.cmd;
      if (cmd === 'scatter') {
        maggie.toggleScatter();
      } else {
        maggie.setMode(cmd);
      }
      syncCommandButtons();
    });
  });

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      interactionTool = btn.dataset.tool;
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('is-active', b === btn));
      $('toolHint').textContent = interactionTool === 'pet'
        ? 'Swipe through the Maggie photo cloud to ripple & pet her (rub belly to roll over)'
        : 'Orbit to see 2D photos shift in 3D · Click any photo for HD · Click floor to call her';
    });
  });

  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => focusCamera(btn.dataset.cam));
  });

  // Cloud Airiness / Density toggle
  $('cloudToggleBtn').addEventListener('click', () => {
    if (cloudMode === 'airy') {
      cloudMode = 'tight';
      cloud.settings.airiness = 0.35;
      cloud.uniforms.uSizeMul.value = 1.12;
      $('cloudToggleBtn').textContent = 'Cloud: Tight';
      $('cloudToggleBtn').classList.add('is-active');
    } else {
      cloudMode = 'airy';
      cloud.settings.airiness = 1.05;
      cloud.uniforms.uSizeMul.value = 1.0;
      $('cloudToggleBtn').textContent = 'Cloud: Airy';
      $('cloudToggleBtn').classList.remove('is-active');
    }
  });

  $('lbCloseBtn').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', (e) => {
    if (e.target === $('lightbox')) closeLightbox();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('lightbox').hidden) closeLightbox();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let lastTime = null;
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = lastTime === null ? 0.016 : Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;

    maggie.setLookTarget(camera.position);

    prevMaggiePos.copy(maggie.root.position);
    maggie.update(dt);
    cloud.update(dt);
    env.update(dt, maggie.root, maggie.state.scattered);

    const movedX = maggie.root.position.x - prevMaggiePos.x;
    const movedZ = maggie.root.position.z - prevMaggiePos.z;
    if (Math.abs(movedX) > 1e-6 || Math.abs(movedZ) > 1e-6) {
      controls.target.x += movedX;
      controls.target.z += movedZ;
      camera.position.x += movedX;
      camera.position.z += movedZ;
      if (cameraTween) {
        cameraTween.endTarget.x += movedX;
        cameraTween.endTarget.z += movedZ;
        cameraTween.endPos.x += movedX;
        cameraTween.endPos.z += movedZ;
      }
    }

    if (cameraTween) {
      cameraTween.t += dt / cameraTween.dur;
      const u = Math.min(1, cameraTween.t);
      const ease = 1 - Math.pow(1 - u, 3);
      camera.position.lerpVectors(cameraTween.startPos, cameraTween.endPos, ease);
      controls.target.lerpVectors(cameraTween.startTarget, cameraTween.endTarget, ease);
      if (u >= 1) cameraTween = null;
    }

    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error(err);
  $('loadingMsg').textContent = `Could not start Mega Maggie: ${err.message}`;
});
