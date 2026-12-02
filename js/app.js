// Mega Maggie — Interactive living 3D Maggie made entirely out of untinted real Maggie photos (DDOM spin-off)

import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { createSharedMosaicUniforms } from './mosaicShader.js';
import { createMegaMaggie } from './maggieRig.js';
import { assignMosaicTiles } from './mosaicAssigner.js';
import { createStudioEnvironment } from './studioEnv.js';

const $ = (id) => document.getElementById(id);

const PART_DISPLAY_NAMES = {
  torso: 'Torso & Coat',
  neck: 'Neck & Ruff',
  head: 'Face & Snout',
  nose: 'Nose',
  eyeL: 'Left Eye',
  eyeR: 'Right Eye',
  lidL: 'Left Eyelid',
  lidR: 'Right Eyelid',
  tongue: 'Tongue',
  earInnerL: 'Left Ear (Inner)',
  earOuterL: 'Left Ear (Outer)',
  earInnerR: 'Right Ear (Inner)',
  earOuterR: 'Right Ear (Outer)',
  legFL_up: 'Front Left Shoulder',
  legFL_lo: 'Front Left Leg',
  pawFL: 'Front Left Paw',
  legFR_up: 'Front Right Shoulder',
  legFR_lo: 'Front Right Leg',
  pawFR: 'Front Right Paw',
  legBL_up: 'Back Left Thigh',
  legBL_lo: 'Back Left Leg',
  pawBL: 'Back Left Paw',
  legBR_up: 'Back Right Thigh',
  legBR_lo: 'Back Right Leg',
  pawBR: 'Back Right Paw',
  tail1: 'Tail Base',
  tail2: 'Tail Mid',
  tail3: 'Tail Tip',
};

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
        // Keep raw sRGB bytes for 100% pure untinted output in our custom GLSL3 ShaderMaterial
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.03, 45);
  camera.position.set(1.75, 1.30, 2.48);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.target.set(0, 0.64, 0.05);
  controls.minDistance = 0.34;
  controls.maxDistance = 6.2;
  controls.maxPolarAngle = Math.PI * 0.492; // stay cleanly above oak floor
  controls.minPolarAngle = 0.08;
  controls.update();

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const env = createStudioEnvironment(scene, maxAniso);

  // Load metadata + 4 crisp untinted 2048x2048 Maggie photo atlases in parallel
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

  const sharedUniforms = createSharedMosaicUniforms(atlases);
  const maggie = createMegaMaggie(sharedUniforms);
  scene.add(maggie.root);

  // Run salience-first CIELAB + 3D spatial anti-duplicate solver across all anatomical mesh parts
  const stats = assignMosaicTiles(maggie.parts, photosMeta);
  console.info('Mega Maggie mosaic assigned:', stats);

  $('statsPill').textContent = `${stats.totalTiles.toLocaleString()} tiles · ${stats.uniqueUsed} unique Maggie photos · 0% tint`;
  $('loadingOverlay').classList.add('is-hidden');
  setTimeout(() => { $('loadingOverlay').hidden = true; }, 420);

  // Interaction state
  let interactionTool = 'inspect'; // 'inspect' | 'pet'
  let cameraTween = null;          // { endPos, endTarget, t, dur, startPos, startTarget }
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const prevMaggiePos = maggie.root.position.clone();

  let pointerDownInfo = null;
  let isPettingDrag = false;
  let lastSparkleTime = 0;

  // Expose debug handle for automated checks
  window.__MEGA_MAGGIE__ = { stats, maggie, camera, controls, sharedUniforms };

  function setPointerNdc(e) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function hitTestMaggie() {
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(maggie.meshes, false);
    if (!hits.length) return null;
    const hit = hits[0];
    const part = maggie.partByMesh.get(hit.object);
    if (!part || !hit.uv || !part.gridIds) return null;
    const col = Math.max(0, Math.min(part.cols - 1, Math.floor(hit.uv.x * part.cols)));
    const row = Math.max(0, Math.min(part.rows - 1, Math.floor(hit.uv.y * part.rows)));
    const photoSlot = part.gridIds[row * part.cols + col];
    const photo = photosMeta[photoSlot];
    return { hit, part, col, row, photoSlot, photo };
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
      const target = new THREE.Vector3(bodyPos.x, 0.64, bodyPos.z);
      const pos = target.clone().addScaledVector(fwd, 2.45).addScaledVector(right, 1.45);
      pos.y = 1.30;
      startCameraTween(pos, target);
    } else if (preset === 'face') {
      const target = headPos.clone().add(new THREE.Vector3(0, 0.09, 0)).addScaledVector(fwd, 0.10);
      const pos = target.clone().addScaledVector(fwd, 1.05).addScaledVector(right, 0.24);
      pos.y = target.y + 0.10;
      startCameraTween(pos, target);
    } else if (preset === 'closeup') {
      if (maggie.state.action === 'walk') {
        maggie.setMode('stand');
      }
      const target = headPos.clone().add(new THREE.Vector3(0, 0.05, 0)).addScaledVector(fwd, 0.12);
      const pos = target.clone().addScaledVector(fwd, 0.56).addScaledVector(right, 0.14);
      pos.y = target.y + 0.04;
      startCameraTween(pos, target);
    }
  }

  // Lightbox (DDOM-style HD photo inspection when clicking any tile on Maggie!)
  function openLightbox(info) {
    const { photo, part } = info;
    const partLabel = PART_DISPLAY_NAMES[part.name] || part.name;
    const [r, g, b] = photo.rgb;

    $('lbTitle').textContent = `Maggie #${photo.id}`;
    $('lbMeta').textContent = `${fmtDate(photo.d)} · Located on ${partLabel}`;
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

  // Pointer interactions: Hover tile highlight, Click tile -> HD Lightbox, Rub Maggie -> Pet, Click floor -> Call!
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cameraTween = null;
    setPointerNdc(e);
    const mHit = hitTestMaggie();
    pointerDownInfo = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      onMaggie: !!mHit,
      mHit,
    };

    // In explicit Pet mode, dragging directly on Maggie pets her without orbiting the camera!
    if (interactionTool === 'pet' && mHit) {
      isPettingDrag = true;
      controls.enabled = false;
      maggie.applyPet(mHit.part.name, 0.08);
      env.spawnPetSparkle(mHit.hit.point);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    setPointerNdc(e);
    const mHit = hitTestMaggie();

    // Update subtle hover highlight on Maggie's skin & bottom-left hover chip
    if (mHit) {
      sharedUniforms.uHoverPart.value = mHit.part.partId;
      sharedUniforms.uHoverCell.value.set(mHit.col, mHit.row);
      const partLabel = PART_DISPLAY_NAMES[mHit.part.name] || mHit.part.name;
      $('hoverChip').hidden = false;
      $('hoverChipDate').textContent = `${fmtDate(mHit.photo.d)} · #${mHit.photo.id}`;
      $('hoverChipPart').textContent = interactionTool === 'pet'
        ? `Rub to pet (${partLabel})`
        : `${partLabel} · click for HD photo`;
      canvas.style.cursor = interactionTool === 'pet' ? 'grab' : 'pointer';
    } else {
      sharedUniforms.uHoverPart.value = -1;
      $('hoverChip').hidden = true;
      canvas.style.cursor = 'grab';
    }

    // Active petting rub
    if (isPettingDrag && mHit) {
      maggie.applyPet(mHit.part.name, 0.045);
      const now = performance.now();
      if (now - lastSparkleTime > 95) {
        lastSparkleTime = now;
        env.spawnPetSparkle(mHit.hit.point);
      }
      return;
    }

    // Even in Inspect mode, pressing & rubbing right over Maggie pets her if user holds Shift
    if (pointerDownInfo?.onMaggie && e.shiftKey && mHit) {
      controls.enabled = false;
      isPettingDrag = true;
      maggie.applyPet(mHit.part.name, 0.05);
      env.spawnPetSparkle(mHit.hit.point);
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
      const mHit = hitTestMaggie();
      if (mHit) {
        if (interactionTool === 'pet') {
          maggie.applyPet(mHit.part.name, 0.22);
          env.spawnPetSparkle(mHit.hit.point);
          env.spawnPetSparkle(mHit.hit.point);
        } else {
          openLightbox(mHit);
        }
      } else {
        // Click sunlit oak floor to call Maggie over!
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
    sharedUniforms.uHoverPart.value = -1;
    $('hoverChip').hidden = true;
    if (isPettingDrag) {
      isPettingDrag = false;
      controls.enabled = true;
    }
  });

  // UI Wiring — Action Command Bar
  const cmdBtns = Array.from(document.querySelectorAll('[data-cmd]'));
  function syncCommandButtons() {
    cmdBtns.forEach((btn) => {
      const cmd = btn.dataset.cmd;
      const active =
        (cmd === 'roam' && maggie.state.mode === 'roam') ||
        (cmd === 'walk' && maggie.state.mode === 'walk') ||
        (cmd === 'sit' && maggie.state.action === 'sit' && maggie.state.mode === 'sit') ||
        (cmd === 'roll' && maggie.state.action === 'roll' && maggie.state.mode === 'roll') ||
        (cmd === 'nap' && maggie.state.action === 'nap' && maggie.state.mode === 'nap');
      btn.classList.toggle('is-active', active);
    });
    const labels = {
      idle: 'Standing & looking around',
      walk: 'Walking across the studio',
      sit: 'Sitting pretty',
      roll: 'Rolling over for belly rubs',
      nap: 'Taking a cozy sphinx nap',
    };
    $('statusAction').textContent = labels[maggie.state.action] || 'Hanging out';
  }

  maggie.state.onActionChange = syncCommandButtons;
  syncCommandButtons();

  cmdBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      maggie.setMode(btn.dataset.cmd);
      syncCommandButtons();
    });
  });

  // Interaction mode toggle (Inspect tiles vs Pet Maggie)
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      interactionTool = btn.dataset.tool;
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('is-active', b === btn));
      $('toolHint').textContent = interactionTool === 'pet'
        ? 'Drag over Maggie to pet her head or rub her belly to roll over'
        : 'Click any tile on Maggie for HD photo · Click floor to call her · Scroll to zoom';
    });
  });

  // Camera focus presets
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => focusCamera(btn.dataset.cam));
  });

  // Studio vs Pure Flat lighting toggle
  $('lightToggleBtn').addEventListener('click', () => {
    const isFlat = sharedUniforms.uLightMix.value < 0.05;
    sharedUniforms.uLightMix.value = isFlat ? 0.52 : 0.0;
    $('lightToggleBtn').textContent = isFlat ? 'Light: Studio' : 'Light: Flat';
    $('lightToggleBtn').classList.toggle('is-active', !isFlat);
  });

  // Lightbox controls
  $('lbCloseBtn').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', (e) => {
    if (e.target === $('lightbox')) closeLightbox();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('lightbox').hidden) {
      closeLightbox();
    }
  });

  // Responsive resize
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main render loop
  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Gentle eye contact with camera
    maggie.setLookTarget(camera.position);

    prevMaggiePos.copy(maggie.root.position);
    maggie.update(dt);
    env.update(dt);

    // Smoothly track Maggie's horizontal movement with OrbitControls so she never walks out of frame!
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

    // Smooth camera preset transitions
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
