// Invisible articulated 3D Maggie skeletal rig & smooth living behavior controller
// Drives the shifting 2D-in-3D holographic cloud of floating Maggie photographs!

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

  const body = new THREE.Group();
  body.position.set(0, 0.62, 0);
  root.add(body);

  const neck = new THREE.Group();
  neck.position.set(0, 0.11, 0.30);
  body.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.12);
  neck.add(head);

  const nose = new THREE.Group();
  nose.position.set(0, 0.026, 0.328);
  head.add(nose);

  const eyeL = new THREE.Group();
  eyeL.position.set(0.088, 0.078, 0.132);
  head.add(eyeL);

  const eyeR = new THREE.Group();
  eyeR.position.set(-0.088, 0.078, 0.132);
  head.add(eyeR);

  const lidL = new THREE.Group();
  lidL.position.set(0.088, 0.082, 0.138);
  head.add(lidL);

  const lidR = new THREE.Group();
  lidR.position.set(-0.088, 0.082, 0.138);
  head.add(lidR);

  const tongue = new THREE.Group();
  tongue.position.set(0, -0.028, 0.23);
  head.add(tongue);

  const earL = new THREE.Group();
  earL.position.set(0.106, 0.140, -0.018);
  head.add(earL);

  const earR = new THREE.Group();
  earR.position.set(-0.106, 0.140, -0.018);
  head.add(earR);

  function makeFrontLeg(side) {
    const up = new THREE.Group();
    up.position.set(side * 0.115, -0.05, 0.25);
    body.add(up);
    const lo = new THREE.Group();
    lo.position.set(0, -0.262, -0.006);
    up.add(lo);
    const paw = new THREE.Group();
    paw.position.set(0, -0.270, 0.024);
    lo.add(paw);
    return { up, lo, paw };
  }

  function makeBackLeg(side) {
    const up = new THREE.Group();
    up.position.set(side * 0.122, -0.02, -0.30);
    body.add(up);
    const lo = new THREE.Group();
    lo.position.set(0, -0.276, -0.012);
    up.add(lo);
    const paw = new THREE.Group();
    paw.position.set(0, -0.276, 0.022);
    lo.add(paw);
    return { up, lo, paw };
  }

  const legFL = makeFrontLeg(1);
  const legFR = makeFrontLeg(-1);
  const legBL = makeBackLeg(1);
  const legBR = makeBackLeg(-1);

  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.105, -0.43);
  body.add(tail1);
  const tail2 = new THREE.Group();
  tail2.position.set(0, 0.165, -0.03);
  tail1.add(tail2);
  const tail3 = new THREE.Group();
  tail3.position.set(0, 0.155, 0.03);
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
    mode: 'roam',             // 'roam' | 'walk' | 'sit' | 'roll' | 'nap' | 'stand'
    action: 'idle',           // 'idle' | 'walk' | 'sit' | 'roll' | 'nap'
    autoTimer: 4.5,
    time: 0,
    walkPhase: 0,
    targetPos: null,
    heading: 0.42,
    lookTarget: new THREE.Vector3(1.2, 1.0, 2.5),
    blinkTimer: 2.8,
    blinkProgress: 0,
    blinkAmt: 0,              // 0 = eyes wide open, 1 = eyes closed
    tongueAmt: 0,             // 0 = tucked, 1 = out happy
    petExcitement: 0,
    bellyPetAccum: 0,
    scattered: false,
    onActionChange: null,
  };

  root.rotation.y = state.heading;

  function applyStandingRest() {
    body.position.set(0, 0.62, 0);
    body.rotation.set(0, 0, 0);
    neck.rotation.set(0.08, 0, 0);
    head.rotation.set(-0.06, 0, 0);
    earL.rotation.set(0.12, 0.16, -0.44);
    earR.rotation.set(0.12, -0.16, 0.44);
    legFL.up.rotation.set(0.02, 0, 0);
    legFL.lo.rotation.set(-0.04, 0, 0);
    legFR.up.rotation.set(0.02, 0, 0);
    legFR.lo.rotation.set(-0.04, 0, 0);
    legBL.up.rotation.set(-0.14, 0, 0);
    legBL.lo.rotation.set(0.20, 0, 0);
    legBR.up.rotation.set(-0.14, 0, 0);
    legBR.lo.rotation.set(0.20, 0, 0);
    tail1.rotation.set(-0.52, 0, 0);
    tail2.rotation.set(0.22, 0, 0);
    tail3.rotation.set(0.24, 0, 0);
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
      state.autoTimer = 2.4;
      setAction('idle');
    } else if (mode === 'walk') {
      pickRandomWalkTarget();
    } else if (mode === 'sit') {
      state.targetPos = null;
      setAction('sit');
    } else if (mode === 'roll') {
      state.targetPos = null;
      setAction('roll');
    } else if (mode === 'nap') {
      state.targetPos = null;
      setAction('nap');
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
      const rad = 0.7 + Math.random() * 1.8;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      if (Math.hypot(tx - root.position.x, tz - root.position.z) > 0.75) {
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
    const safeDt = Math.min(dt, 0.05);
    state.time += safeDt;
    const t = state.time;

    state.petExcitement = Math.max(0, state.petExcitement - safeDt * 0.45);
    if (state.petExcitement < 0.05) state.bellyPetAccum = Math.max(0, state.bellyPetAccum - safeDt * 0.5);

    if (state.mode === 'roam' && !state.scattered) {
      state.autoTimer -= safeDt;
      if (state.autoTimer <= 0 && state.action !== 'walk') {
        const r = Math.random();
        if (r < 0.44) {
          pickRandomWalkTarget();
          state.autoTimer = 7.0;
        } else if (r < 0.66) {
          setAction('sit');
          state.autoTimer = 5.5 + Math.random() * 4.0;
        } else if (r < 0.82) {
          setAction('roll');
          state.autoTimer = 5.0 + Math.random() * 3.0;
        } else if (r < 0.94) {
          setAction('nap');
          state.autoTimer = 6.5 + Math.random() * 4.0;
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
          setAction(Math.random() < 0.45 ? 'sit' : 'idle');
          state.autoTimer = 4.5 + Math.random() * 3.5;
        }
      } else {
        const desiredHeading = Math.atan2(dx, dz);
        const angleErr = shortestAngleDiff(state.heading, desiredHeading);
        state.heading += angleErr * Math.min(1, safeDt * 5.2);
        root.rotation.y = state.heading;

        const alignFactor = Math.max(0.15, Math.cos(Math.min(Math.PI * 0.5, Math.abs(angleErr))));
        const speed = 1.02 * alignFactor * Math.min(1, dist * 1.8);
        root.position.x += Math.sin(state.heading) * speed * safeDt;
        root.position.z += Math.cos(state.heading) * speed * safeDt;
        walkSpeed = speed;
        state.walkPhase += safeDt * (6.8 + speed * 3.2);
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

    const breath = Math.sin(t * (state.action === 'nap' ? 1.8 : 2.9));
    let bodyY = 0.62 + breath * 0.008;
    let bodyPitch = 0;
    let bodyRoll = 0;
    let neckPitch = 0.08;
    let neckYaw = 0;
    let headPitch = -0.06;
    let headYaw = 0;
    let headRoll = 0;

    let flHip = 0.02, flKnee = -0.04;
    let frHip = 0.02, frKnee = -0.04;
    let blHip = -0.14, blKnee = 0.20;
    let brHip = -0.14, brKnee = 0.20;

    let earSpread = 0.44;
    let earPitch = 0.12;
    let blinkTarget = pulseBlink;
    let tongueTarget = 0.0;
    let tailBasePitch = -0.52;
    let tailWagFreq = 5.5 + state.petExcitement * 9.0;
    let tailWagAmp = 0.24 + state.petExcitement * 0.48;

    if (state.action === 'idle' || state.action === 'sit') {
      const toCamX = state.lookTarget.x - root.position.x;
      const toCamZ = state.lookTarget.z - root.position.z;
      const worldYaw = Math.atan2(toCamX, toCamZ);
      const relYaw = shortestAngleDiff(state.heading, worldYaw);
      const clampedYaw = Math.max(-0.55, Math.min(0.55, relYaw));
      neckYaw = clampedYaw * 0.35;
      headYaw = clampedYaw * 0.65;
      headRoll = Math.sin(t * 0.85) * 0.08 + state.petExcitement * 0.12 * Math.sin(t * 4.5);
    }

    if (state.action === 'walk') {
      const p = state.walkPhase;
      const sA = Math.sin(p);
      const sB = Math.sin(p + Math.PI);
      const liftA = Math.max(0, Math.cos(p));
      const liftB = Math.max(0, Math.cos(p + Math.PI));
      const amp = Math.min(1, walkSpeed * 1.1);

      bodyY = 0.61 + Math.abs(Math.sin(p)) * 0.03 * amp;
      bodyPitch = 0.04 * amp;
      bodyRoll = Math.sin(p) * 0.045 * amp;

      flHip = sA * 0.48 * amp;
      flKnee = -liftA * 0.65 * amp - 0.06;
      brHip = -0.14 + sA * 0.44 * amp;
      brKnee = 0.20 + liftA * 0.58 * amp;

      frHip = sB * 0.48 * amp;
      frKnee = -liftB * 0.65 * amp - 0.06;
      blHip = -0.14 + sB * 0.44 * amp;
      blKnee = 0.20 + liftB * 0.58 * amp;

      neckPitch = 0.14;
      headPitch = -0.12;
      earSpread = 0.38;
      earPitch = 0.20;
      tailWagFreq = 9.0;
      tailWagAmp = 0.34;
      tongueTarget = 0.65;
    } else if (state.action === 'sit') {
      bodyY = 0.42 + breath * 0.006;
      bodyPitch = -0.46;
      flHip = 0.42;
      flKnee = 0.04;
      frHip = 0.42;
      frKnee = 0.04;
      blHip = -1.24;
      blKnee = 1.62;
      brHip = -1.24;
      brKnee = 1.62;
      neckPitch = 0.38;
      headPitch = 0.06;
      headRoll = 0.14 * Math.sin(t * 0.9) + 0.06;
      earSpread = 0.42;
      earPitch = 0.16;
      tailBasePitch = -1.15;
      tailWagFreq = 6.2 + state.petExcitement * 7.5;
      tailWagAmp = 0.32 + state.petExcitement * 0.40;
      tongueTarget = state.petExcitement > 0.25 ? 0.8 : 0.0;
    } else if (state.action === 'roll') {
      bodyY = 0.26;
      bodyPitch = -0.05;
      bodyRoll = 2.66 + Math.sin(t * 2.4) * 0.16;
      const kick = Math.sin(t * 6.8);
      flHip = 0.48 + kick * 0.16;
      flKnee = -1.48 - kick * 0.18;
      frHip = 0.44 - kick * 0.16;
      frKnee = -1.42 + kick * 0.18;
      blHip = -1.08 - kick * 0.16;
      blKnee = 1.68 + kick * 0.20;
      brHip = -1.02 + kick * 0.16;
      brKnee = 1.62 - kick * 0.20;
      neckPitch = -0.26;
      headPitch = -0.18;
      headYaw = Math.sin(t * 1.9) * 0.25;
      earSpread = 0.78;
      earPitch = -0.34;
      tailBasePitch = -0.95;
      tailWagFreq = 11.5;
      tailWagAmp = 0.54;
      tongueTarget = 1.0;
    } else if (state.action === 'nap') {
      bodyY = 0.22 + breath * 0.008;
      bodyPitch = 0.05;
      flHip = -1.32;
      flKnee = -0.16;
      frHip = -1.32;
      frKnee = -0.16;
      blHip = -1.34;
      blKnee = 2.02;
      brHip = -1.34;
      brKnee = 2.02;
      neckPitch = 0.28;
      headPitch = 0.20 + breath * 0.025;
      headYaw = 0.14;
      headRoll = 0.08;
      earSpread = 0.56;
      earPitch = -0.05;
      blinkTarget = 1.0;
      tailBasePitch = -1.28;
      tailWagFreq = 1.4;
      tailWagAmp = 0.06;
      tongueTarget = 0.0;
    }

    if (state.petExcitement > 0.05 && state.action !== 'nap') {
      blinkTarget = Math.max(blinkTarget, state.petExcitement * 0.65);
      earSpread += state.petExcitement * 0.24;
      earPitch -= state.petExcitement * 0.26;
      tongueTarget = Math.max(tongueTarget, state.petExcitement * 0.9);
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

    const earTwitch = Math.pow(Math.max(0, Math.sin(t * 1.15)), 16) * 0.14;
    earL.rotation.x = damp(earL.rotation.x, earPitch + earTwitch, 10, safeDt);
    earL.rotation.z = damp(earL.rotation.z, -earSpread, 10, safeDt);
    earR.rotation.x = damp(earR.rotation.x, earPitch, 10, safeDt);
    earR.rotation.z = damp(earR.rotation.z, earSpread, 10, safeDt);

    state.blinkAmt = damp(state.blinkAmt, blinkTarget, 16, safeDt);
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
