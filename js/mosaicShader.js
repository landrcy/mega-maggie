// Zero-tint WebGL2 4-Atlas Photo-Mosaic ShaderMaterial using textureGrad() for zero mipmap seam bleeding
// Every pixel is sampled straight from raw untinted Maggie photos, with gentle neutral-white 3D form lighting
// and live crisp border highlight on whichever Maggie photo tile the user hovers over.

import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
out vec2 vUv;
out vec3 vWorldNormal;
out vec3 vWorldPos;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas0;
uniform sampler2D uAtlas1;
uniform sampler2D uAtlas2;
uniform sampler2D uAtlas3;
uniform sampler2D uTileMap;
uniform vec2 uGridSize;
uniform float uPartId;
uniform float uHoverPart;
uniform vec2 uHoverCell;
uniform float uLightMix;
uniform float uGloss;
uniform vec3 uSunDir;

in vec2 vUv;
in vec3 vWorldNormal;
in vec3 vWorldPos;

out vec4 fragColor;

vec3 sampleAtlas(int aIdx, vec2 uv, vec2 ddx, vec2 ddy) {
  if (aIdx == 0) return textureGrad(uAtlas0, uv, ddx, ddy).rgb;
  if (aIdx == 1) return textureGrad(uAtlas1, uv, ddx, ddy).rgb;
  if (aIdx == 2) return textureGrad(uAtlas2, uv, ddx, ddy).rgb;
  return textureGrad(uAtlas3, uv, ddx, ddy).rgb;
}

void main() {
  // Continuous tile-space coordinates BEFORE fract() so derivatives never spike across tile seams!
  vec2 tileSpace = vUv * uGridSize;
  vec2 cell = floor(clamp(tileSpace, vec2(0.0), uGridSize - vec2(0.0001)));
  vec2 localUv = fract(tileSpace);

  // Flip Y inside each tile so upright photos read right-side up in WebGL UV space
  vec2 photoUv = vec2(localUv.x, 1.0 - localUv.y);

  // Lookup assigned (atlasIndex, tileCol, tileRow) with exact texel center
  vec4 mapVal = texture(uTileMap, (cell + 0.5) / uGridSize);
  int atlasIdx = int(floor(mapVal.r * 255.0 + 0.5));
  float tCol = floor(mapVal.g * 255.0 + 0.5);
  float tRow = floor(mapVal.b * 255.0 + 0.5);

  // 16x16 grid per 2048x2048 atlas; inset by half a texel to prevent adjacent-tile edge bleed
  const float INV_GRID = 1.0 / 16.0;
  const float PAD = 0.75 / 2048.0;
  vec2 insetUv = clamp(photoUv, vec2(0.004), vec2(0.996));
  vec2 atlasUv = vec2(
    tCol * INV_GRID + PAD + insetUv.x * (INV_GRID - 2.0 * PAD),
    1.0 - (tRow * INV_GRID + PAD + insetUv.y * (INV_GRID - 2.0 * PAD))
  );

  // Exact continuous derivatives scaled to atlas space for crisp anisotropic mipmapping
  vec2 ddx = dFdx(tileSpace) * INV_GRID;
  vec2 ddy = dFdy(tileSpace) * INV_GRID;

  // 100% RAW, UNTINTED Maggie photo pixel!
  vec3 photoColor = sampleAtlas(atlasIdx, atlasUv, ddx, ddy);

  // Gentle neutral-white 3D form lighting (ZERO hue tint — purely luminance sculpting so 3D anatomy reads clearly!)
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(cameraPosition - vWorldPos);

  float ndotl = clamp(dot(N, L), 0.0, 1.0);
  float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * 0.06;

  // Keep lighting gentle & neutral so dark eyes/nose stay deep dark and white coat stays crisp bright
  float formShade = 0.78 + 0.14 * hemi + 0.22 * ndotl + rim;
  float shade = mix(1.0, formShade, uLightMix);

  vec3 color = photoColor * shade;

  // Optional tiny neutral white specular glisten on wet dark eyes & nose (zero color tint)
  if (uGloss > 0.001 && uLightMix > 0.05) {
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 56.0) * uGloss * uLightMix;
    color += vec3(spec);
  }

  // Crisp subtle hover outline when pointer hovers this exact Maggie photo tile
  if (abs(uPartId - uHoverPart) < 0.25 && all(lessThan(abs(cell - uHoverCell), vec2(0.25)))) {
    float edge = min(min(localUv.x, 1.0 - localUv.x), min(localUv.y, 1.0 - localUv.y));
    if (edge < 0.075) {
      color = mix(color, vec3(1.0, 0.96, 0.84), 0.85);
    } else {
      color = mix(color, vec3(1.0), 0.08);
    }
  }

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

export function createSharedMosaicUniforms(atlases) {
  return {
    uAtlas0: { value: atlases[0] },
    uAtlas1: { value: atlases[1] },
    uAtlas2: { value: atlases[2] },
    uAtlas3: { value: atlases[3] },
    uHoverPart: { value: -1 },
    uHoverCell: { value: new THREE.Vector2(-1, -1) },
    uLightMix: { value: 0.52 },
    uSunDir: { value: new THREE.Vector3(0.48, 0.78, 0.55).normalize() },
  };
}

export function createMosaicPartMaterial({ sharedUniforms, cols, rows, partId, gloss = 0.0, doubleSided = false }) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uAtlas0: sharedUniforms.uAtlas0,
      uAtlas1: sharedUniforms.uAtlas1,
      uAtlas2: sharedUniforms.uAtlas2,
      uAtlas3: sharedUniforms.uAtlas3,
      uHoverPart: sharedUniforms.uHoverPart,
      uHoverCell: sharedUniforms.uHoverCell,
      uLightMix: sharedUniforms.uLightMix,
      uSunDir: sharedUniforms.uSunDir,
      uTileMap: { value: null },
      uGridSize: { value: new THREE.Vector2(cols, rows) },
      uPartId: { value: partId },
      uGloss: { value: gloss },
    },
  });
}
