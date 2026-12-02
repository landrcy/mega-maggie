// Articulated 3D Maggie skeleton, sculpted anatomical parts & smooth living behavior controller
// Proportions directly modeled on Maggie's real photos (#883, #43, #822, #133, #494, #121)

import * as THREE from 'three';
import { buildLoftPart, buildRadarEarParts, buildEllipsoidPart } from './maggieGeometry.js';
import { createMosaicPartMaterial } from './mosaicShader.js';

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function shortestAngleDiff(a, b) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function createMegaMaggie(sharedUniforms) {
  const root = new THREE.Group();
  root.name = 'MegaMaggieRoot';

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.61, 0);
  root.add(bodyPivot);

  const parts = [];
  const meshes = [];
  const partByMesh = new Map();

  function registerPart({ name, built, parent, pos = [0, 0, 0], rot = [0, 0, 0], gloss = 0.0, doubleSided = false }) {
    const partId = parts.length;
    const material = createMosaicPartMaterial({
      sharedUniforms,
      cols: built.cols,
      rows: built.rows,
      partId,
      gloss,
      doubleSided,
    });
    const mesh = new THREE.Mesh(built.geometry, material);
    mesh.name = name;
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    parent.add(mesh);

    const record = {
      partId,
      name,
      mesh,
      material,
      cols: built.cols,
      rows: built.rows,
      sampleCell: built.sampleCell,
      gridIds: null,
      tileTexture: null,
    };
    parts.push(record);
    meshes.push(mesh);
    partByMesh.set(mesh, record);
    return record;
  }

  // ==================== 1. SLEEK ATHLETIC TORSO ====================
  // Front cap tucked smoothly upward into neck base & rear cap tucked inside tail base -> ZERO visible polar starburst!
  const torsoBuilt = buildLoftPart({
    axis: 'z',
    radialSegs: 32,
    tileSize: 0.048,
    capStartOffset: [0, 0.07, -0.05], // tucked cleanly inside rump/tail base
    capEndOffset:   [0, 0.11, -0.02], // tucked cleanly up inside neck/chest join — no starburst on front chest!
    rings: [
      { z: -0.43, y: 0.03, rx: 0.118, ry: 0.128, botScale: 0.90 },
      { z: -0.32, y: 0.03, rx: 0.165, ry: 0.165, botScale: 0.96 }, // rounded haunches
      { z: -0.16, y: 0.04, rx: 0.145, ry: 0.145, botScale: 0.86 }, // athletic waist tuck-up
      { z:  0.02, y: 0.02, rx: 0.165, ry: 0.175, botScale: 1.05 }, // ribcage
      { z:  0.18, y: 0.00, rx: 0.176, ry: 0.205, botScale: 1.10 }, // deep chest brisket
      { z:  0.32, y: 0.02, rx: 0.158, ry: 0.182, botScale: 1.00 }, // smooth chest front curve
      { z:  0.39, y: 0.06, rx: 0.118, ry: 0.132, botScale: 0.92 }, // blends straight up into throat & neck!
    ],
  });
  registerPart({ name: 'torso', built: torsoBuilt, parent: bodyPivot });

  // ==================== 2. FULL, NATURAL SLOPED NECK ====================
  // Shorter, fuller, gently angled forward — matches Maggie's real athletic proportions (#822 & #133)!
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.11, 0.30);
  bodyPivot.add(neckPivot);

  const neckBuilt = buildLoftPart({
    axis: 'y',
    radialSegs: 24,
    tileSize: 0.045,
    rings: [
      { y: -0.10, z: -0.02, rx: 0.152, ry: 0.165 }, // broad seamless merge into shoulders & chest!
      { y:  0.00, z:  0.02, rx: 0.134, ry: 0.148 },
      { y:  0.10, z:  0.06, rx: 0.122, ry: 0.132 },
      { y:  0.20, z:  0.10, rx: 0.116, ry: 0.124 },
      { y:  0.26, z:  0.12, rx: 0.112, ry: 0.118 },
    ],
  });
  registerPart({ name: 'neck', built: neckBuilt, parent: neckPivot });

  // ==================== 3. ADORABLE SCULPTED MAGGIE HEAD & SLENDER SNOUT ====================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.24, 0.12);
  neckPivot.add(headPivot);

  // Front cap tucked cleanly inside the sculpted dark nose; fuller apple-wedge cranium & refined snout!
  const headBuilt = buildLoftPart({
    axis: 'z',
    radialSegs: 34,
    tileSize: 0.032,
    capEndOffset: [0, 0.006, 0.025], // pole hidden cleanly inside sculpted nose
    rings: [
      { z: -0.16, y:  0.056, rx: 0.132, ry: 0.128 },                                  // occiput
      { z: -0.06, y:  0.070, rx: 0.174, ry: 0.164, topScale: 1.05 },                  // domed cranium
      { z:  0.03, y:  0.068, rx: 0.178, ry: 0.164, topScale: 1.04 },                  // sweet full cheeks & brow
      { z:  0.10, y:  0.050, rx: 0.150, ry: 0.134, topScale: 0.94 },                  // eye sockets
      { z:  0.15, y:  0.030, rx: 0.114, ry: 0.098, topScale: 0.78, botScale: 0.95 },  // crisp canine stop!
      { z:  0.21, y:  0.018, rx: 0.086, ry: 0.076, topScale: 0.84, flatBot: 0.36 },   // slender upper muzzle
      { z:  0.27, y:  0.015, rx: 0.064, ry: 0.058, topScale: 0.88, flatBot: 0.36 },   // refined snout tip
      { z:  0.30, y:  0.016, rx: 0.048, ry: 0.044, topScale: 0.90, flatBot: 0.30 },   // joins seamlessly into nose
    ],
  });
  registerPart({ name: 'head', built: headBuilt, parent: headPivot });

  // Sculpted Dark Chocolate-Black Leather Nose (100% deepest dark untinted Maggie photos!)
  const noseBuilt = buildEllipsoidPart({ rx: 0.050, ry: 0.038, rz: 0.035, cols: 5, rows: 4 });
  registerPart({
    name: 'nose',
    built: noseBuilt,
    parent: headPivot,
    pos: [0, 0.025, 0.320],
    gloss: 0.34,
  });

  // Big Soulful Dark Eyes (unobstructed, glossy, deep dark Maggie photos + 1 delicate white catchlight tile!)
  const eyeBuiltL = buildEllipsoidPart({ rx: 0.048, ry: 0.050, rz: 0.040, cols: 8, rows: 6 });
  const eyeBuiltR = buildEllipsoidPart({ rx: 0.048, ry: 0.050, rz: 0.040, cols: 8, rows: 6 });
  registerPart({
    name: 'eyeL',
    built: eyeBuiltL,
    parent: headPivot,
    pos: [0.088, 0.078, 0.118],
    rot: [0, 0.28, 0],
    gloss: 0.48,
  });
  registerPart({
    name: 'eyeR',
    built: eyeBuiltR,
    parent: headPivot,
    pos: [-0.088, 0.078, 0.118],
    rot: [0, -0.28, 0],
    gloss: 0.48,
  });

  // Articulated Blinking Upper Eyelids — rotated cleanly BEHIND the eye at rest (-1.45 rad) so dark eyes shine wide open!
  const lidPivotL = new THREE.Group();
  lidPivotL.position.set(0.088, 0.078, 0.118);
  lidPivotL.rotation.set(0, 0.28, 0);
  headPivot.add(lidPivotL);

  const lidPivotR = new THREE.Group();
  lidPivotR.position.set(-0.088, 0.078, 0.118);
  lidPivotR.rotation.set(0, -0.28, 0);
  headPivot.add(lidPivotR);

  const lidBuiltL = buildEllipsoidPart({
    rx: 0.053, ry: 0.054, rz: 0.045,
    cols: 4, rows: 3,
    thetaStart: 0, thetaLength: Math.PI * 0.54,
    segW: 16, segH: 10,
  });
  const lidBuiltR = buildEllipsoidPart({
    rx: 0.053, ry: 0.054, rz: 0.045,
    cols: 4, rows: 3,
    thetaStart: 0, thetaLength: Math.PI * 0.54,
    segW: 16, segH: 10,
  });
  registerPart({ name: 'lidL', built: lidBuiltL, parent: lidPivotL, doubleSided: true });
  registerPart({ name: 'lidR', built: lidBuiltR, parent: lidPivotR, doubleSided: true });

  // Cute Articulated Rosy-Pink Happy Tongue
  const tonguePivot = new THREE.Group();
  tonguePivot.position.set(0, -0.028, 0.225);
  headPivot.add(tonguePivot);
  const tongueBuilt = buildLoftPart({
    axis: 'z',
    radialSegs: 16,
    tileSize: 0.022,
    minCols: 4,
    minRows: 4,
    rings: [
      { z: 0.00, y:  0.000, rx: 0.026, ry: 0.010 },
      { z: 0.05, y: -0.008, rx: 0.030, ry: 0.010 },
      { z: 0.09, y: -0.028, rx: 0.026, ry: 0.008 },
      { z: 0.12, y: -0.044, rx: 0.016, ry: 0.006 },
    ],
  });
  registerPart({ name: 'tongue', built: tongueBuilt, parent: tonguePivot });

  // ==================== 4. ICONIC GIANT UPRIGHT RADAR EARS ====================
  // Embedded seamlessly into the rounded skull crown with rosy-pink concave insides & pale-fawn backs!
  const earPivotL = new THREE.Group();
  earPivotL.position.set(0.106, 0.142, -0.018);
  headPivot.add(earPivotL);

  const earPivotR = new THREE.Group();
  earPivotR.position.set(-0.106, 0.142, -0.018);
  headPivot.add(earPivotR);

  const earShellsL = buildRadarEarParts({ height: 0.37, baseWidth: 0.195, depth: 0.036, tileSize: 0.036, mirrorX: 1 });
  const earShellsR = buildRadarEarParts({ height: 0.37, baseWidth: 0.195, depth: 0.036, tileSize: 0.036, mirrorX: -1 });
  registerPart({ name: 'earInnerL', built: earShellsL.inner, parent: earPivotL, doubleSided: true });
  registerPart({ name: 'earOuterL', built: earShellsL.outer, parent: earPivotL, doubleSided: true });
  registerPart({ name: 'earInnerR', built: earShellsR.inner, parent: earPivotR, doubleSided: true });
  registerPart({ name: 'earOuterR', built: earShellsR.outer, parent: earPivotR, doubleSided: true });

  // ==================== 5. FOUR SMOOTHLY TUCKED ARTICULATED LEGS & PAWS ====================
  function buildFrontLeg(sideSign, suffix) {
    const hip = new THREE.Group();
    // Tucked smoothly inside the ribcage contour so shoulders flow seamlessly with ZERO poking cylinder corners!
    hip.position.set(sideSign * 0.102, -0.05, 0.245);
    bodyPivot.add(hip);

    const upperBuilt = buildLoftPart({
      axis: 'y',
      radialSegs: 20,
      tileSize: 0.044,
      minCols: 6,
      minRows: 4,
      rings: [
        { y:  0.07, z:  0.00, rx: 0.068, ry: 0.082 }, // smooth rounded top nested inside chest
        { y: -0.04, z:  0.00, rx: 0.070, ry: 0.078 },
        { y: -0.17, z: -0.004, rx: 0.056, ry: 0.060 },
        { y: -0.265, z: -0.006, rx: 0.047, ry: 0.049 },
      ],
    });
    registerPart({ name: `legF${suffix}_up`, built: upperBuilt, parent: hip });

    const knee = new THREE.Group();
    knee.position.set(0, -0.262, -0.006);
    hip.add(knee);

    const lowerBuilt = buildLoftPart({
      axis: 'y',
      radialSegs: 18,
      tileSize: 0.042,
      minCols: 5,
      minRows: 5,
      rings: [
        { y:  0.02, z: 0.000, rx: 0.046, ry: 0.048 },
        { y: -0.09, z: 0.004, rx: 0.041, ry: 0.043 },
        { y: -0.20, z: 0.008, rx: 0.037, ry: 0.039 },
        { y: -0.27, z: 0.012, rx: 0.035, ry: 0.037 },
      ],
    });
    registerPart({ name: `legF${suffix}_lo`, built: lowerBuilt, parent: knee });

    const pawPivot = new THREE.Group();
    pawPivot.position.set(0, -0.268, 0.026);
    knee.add(pawPivot);

    const pawBuilt = buildEllipsoidPart({ rx: 0.046, ry: 0.032, rz: 0.064, cols: 5, rows: 4 });
    registerPart({ name: `pawF${suffix}`, built: pawBuilt, parent: pawPivot });

    return { hip, knee, paw: pawPivot };
  }

  function buildBackLeg(sideSign, suffix) {
    const hip = new THREE.Group();
    // Tucked smoothly into rounded haunch volume
    hip.position.set(sideSign * 0.110, -0.02, -0.295);
    bodyPivot.add(hip);

    const upperBuilt = buildLoftPart({
      axis: 'y',
      radialSegs: 22,
      tileSize: 0.046,
      minCols: 6,
      minRows: 4,
      rings: [
        { y:  0.07, z:  0.01, rx: 0.072, ry: 0.105 }, // smoothly tucked upper thigh
        { y: -0.05, z:  0.02, rx: 0.080, ry: 0.100 },
        { y: -0.18, z:  0.01, rx: 0.062, ry: 0.070 },
        { y: -0.28, z: -0.01, rx: 0.048, ry: 0.052 },
      ],
    });
    registerPart({ name: `legB${suffix}_up`, built: upperBuilt, parent: hip });

    const knee = new THREE.Group();
    knee.position.set(0, -0.275, -0.012);
    hip.add(knee);

    const lowerBuilt = buildLoftPart({
      axis: 'y',
      radialSegs: 18,
      tileSize: 0.042,
      minCols: 5,
      minRows: 5,
      rings: [
        { y:  0.02, z:  0.000, rx: 0.046, ry: 0.050 },
        { y: -0.09, z: -0.014, rx: 0.041, ry: 0.044 },
        { y: -0.20, z: -0.008, rx: 0.037, ry: 0.039 },
        { y: -0.28, z:  0.005, rx: 0.035, ry: 0.038 },
      ],
    });
    registerPart({ name: `legB${suffix}_lo`, built: lowerBuilt, parent: knee });

    const pawPivot = new THREE.Group();
    pawPivot.position.set(0, -0.276, 0.024);
    knee.add(pawPivot);

    const pawBuilt = buildEllipsoidPart({ rx: 0.045, ry: 0.032, rz: 0.066, cols: 5, rows: 4 });
    registerPart({ name: `pawB${suffix}`, built: pawBuilt, parent: pawPivot });

    return { hip, knee, paw: pawPivot };
  }

  const legFL = buildFrontLeg(1, 'L');
  const legFR = buildFrontLeg(-1, 'R');
  const legBL = buildBackLeg(1, 'L');
  const legBR = buildBackLeg(-1, 'R');

  // ==================== 6. ARTICULATED 3-SEGMENT SICKLE TAIL ====================
  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.105, -0.425);
  bodyPivot.add(tail1);

  const t1Built = buildLoftPart({
    axis: 'y',
    radialSegs: 16,
    tileSize: 0.038,
    minCols: 5,
    minRows: 4,
    rings: [
      { y: -0.03, z:  0.00, rx: 0.048, ry: 0.048 },
      { y:  0.08, z: -0.02, rx: 0.042, ry: 0.042 },
      { y:  0.17, z: -0.03, rx: 0.036, ry: 0.036 },
    ],
  });
  registerPart({ name: 'tail1', built: t1Built, parent: tail1 });

  const tail2 = new THREE.Group();
  tail2.position.set(0, 0.165, -0.03);
  tail1.add(tail2);

  const t2Built = buildLoftPart({
    axis: 'y',
    radialSegs: 14,
    tileSize: 0.036,
    minCols: 5,
    minRows: 4,
    rings: [
      { y: -0.01, z: 0.00, rx: 0.035, ry: 0.035 },
      { y:  0.08, z: 0.01, rx: 0.030, ry: 0.030 },
      { y:  0.16, z: 0.03, rx: 0.025, ry: 0.025 },
    ],
  });
  registerPart({ name: 'tail2', built: t2Built, parent: tail2 });

  const tail3 = new THREE.Group();
  tail3.position.set(0, 0.155, 0.03);
  tail2.add(tail3);

  const t3Built = buildLoftPart({
    axis: 'y',
    radialSegs: 12,
    tileSize: 0.034,
    minCols: 4,
    minRows: 3,
    rings: [
      { y: -0.01, z: 0.00, rx: 0.024, ry: 0.024 },
      { y:  0.07, z: 0.02, rx: 0.019, ry: 0.019 },
      { y:  0.13, z: 0.04, rx: 0.011, ry: 0.011 },
    ],
  });
  registerPart({ name: 'tail3', built: t3Built, parent: tail3 });

  // ==================== BEHAVIOR & ANIMATION STATE MACHINE ====================
  const state = {
    mode: 'roam',
    action: 'idle',
    autoTimer: 4.5,
    time: 0,
    walkPhase: 0,
    targetPos: null,
    heading: 0.35,
    lookTarget: new THREE.Vector3(0.8, 1.0, 2.5),
    blinkTimer: 2.8,
    blinkProgress: 0,
    petExcitement: 0,
    bellyPetAccum: 0,
    onActionChange: null,
  };

  root.rotation.y = state.heading;

  // Eyelid angles: -1.48 rad = wide open (tucked cleanly behind upper eye brow), +0.16 rad = softly closed!
  const LID_OPEN = -1.48;
  const LID_CLOSED = 0.16;

  function applyRestStandingPose() {
    bodyPivot.position.set(0, 0.61, 0);
    bodyPivot.rotation.set(0, 0, 0);
    neckPivot.rotation.set(0.08, 0, 0);
    headPivot.rotation.set(-0.06, 0, 0);
    earPivotL.rotation.set(0.12, 0.16, -0.44);
    earPivotR.rotation.set(0.12, -0.16, 0.44);
    lidPivotL.rotation.x = LID_OPEN;
    lidPivotR.rotation.x = LID_OPEN;
    tonguePivot.scale.set(0.01, 0.01, 0.01);
    legFL.hip.rotation.set(0.02, 0, 0);
    legFL.knee.rotation.set(-0.04, 0, 0);
    legFR.hip.rotation.set(0.02, 0, 0);
    legFR.knee.rotation.set(-0.04, 0, 0);
    legBL.hip.rotation.set(-0.14, 0, 0);
    legBL.knee.rotation.set(0.20, 0, 0);
    legBR.hip.rotation.set(-0.14, 0, 0);
    legBR.knee.rotation.set(0.20, 0, 0);
    tail1.rotation.set(-0.52, 0, 0);
    tail2.rotation.set(0.22, 0, 0);
    tail3.rotation.set(0.24, 0, 0);
    root.updateMatrixWorld(true);
  }
  applyRestStandingPose();

  function setAction(nextAction) {
    if (state.action !== nextAction) {
      state.action = nextAction;
      state.onActionChange?.(nextAction, state.mode);
    }
  }

  function setMode(mode) {
    state.mode = mode;
    if (mode === 'roam') {
      state.autoTimer = 2.2;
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

  function applyPet(partName, dt = 0.05) {
    state.petExcitement = Math.min(1, state.petExcitement + dt * 3.8);
    if (partName === 'torso' || partName === 'neck') {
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
    return headPivot.getWorldPosition(out);
  }

  function getBodyWorldPosition(out = new THREE.Vector3()) {
    return bodyPivot.getWorldPosition(out);
  }

  function update(dt) {
    const safeDt = Math.min(dt, 0.05);
    state.time += safeDt;
    const t = state.time;

    state.petExcitement = Math.max(0, state.petExcitement - safeDt * 0.45);
    if (state.petExcitement < 0.05) state.bellyPetAccum = Math.max(0, state.bellyPetAccum - safeDt * 0.5);

    if (state.mode === 'roam') {
      state.autoTimer -= safeDt;
      if (state.autoTimer <= 0 && state.action !== 'walk') {
        const roll = Math.random();
        if (roll < 0.44) {
          pickRandomWalkTarget();
          state.autoTimer = 7.0;
        } else if (roll < 0.66) {
          setAction('sit');
          state.autoTimer = 5.5 + Math.random() * 4.0;
        } else if (roll < 0.82) {
          setAction('roll');
          state.autoTimer = 5.0 + Math.random() * 3.0;
        } else if (roll < 0.94) {
          setAction('nap');
          state.autoTimer = 6.5 + Math.random() * 4.0;
        } else {
          setAction('idle');
          state.autoTimer = 3.5 + Math.random() * 2.5;
        }
      }
    }

    let walkSpeed = 0;
    if (state.action === 'walk' && state.targetPos) {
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

    // Natural eye blinking
    state.blinkTimer -= safeDt;
    if (state.blinkTimer <= 0) {
      state.blinkProgress += safeDt * 6.5;
      if (state.blinkProgress >= Math.PI) {
        state.blinkProgress = 0;
        state.blinkTimer = 2.8 + Math.random() * 3.6;
      }
    }
    const blinkAmt = state.blinkTimer <= 0 ? Math.sin(state.blinkProgress) : 0;

    const breath = Math.sin(t * (state.action === 'nap' ? 1.8 : 2.9));
    let bodyY = 0.61 + breath * 0.005;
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
    let lidTarget = LID_OPEN + blinkAmt * (LID_CLOSED - LID_OPEN);
    let tongueOut = 0.0;
    let tailBasePitch = -0.52;
    let tailWagFreq = 5.5 + state.petExcitement * 9.0;
    let tailWagAmp = 0.22 + state.petExcitement * 0.48;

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

      bodyY = 0.60 + Math.abs(Math.sin(p)) * 0.026 * amp;
      bodyPitch = 0.04 * amp;
      bodyRoll = Math.sin(p) * 0.045 * amp;

      flHip = sA * 0.46 * amp;
      flKnee = -liftA * 0.65 * amp - 0.06;
      brHip = -0.14 + sA * 0.42 * amp;
      brKnee = 0.20 + liftA * 0.58 * amp;

      frHip = sB * 0.46 * amp;
      frKnee = -liftB * 0.65 * amp - 0.06;
      blHip = -0.14 + sB * 0.42 * amp;
      blKnee = 0.20 + liftB * 0.58 * amp;

      neckPitch = 0.14;
      headPitch = -0.12;
      earSpread = 0.38;
      earPitch = 0.20;
      tailWagFreq = 9.0;
      tailWagAmp = 0.32;
      tongueOut = 0.55;
    } else if (state.action === 'sit') {
      bodyY = 0.41 + breath * 0.005;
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
      tailWagAmp = 0.30 + state.petExcitement * 0.40;
      tongueOut = state.petExcitement > 0.25 ? 0.75 : 0.0;
    } else if (state.action === 'roll') {
      bodyY = 0.25;
      bodyPitch = -0.06;
      bodyRoll = 2.68 + Math.sin(t * 2.4) * 0.16;
      const kick = Math.sin(t * 6.8);
      // Adorably curled front paws tucked over chest & curled hind legs kicking softly for belly rubs!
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
      tailWagAmp = 0.52;
      tongueOut = 0.95;
    } else if (state.action === 'nap') {
      bodyY = 0.215 + breath * 0.007;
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
      lidTarget = LID_CLOSED;
      tailBasePitch = -1.28;
      tailWagFreq = 1.4;
      tailWagAmp = 0.05;
      tongueOut = 0.0;
    }

    if (state.petExcitement > 0.05 && state.action !== 'nap') {
      lidTarget = Math.max(lidTarget, LID_OPEN + state.petExcitement * (LID_CLOSED - LID_OPEN) * 0.65);
      earSpread += state.petExcitement * 0.24;
      earPitch -= state.petExcitement * 0.26;
      tongueOut = Math.max(tongueOut, state.petExcitement * 0.85);
    }

    const k = 7.5;
    bodyPivot.position.y = damp(bodyPivot.position.y, bodyY, k, safeDt);
    bodyPivot.rotation.x = damp(bodyPivot.rotation.x, bodyPitch, k, safeDt);
    bodyPivot.rotation.z = damp(bodyPivot.rotation.z, bodyRoll, k, safeDt);

    neckPivot.rotation.x = damp(neckPivot.rotation.x, neckPitch, k, safeDt);
    neckPivot.rotation.y = damp(neckPivot.rotation.y, neckYaw, k, safeDt);
    headPivot.rotation.x = damp(headPivot.rotation.x, headPitch, k, safeDt);
    headPivot.rotation.y = damp(headPivot.rotation.y, headYaw, k, safeDt);
    headPivot.rotation.z = damp(headPivot.rotation.z, headRoll, k, safeDt);

    const earTwitch = Math.pow(Math.max(0, Math.sin(t * 1.15)), 16) * 0.14;
    earPivotL.rotation.x = damp(earPivotL.rotation.x, earPitch + earTwitch, 10, safeDt);
    earPivotL.rotation.z = damp(earPivotL.rotation.z, -earSpread, 10, safeDt);
    earPivotR.rotation.x = damp(earPivotR.rotation.x, earPitch, 10, safeDt);
    earPivotR.rotation.z = damp(earPivotR.rotation.z, earSpread, 10, safeDt);

    lidPivotL.rotation.x = damp(lidPivotL.rotation.x, lidTarget, 18, safeDt);
    lidPivotR.rotation.x = damp(lidPivotR.rotation.x, lidTarget, 18, safeDt);

    const curTongue = damp(tonguePivot.scale.z, Math.max(0.01, tongueOut), 9, safeDt);
    const pant = Math.sin(t * 11.0) * 0.08 * curTongue;
    tonguePivot.scale.set(curTongue, curTongue, curTongue);
    tonguePivot.rotation.x = 0.22 + pant;

    const lk = state.action === 'walk' ? 16 : 7.5;
    legFL.hip.rotation.x = damp(legFL.hip.rotation.x, flHip, lk, safeDt);
    legFL.knee.rotation.x = damp(legFL.knee.rotation.x, flKnee, lk, safeDt);
    legFR.hip.rotation.x = damp(legFR.hip.rotation.x, frHip, lk, safeDt);
    legFR.knee.rotation.x = damp(legFR.knee.rotation.x, frKnee, lk, safeDt);
    legBL.hip.rotation.x = damp(legBL.hip.rotation.x, blHip, lk, safeDt);
    legBL.knee.rotation.x = damp(legBL.knee.rotation.x, blKnee, lk, safeDt);
    legBR.hip.rotation.x = damp(legBR.hip.rotation.x, brHip, lk, safeDt);
    legBR.knee.rotation.x = damp(legBR.knee.rotation.x, brKnee, lk, safeDt);

    tail1.rotation.x = damp(tail1.rotation.x, tailBasePitch, k, safeDt);
    tail1.rotation.z = Math.sin(t * tailWagFreq) * tailWagAmp;
    tail2.rotation.z = Math.sin(t * tailWagFreq - 0.55) * tailWagAmp * 0.85;
    tail3.rotation.z = Math.sin(t * tailWagFreq - 1.10) * tailWagAmp * 0.70;
  }

  return {
    root,
    parts,
    meshes,
    partByMesh,
    state,
    update,
    setMode,
    callToPoint,
    applyPet,
    getHeadWorldPosition,
    getBodyWorldPosition,
    setLookTarget: (v) => state.lookTarget.copy(v),
  };
}
