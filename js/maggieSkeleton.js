// Anatomically studied 3D Maggie skeletal rig & authentic real-Maggie pose controller
// Proportions & signature poses modeled directly from Maggie's photographs:
// low-slung sturdy torso, full white chest ruff, short plush neck, medium side-splayed airplane ears,
// domed brow + sleek wedge snout + tear streaks, dainty slender legs with angled hocks, plush curved plume tail.

import * as THREE from 'three';

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function shortestAngleDiff(a, b) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function createMaggieSkeleton() {
  const root = new THREE.Group();
  root.name = 'MaggieHologramRoot';

  // Real Maggie is low-slung & sturdy: leg clearance below chest is ~40% of shoulder height
  const body = new THREE.Group();
  body.position.set(0, 0.48, 0);
  root.add(body);

  // Short, plush, broad ruff neck bridging smoothly from her full white chest into her head
  const neck = new THREE.Group();
  neck.position.set(0, 0.095, 0.34);
  body.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.165, 0.115);
  neck.add(head);

  // Sleek tapered wedge muzzle ending cleanly in her broad dark chocolate-black button nose
  const nose = new THREE.Group();
  nose.position.set(0, 0.026, 0.268);
  head.add(nose);

  // Soulful eyes positioned cleanly proud on her smooth domed brow above the stop
  const eyeL = new THREE.Group();
  eyeL.position.set(0.078, 0.082, 0.118);
  head.add(eyeL);

  const eyeR = new THREE.Group();
  eyeR.position.set(-0.078, 0.082, 0.118);
  head.add(eyeR);

  const lidL = new THREE.Group();
  lidL.position.set(0.078, 0.084, 0.122);
  head.add(lidL);

  const lidR = new THREE.Group();
  lidR.position.set(-0.078, 0.084, 0.122);
  head.add(lidR);

  const tongue = new THREE.Group();
  tongue.position.set(0, -0.024, 0.195);
  head.add(tongue);

  // Medium-sized sleek triangular "airplane" ears rooted lower & wider on the sides of her skull
  const earL = new THREE.Group();
  earL.position.set(0.118, 0.112, -0.042);
  head.add(earL);

  const earR = new THREE.Group();
  earR.position.set(-0.118, 0.112, -0.042);
  head.add(earR);

  // Shorter, dainty, slender white front legs beneath her broad chest
  function makeFrontLeg(side) {
    const up = new THREE.Group();
    up.position.set(side * 0.110, -0.055, 0.25);
    body.add(up);
    const lo = new THREE.Group();
    lo.position.set(0, -0.195, -0.005);
    up.add(lo);
    const paw = new THREE.Group();
    paw.position.set(0, -0.200, 0.022);
    lo.add(paw);
    return { up, lo, paw };
  }

  // Broad muscular thighs with pronounced angled hocks & dainty white ankles
  function makeBackLeg(side) {
    const up = new THREE.Group();
    up.position.set(side * 0.124, -0.020, -0.32);
    body.add(up);
    const lo = new THREE.Group();
    lo.position.set(0, -0.215, -0.012);
    up.add(lo);
    const paw = new THREE.Group();
    paw.position.set(0, -0.215, 0.022);
    lo.add(paw);
    return { up, lo, paw };
  }

  const legFL = makeFrontLeg(1);
  const legFR = makeFrontLeg(-1);
  const legBL = makeBackLeg(1);
  const legBR = makeBackLeg(-1);

  // Plush feathered curved plume tail
  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.088, -0.45);
  body.add(tail1);
  const tail2 = new THREE.Group();
  tail2.position.set(0, 0.155, -0.022);
  tail1.add(tail2);
  const tail3 = new THREE.Group();
  tail3.position.set(0, 0.145, 0.022);
  tail2.add(tail3);

  const bones = {
    body,
    neck,
    head,
    nose,
    eyeL,
    eyeR,
    lidL,
    lidR,
    tongue,
    earL,
    earR,
    legFL_up: legFL.up,
    legFL_lo: legFL.lo,
    pawFL: legFL.paw,
    legFR_up: legFR.up,
    legFR_lo: legFR.lo,
    pawFR: legFR.paw,
    legBL_up: legBL.up,
    legBL_lo: legBL.lo,
    pawBL: legBL.paw,
    legBR_up: legBR.up,
    legBR_lo: legBR.lo,
    pawBR: legBR.paw,
    tail1,
    tail2,
    tail3,
  };

  const state = {
    mode: 'roam',             // 'roam' | 'walk' | 'sit' | 'sphinx' | 'squint' | 'roll' | 'flop' | 'stand'
    action: 'idle',           // 'idle' | 'walk' | 'sit' | 'sphinx' | 'squint' | 'roll' | 'flop'
    autoTimer: 4.8,
    time: 0,
    walkPhase: 0,
    targetPos: null,
    heading: 0.16,
    lookTarget: new THREE.Vector3(1.2, 0.9, 2.2),
    blinkTimer: 2.8,
    blinkProgress: 0,
    blinkAmt: 0,              // 0 = eyes open, 1 = eyes fully shut (blink / side flop nap)
    squintAmt: 0,             // 0 = round eyes, 1 = iconic sunbeam horizontal squint slits!
    tongueAmt: 0,             // 0 = tucked, 1 = happy tongue out
    petExcitement: 0,
    bellyPetAccum: 0,
    scattered: false,
    onActionChange: null,
  };

  root.rotation.y = state.heading;

  function applyStandingRest() {
    body.position.set(0, 0.48, 0);
    body.rotation.set(0, 0, 0);
    neck.rotation.set(0.08, 0, 0);
    head.rotation.set(-0.06, 0, 0);
    earL.rotation.set(-0.30, -0.26, -0.84);
    earR.rotation.set(-0.30, 0.26, 0.84);
    legFL.up.rotation.set(0.02, 0, 0);
    legFL.lo.rotation.set(-0.03, 0, 0);
    legFR.up.rotation.set(0.02, 0, 0);
    legFR.lo.rotation.set(-0.03, 0, 0);
    legBL.up.rotation.set(-0.22, 0, 0);
    legBL.lo.rotation.set(0.42, 0, 0);
    legBR.up.rotation.set(-0.22, 0, 0);
    legBR.lo.rotation.set(0.42, 0, 0);
    tail1.rotation.set(-0.46, 0, 0);
    tail2.rotation.set(0.28, 0, 0);
    tail3.rotation.set(0.32, 0, 0);
    root.updateMatrixWorld(true);
  }
  applyStandingRest();

  function setAction(next) {
    if (state.action !== next) {
      state.action = next;
      state.onActionChange?.(next, state.mode);
    }
  }

  function setMode(mode) {
    state.scattered = false;
    state.mode = mode;
    if (mode === 'roam') {
      state.autoTimer = 2.6;
      setAction('idle');
    } else if (mode === 'walk') {
      pickRandomWalkTarget();
    } else if (mode === 'sit') {
      state.targetPos = null;
      setAction('sit');
    } else if (mode === 'sphinx') {
      state.targetPos = null;
      setAction('sphinx');
    } else if (mode === 'squint') {
      state.targetPos = null;
      setAction('squint');
    } else if (mode === 'roll') {
      state.targetPos = null;
      setAction('roll');
    } else if (mode === 'flop' || mode === 'nap') {
      state.mode = 'flop';
      state.targetPos = null;
      setAction('flop');
    } else if (mode === 'stand') {
      state.targetPos = null;
      setAction('idle');
    }
    state.onActionChange?.(state.action, state.mode);
  }

  function toggleScatter() {
    state.scattered = !state.scattered;
    state.onActionChange?.(state.action, state.mode);
    return state.scattered;
  }

  function pickRandomWalkTarget() {
    for (let tries = 0; tries < 8; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.65 + Math.random() * 1.75;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      if (Math.hypot(tx - root.position.x, tz - root.position.z) > 0.72) {
        state.targetPos = new THREE.Vector3(tx, 0, tz);
        setAction('walk');
        return;
      }
    }
  }

  function callToPoint(x, z) {
    state.scattered = false;
    const r = Math.hypot(x, z);
    const maxR = 2.75;
    if (r > maxR) {
      x = (x / r) * maxR;
      z = (z / r) * maxR;
    }
    state.targetPos = new THREE.Vector3(x, 0, z);
    if (state.mode !== 'roam') state.mode = 'roam';
    state.autoTimer = 6.0;
    setAction('walk');
  }

  function applyPet(region, dt = 0.05) {
    state.petExcitement = Math.min(1, state.petExcitement + dt * 3.8);
    if (region === 'body' || region === 'neck') {
      state.bellyPetAccum += dt;
      if (state.bellyPetAccum > 0.65 && state.action !== 'roll') {
        state.bellyPetAccum = 0;
        state.targetPos = null;
        state.autoTimer = 7.5;
        setAction('roll');
      }
    }
  }

  function getHeadWorldPosition(out = new THREE.Vector3()) {
    return head.getWorldPosition(out);
  }

  function getBodyWorldPosition(out = new THREE.Vector3()) {
    return body.getWorldPosition(out);
  }

  function update(dt) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    state.time += safeDt;
    const t = state.time;

    state.petExcitement = Math.max(0, state.petExcitement - safeDt * 0.45);
    if (state.petExcitement < 0.05) state.bellyPetAccum = Math.max(0, state.bellyPetAccum - safeDt * 0.5);

    if (state.mode === 'roam' && !state.scattered) {
      state.autoTimer -= safeDt;
      if (state.autoTimer <= 0 && state.action !== 'walk') {
        const r = Math.random();
        if (r < 0.34) {
          pickRandomWalkTarget();
          state.autoTimer = 7.0;
        } else if (r < 0.50) {
          setAction('sit');
          state.autoTimer = 5.5 + Math.random() * 3.5;
        } else if (r < 0.64) {
          setAction('sphinx');
          state.autoTimer = 6.0 + Math.random() * 3.5;
        } else if (r < 0.77) {
          setAction('squint');
          state.autoTimer = 5.0 + Math.random() * 3.0;
        } else if (r < 0.88) {
          setAction('roll');
          state.autoTimer = 5.0 + Math.random() * 3.0;
        } else if (r < 0.96) {
          setAction('flop');
          state.autoTimer = 6.5 + Math.random() * 3.5;
        } else {
          setAction('idle');
          state.autoTimer = 3.5 + Math.random() * 2.5;
        }
      }
    }

    let walkSpeed = 0;
    if (state.action === 'walk' && state.targetPos && !state.scattered) {
      const dx = state.targetPos.x - root.position.x;
      const dz = state.targetPos.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        state.targetPos = null;
        if (state.mode === 'walk') {
          pickRandomWalkTarget();
        } else {
          const next = Math.random();
          setAction(next < 0.35 ? 'sit' : next < 0.62 ? 'squint' : 'idle');
          state.autoTimer = 4.5 + Math.random() * 3.5;
        }
      } else {
        const desiredHeading = Math.atan2(dx, dz);
        const angleErr = shortestAngleDiff(state.heading, desiredHeading);
        state.heading += angleErr * Math.min(1, safeDt * 5.4);
        root.rotation.y = state.heading;

        const alignFactor = Math.max(0.15, Math.cos(Math.min(Math.PI * 0.5, Math.abs(angleErr))));
        const speed = 0.96 * alignFactor * Math.min(1, dist * 1.8);
        root.position.x += Math.sin(state.heading) * speed * safeDt;
        root.position.z += Math.cos(state.heading) * speed * safeDt;
        walkSpeed = speed;
        state.walkPhase += safeDt * (7.6 + speed * 3.4);
      }
    }

    state.blinkTimer -= safeDt;
    if (state.blinkTimer <= 0) {
      state.blinkProgress += safeDt * 6.5;
      if (state.blinkProgress >= Math.PI) {
        state.blinkProgress = 0;
        state.blinkTimer = 2.8 + Math.random() * 3.6;
      }
    }
    const pulseBlink = state.blinkTimer <= 0 ? Math.sin(state.blinkProgress) : 0;

    const breath = Math.sin(t * (state.action === 'flop' ? 1.7 : 2.9));
    let bodyY = 0.48 + breath * 0.007;
    let bodyPitch = 0;
    let bodyRoll = 0;
    let neckPitch = 0.08;
    let neckYaw = 0;
    let headPitch = -0.06;
    let headYaw = 0;
    let headRoll = 0;

    let flHip = 0.02, flKnee = -0.03;
    let frHip = 0.02, frKnee = -0.03;
    let blHip = -0.22, blKnee = 0.42;
    let brHip = -0.22, brKnee = 0.42;

    // Real Maggie medium wide-set, slightly swept-back triangular airplane ears (image_3..5!)
    let earLSpread = 0.84, earRSpread = 0.84;
    let earLPitch = -0.30, earRPitch = -0.30;
    let earLYaw = -0.28, earRYaw = 0.28;

    let blinkTarget = pulseBlink;
    let squintTarget = 0.0;
    let tongueTarget = 0.0;
    let tailBasePitch = -0.46;
    let tail2Pitch = 0.28;
    let tail3Pitch = 0.32;
    let tailWagFreq = 5.6 + state.petExcitement * 9.0;
    let tailWagAmp = 0.24 + state.petExcitement * 0.48;

    // Gentle head look-at toward viewer during alert poses
    if (state.action === 'idle' || state.action === 'sit' || state.action === 'sphinx' || state.action === 'squint') {
      const toCamX = state.lookTarget.x - root.position.x;
      const toCamZ = state.lookTarget.z - root.position.z;
      const worldYaw = Math.atan2(toCamX, toCamZ);
      const relYaw = shortestAngleDiff(state.heading, worldYaw);
      const maxYaw = state.action === 'squint' ? 0.68 : 0.56;
      const clampedYaw = Math.max(-maxYaw, Math.min(maxYaw, relYaw));
      neckYaw = clampedYaw * 0.36;
      headYaw = clampedYaw * 0.64;
      headRoll = Math.sin(t * 0.85) * 0.075 + state.petExcitement * 0.12 * Math.sin(t * 4.5);
    }

    if (state.action === 'walk') {
      // Maggie's jaunty doorway trot (image_3.png): brisk short-legged bounce, wide airplane ears, high plumed tail
      const p = state.walkPhase;
      const sA = Math.sin(p);
      const sB = Math.sin(p + Math.PI);
      const liftA = Math.max(0, Math.cos(p));
      const liftB = Math.max(0, Math.cos(p + Math.PI));
      const amp = Math.min(1, walkSpeed * 1.15);

      bodyY = 0.475 + Math.abs(Math.sin(p)) * 0.024 * amp;
      bodyPitch = 0.035 * amp;
      bodyRoll = Math.sin(p) * 0.050 * amp;

      flHip = sA * 0.46 * amp;
      flKnee = -liftA * 0.62 * amp - 0.05;
      brHip = -0.22 + sA * 0.42 * amp;
      brKnee = 0.42 + liftA * 0.54 * amp;

      frHip = sB * 0.46 * amp;
      frKnee = -liftB * 0.62 * amp - 0.05;
      blHip = -0.22 + sB * 0.42 * amp;
      blKnee = 0.42 + liftB * 0.54 * amp;

      neckPitch = 0.14;
      headPitch = -0.10;
      const earBob = Math.sin(p * 2) * 0.06 * amp;
      earLSpread = 0.94 + earBob;
      earRSpread = 0.94 + earBob;
      earLPitch = -0.22;
      earRPitch = -0.22;
      tailBasePitch = -0.36;
      tail2Pitch = 0.30;
      tail3Pitch = 0.34;
      tailWagFreq = 9.8;
      tailWagAmp = 0.36;
      tongueTarget = 0.55;
    } else if (state.action === 'sit') {
      // Maggie's dignified broad-chest sit (image_5.png, #10, #13, #44): zero floor sink!
      bodyY = 0.375 + breath * 0.006;
      bodyPitch = -0.48;
      flHip = 0.48;
      flKnee = -0.02;
      frHip = 0.48;
      frKnee = -0.02;
      blHip = -1.24;
      blKnee = 2.04;
      brHip = -1.24;
      brKnee = 2.04;
      neckPitch = 0.42;
      headPitch = 0.06;
      headRoll = 0.12 * Math.sin(t * 0.9) + 0.05;
      earLSpread = 0.88;
      earRSpread = 0.88;
      earLPitch = -0.32;
      earRPitch = -0.32;
      tailBasePitch = -1.12;
      tail2Pitch = 0.18;
      tail3Pitch = 0.20;
      tailWagFreq = 6.2 + state.petExcitement * 7.5;
      tailWagAmp = 0.30 + state.petExcitement * 0.40;
      tongueTarget = state.petExcitement > 0.25 ? 0.8 : 0.0;
    } else if (state.action === 'sphinx') {
      // Maggie's iconic couch/rug Sphinx Lounge (#16, #21, #34, #40, #45): zero floor sink!
      bodyY = 0.245 + breath * 0.006;
      bodyPitch = 0.03;
      flHip = -1.52;
      flKnee = -0.02;
      frHip = -1.52;
      frKnee = -0.02;
      blHip = -1.44;
      blKnee = 2.12;
      brHip = -1.44;
      brKnee = 2.12;
      neckPitch = -0.02;
      headPitch = 0.02 + breath * 0.015;
      earLSpread = 0.94;
      earRSpread = 0.94;
      earLPitch = -0.34;
      earRPitch = -0.34;
      tailBasePitch = -1.36;
      tail2Pitch = 0.10;
      tail3Pitch = 0.12;
      tailWagFreq = 2.8;
      tailWagAmp = 0.12;
      tongueTarget = 0.0;
    } else if (state.action === 'squint') {
      // Maggie's ICONIC Sunbeam Airplane-Ear Squint (image_2.png):
      // full bright-white chest proud, wide horizontal Yoda/airplane ears, crisp dark squint slits, wagging tail!
      bodyY = 0.475 + breath * 0.006;
      bodyPitch = 0.05;
      flHip = 0.05;
      flKnee = -0.04;
      frHip = -0.04;
      frKnee = 0.02;
      blHip = -0.23;
      blKnee = 0.43;
      brHip = -0.23;
      brKnee = 0.43;
      neckPitch = 0.14;
      headPitch = -0.12;
      headRoll = 0.06 + Math.sin(t * 1.4) * 0.04;
      earLSpread = 1.24;
      earRSpread = 1.24;
      earLPitch = -0.26;
      earRPitch = -0.26;
      earLYaw = -0.32;
      earRYaw = 0.32;
      squintTarget = 1.0;
      blinkTarget = 0.0;
      tailBasePitch = -0.34;
      tail2Pitch = 0.28;
      tail3Pitch = 0.32;
      tailWagFreq = 11.2;
      tailWagAmp = 0.44;
      tongueTarget = 0.0;
    } else if (state.action === 'roll') {
      // FIXED Roll Over: back/spine rests gently at y≈0.06 while neck & head extend FORWARD along +Z
      // and slightly UP toward the viewer (head/ears/nose 100% ABOVE floor — zero ground clipping!)
      bodyY = 0.275 + Math.sin(t * 2.4) * 0.008;
      bodyPitch = -0.04;
      bodyRoll = 2.74 + Math.sin(t * 2.4) * 0.14;
      const kick = Math.sin(t * 6.4);
      flHip = 0.36 + kick * 0.16;
      flKnee = -1.42 - kick * 0.18;
      frHip = 0.32 - kick * 0.16;
      frKnee = -1.36 + kick * 0.18;
      blHip = -0.68 - kick * 0.16;
      blKnee = 1.38 + kick * 0.20;
      brHip = -0.62 + kick * 0.16;
      brKnee = 1.32 - kick * 0.20;
      neckPitch = 1.14;
      headPitch = 0.22;
      headYaw = Math.sin(t * 1.8) * 0.24;
      headRoll = -0.18 + Math.sin(t * 2.4) * 0.10;
      earLSpread = 1.10;
      earRSpread = 1.10;
      earLPitch = -0.28;
      earRPitch = -0.28;
      earLYaw = -0.30;
      earRYaw = 0.30;
      squintTarget = 0.50;
      tailBasePitch = -1.62;
      tail2Pitch = -0.14;
      tail3Pitch = -0.10;
      tailWagFreq = 11.0;
      tailWagAmp = 0.46;
      tongueTarget = 1.0;
    } else if (state.action === 'flop') {
      // Maggie's Iconic Couch Side-Flop Stretch Nap (image.png, #43, #52):
      // lying completely on her side with BOTH ears cleanly above the floor (zero floor-clip!),
      // front legs stretched stiff forward, hind legs bent showing dark black paw pads, tail straight behind!
      bodyY = 0.245 + breath * 0.005;
      bodyPitch = 0.0;
      bodyRoll = 1.48;
      flHip = -1.48;
      flKnee = -0.05;
      frHip = -1.24;
      frKnee = -0.34;
      blHip = -0.56;
      blKnee = 1.24;
      brHip = -0.38;
      brKnee = 1.16;
      neckPitch = 0.78;
      neckYaw = -0.06;
      headPitch = 0.16 + breath * 0.014;
      headYaw = 0.04;
      headRoll = 0.0;
      // Top ear (left) rests angled back/up like image.png; bottom ear (right) tucks gently back along nape above floor!
      earLSpread = 0.86;
      earLPitch = -0.36;
      earLYaw = -0.32;
      earRSpread = 0.18;
      earRPitch = -1.18;
      earRYaw = 0.18;
      blinkTarget = 1.0;
      squintTarget = 0.0;
      tailBasePitch = -1.46;
      tail2Pitch = -0.06;
      tail3Pitch = -0.06;
      tailWagFreq = 1.2;
      tailWagAmp = 0.04;
      tongueTarget = 0.0;
    }

    // Petting bliss: horizontal airplane ears + happy sunbeam squint!
    if (state.petExcitement > 0.05 && state.action !== 'flop') {
      squintTarget = Math.max(squintTarget, state.petExcitement * 0.92);
      earLSpread = Math.min(1.32, earLSpread + state.petExcitement * 0.28);
      earRSpread = Math.min(1.32, earRSpread + state.petExcitement * 0.28);
      earLPitch -= state.petExcitement * 0.14;
      earRPitch -= state.petExcitement * 0.14;
      tongueTarget = Math.max(tongueTarget, state.petExcitement * 0.85);
    }

    const k = 7.5;
    body.position.y = damp(body.position.y, bodyY, k, safeDt);
    body.rotation.x = damp(body.rotation.x, bodyPitch, k, safeDt);
    body.rotation.z = damp(body.rotation.z, bodyRoll, k, safeDt);

    neck.rotation.x = damp(neck.rotation.x, neckPitch, k, safeDt);
    neck.rotation.y = damp(neck.rotation.y, neckYaw, k, safeDt);
    head.rotation.x = damp(head.rotation.x, headPitch, k, safeDt);
    head.rotation.y = damp(head.rotation.y, headYaw, k, safeDt);
    head.rotation.z = damp(head.rotation.z, headRoll, k, safeDt);

    const earTwitch = state.action === 'flop' ? 0 : Math.pow(Math.max(0, Math.sin(t * 1.15)), 16) * 0.12;
    earL.rotation.x = damp(earL.rotation.x, earLPitch + earTwitch, 10, safeDt);
    earL.rotation.y = damp(earL.rotation.y, earLYaw, 10, safeDt);
    earL.rotation.z = damp(earL.rotation.z, -earLSpread, 10, safeDt);
    earR.rotation.x = damp(earR.rotation.x, earRPitch, 10, safeDt);
    earR.rotation.y = damp(earR.rotation.y, earRYaw, 10, safeDt);
    earR.rotation.z = damp(earR.rotation.z, earRSpread, 10, safeDt);

    state.blinkAmt = damp(state.blinkAmt, blinkTarget, 16, safeDt);
    state.squintAmt = damp(state.squintAmt, squintTarget, 12, safeDt);
    state.tongueAmt = damp(state.tongueAmt, tongueTarget, 9, safeDt);

    const lk = state.action === 'walk' ? 16 : 7.5;
    legFL.up.rotation.x = damp(legFL.up.rotation.x, flHip, lk, safeDt);
    legFL.lo.rotation.x = damp(legFL.lo.rotation.x, flKnee, lk, safeDt);
    legFR.up.rotation.x = damp(legFR.up.rotation.x, frHip, lk, safeDt);
    legFR.lo.rotation.x = damp(legFR.lo.rotation.x, frKnee, lk, safeDt);
    legBL.up.rotation.x = damp(legBL.up.rotation.x, blHip, lk, safeDt);
    legBL.lo.rotation.x = damp(legBL.lo.rotation.x, blKnee, lk, safeDt);
    legBR.up.rotation.x = damp(legBR.up.rotation.x, brHip, lk, safeDt);
    legBR.lo.rotation.x = damp(legBR.lo.rotation.x, brKnee, lk, safeDt);

    tail1.rotation.x = damp(tail1.rotation.x, tailBasePitch, k, safeDt);
    tail2.rotation.x = damp(tail2.rotation.x, tail2Pitch, k, safeDt);
    tail3.rotation.x = damp(tail3.rotation.x, tail3Pitch, k, safeDt);
    tail1.rotation.z = Math.sin(t * tailWagFreq) * tailWagAmp;
    tail2.rotation.z = Math.sin(t * tailWagFreq - 0.55) * tailWagAmp * 0.85;
    tail3.rotation.z = Math.sin(t * tailWagFreq - 1.10) * tailWagAmp * 0.70;

    root.updateMatrixWorld(true);
  }

  return {
    root,
    bones,
    state,
    update,
    setMode,
    toggleScatter,
    callToPoint,
    applyPet,
    getHeadWorldPosition,
    getBodyWorldPosition,
    setLookTarget: (v) => state.lookTarget.copy(v),
  };
}
