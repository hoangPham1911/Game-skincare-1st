// Light inside the skin, computed on the skin sheet itself instead of on the screen.
// UV is close to true distance along the skin, so one blur with fixed widths in millimetres is right at every camera
// distance, never leaks across the silhouette, and leaves the highlights (added later) perfectly crisp.
//   light: what arrives at each point (lamp with soft shadow, light through thin parts, baked room light)
//   glow : the same after spreading sideways through the skin, red furthest
import * as THREE from 'three';
import { createFullscreenPass, lampUniforms, LAMP_DISTANCE, LAMP_TARGET, PACKED_HDR } from './shared.js';
import { skinReliefGLSL, skinVertexGLSL } from './skin.glsl.js';
import { clinicGLSL } from './environment.js';
import { createDepthView, findCasters } from './lampShadow.js';
import { PATCH_CM } from '../core/space.js';

const SPREAD_MM = 5.5; // how far the blur reaches

// Drawn from a coarse mesh: the shape under the fine relief is smooth, and the relief is added per texel.
const lightVertex = /* glsl */`
in vec4 tangent;
out vec2 vUv; out vec3 vPos; out vec3 vNormal; out vec4 vTangent;
void main() { vUv = uv; vNormal = normal; vTangent = tangent; vPos = position; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;

const lampFragment = /* glsl */`
layout(location = 0) out vec3 oLight; layout(location = 1) out vec4 oMask;
in vec2 vUv; in vec3 vPos; in vec3 vNormal; in vec4 vTangent;
uniform sampler2D uSurface, uShadowMap, uRoomLight, uStateA, uStateB, uStateC;
uniform vec3 uLampPos, uLampDir, uLampColor; uniform mat4 uShadowMatrix; uniform float uShadowRange, uShadowWidth;
${skinVertexGLSL}
${skinReliefGLSL}
${clinicGLSL}
const float LAMP_SPREAD = 0.18;   // penumbra width per cm between the shadow and what casts it
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 spiral(int i, float n, float turn) { float a = float(i) * 2.39996 + turn; return sqrt((float(i) + 0.5) / n) * vec2(cos(a), sin(a)); }

void main() {
  vec3 ng = normalize(vNormal);
  vec4 relief = texture(uStateD, vUv), pores = texture(uSurface, vUv, 0.5);
  vec3 dent = pressShape(vUv);
  vec2 slope = slopeOf(relief.rg) - dent.yz, fine = slopeOf(pores.rg * 2.0 - 1.0);
  vec3 pos = displaceSkin(vPos, ng, vTangent, vUv), smoothN = tiltNormal(ng, vTangent, slope), n = tiltNormal(ng, vTangent, slope + fine * 0.8);
  vec3 toLamp = uLampPos - pos; float d2 = dot(toLamp, toLamp); vec3 l = toLamp / sqrt(d2);
  float falloff = REF_DISTANCE2 / d2, ndl = dot(n, l), ndlSmooth = dot(smoothN, l);

  // Shadow: find what stands between here and the lamp, then blur by how far away it is.
  vec4 sc = uShadowMatrix * vec4(pos + smoothN * 0.035, 1.0);
  float turn = hash(gl_FragCoord.xy) * 6.2832, here = sc.z - 0.012 / uShadowRange, sum = 0.0, count = 0.0;
  float search = 0.45 / uShadowWidth;
  for (int i = 0; i < SEARCH_TAPS; i++) {
    float z = textureLod(uShadowMap, sc.xy + spiral(i, float(SEARCH_TAPS), turn) * search, 0.0).r;
    float hit = step(z, here - 0.02 / uShadowRange * float(i) / float(SEARCH_TAPS)); sum += z * hit; count += hit;
  }
  float visible = 1.0, gap = 0.0;
  if (count > 0.0) {
    gap = max(here - sum / count, 0.0) * uShadowRange;
    float width = clamp(gap * LAMP_SPREAD, 0.018, 0.45); visible = 0.0;
    for (int i = 0; i < SHADOW_TAPS; i++) {
      vec2 o = spiral(i, float(SHADOW_TAPS), turn) * width;
      // The slope term keeps a wide filter from shadowing the surface it lies on.
      visible += step(here - length(o) * 0.55 / uShadowRange, textureLod(uShadowMap, sc.xy + o / uShadowWidth, 0.0).r);
    }
    visible /= float(SHADOW_TAPS);
  }
  float lit = max(ndl, 0.0) * visible;

  // Light that entered on the lamp side of a thin part (nose wing) and leaves here, almost only red.
  float first = texture(uShadowMap, (uShadowMatrix * vec4(pos - smoothN * 0.05, 1.0)).xy).r;
  float thick = max(sc.z - first, 0.0) * uShadowRange + max(ndlSmooth, 0.0) * 2.0;
  vec3 through = vec3(0.17, 0.032, 0.017) * exp(-thick * thick / vec3(0.36, 0.05, 0.028)) * smoothstep(0.35, -0.55, ndlSmooth);

  vec4 room = texture(uRoomLight, vUv);
  // The bake used the resting shape. Correct it for relief by comparing the open room in both directions.
  vec3 open0 = clinicLight(ng, 1.1), open1 = clinicLight(n, 1.1);
  float cavity = pores.a * relief.a, closed = 1.0 - room.a;
  vec3 ambient = room.rgb * 2.6 * open1 / open0 * mix(vec3(1.0), vec3(cavity), vec3(0.45, 0.6, 0.7));
  // Skin lit nearby lights the folds. Without this, creases turn grey. Deep in the nostril nothing arrives.
  vec3 bounce = closed * smoothstep(0.0, 0.5, room.a) * vec3(0.26, 0.15, 0.105) * uLampColor * 0.45;
  oLight = uLampColor * falloff * (lit + through) + ambient + bounce;
  // Lets the visible skin skip the costly disease shading where there is only the mild redness everybody has.
  vec4 a = texture(uStateA, vUv), b = texture(uStateB, vUv), c = texture(uStateC, vUv);
  float ill = max(max(max(smoothstep(0.2, 0.45, a.r), a.g), max(a.b, a.a)), max(max(b.r, b.g), max(b.b, b.a))); ill = max(max(ill, max(c.r, c.g)), max(c.a, max(length(relief.rg) * 2.0, 1.0 - relief.a)));
  oMask = vec4(visible, room.a, smoothstep(0.002, 0.03, ill), c.b);
}`;

const spreadFragment = /* glsl */`
layout(location = 0) out vec3 oColor; in vec2 vUv;
uniform sampler2D uSource; uniform vec2 uStep; uniform vec4 uKernel[TAPS];
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < TAPS; i++) c += texture(uSource, vUv + uStep * uKernel[i].a).rgb * uKernel[i].rgb;
  oColor = c;
}`;

const roomFragment = /* glsl */`
layout(location = 0) out vec4 oSum;
in vec2 vUv; in vec3 vPos; in vec3 vNormal; in vec4 vTangent;
uniform sampler2D uDepth; uniform mat4 uMatrix; uniform vec3 uDir; uniform float uRange, uWeight;
${clinicGLSL}
void main() {
  vec3 n = normalize(vNormal); float c = max(dot(n, uDir), 0.0); vec4 s = uMatrix * vec4(vPos + n * 0.05, 1.0);
  float open = 0.0;
  for (int i = 0; i < 4; i++) { vec2 o = (vec2(float(i & 1), float(i >> 1)) - 0.5) * 0.006; open += step(s.z - 0.03 / uRange, texture(uDepth, s.xy + o).r) * 0.25; }
  oSum = vec4(clinicLight(uDir, 0.12) * open, open) * c * uWeight;
}`;

// Sum-of-Gaussians skin profile (variance in mm2, weight per channel), after d'Eon and Luebke 2007.
const PROFILE = [[0.0064, 0.233, 0.455, 0.649], [0.0484, 0.1, 0.336, 0.344], [0.187, 0.118, 0.198, 0], [0.567, 0.113, 0.007, 0.007], [1.99, 0.358, 0.004, 0], [7.41, 0.078, 0, 0]];
function spreadKernel(taps, texelMm) {
  const half = (taps - 1) / 2, at = (i) => Math.sign(i) * SPREAD_MM * (Math.abs(i) / half) ** 2, rows = [], sum = [0, 0, 0];
  for (let i = -half; i <= half; i++) {
    const mm = at(i), width = (at(i + 0.5) - at(i - 0.5)), w = [0, 0, 0];
    for (const [variance, ...rgb] of PROFILE) { const s2 = variance + texelMm * texelMm * 0.1, g = Math.exp(-mm * mm / (2 * s2)) / Math.sqrt(s2) * width; for (let c = 0; c < 3; c++) w[c] += g * rgb[c]; }
    for (let c = 0; c < 3; c++) sum[c] += w[c]; rows.push([w, mm]);
  }
  return rows.map(([w, mm]) => new THREE.Vector4(w[0] / sum[0], w[1] / sum[1], w[2] / sum[2], mm / (PATCH_CM * 10)));
}

export function createLightMap({ uniforms, meshes }) {
  const mesh = new THREE.Mesh(meshes.coarse), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const raster = (fragmentShader, own, extra = {}) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: lightVertex, fragmentShader, uniforms: { ...uniforms, ...own }, ...extra,
  });
  const depth = createDepthView(1024, { width: 15 });
  lampUniforms.uShadowMap.value = depth.target.depthTexture; lampUniforms.uShadowRange.value = depth.range; lampUniforms.uShadowWidth.value = depth.width;
  const room = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: false });
  let light, blurA, blurB, lampMaterial, spread, key = '', size = 0, empty = true;
  const output = { uLight: { value: null }, uGlow: { value: null }, uLightMask: { value: null } };

  function setQuality(quality) {
    const high = quality === 'high', nextSize = high ? 1024 : 512; if (nextSize === size) return; size = nextSize; key = ''; empty = true;
    light?.dispose(); blurA?.dispose(); blurB?.dispose(); lampMaterial?.dispose(); spread?.dispose();
    light = new THREE.WebGLRenderTarget(size, size, { count: 2, depthBuffer: false, ...PACKED_HDR });
    light.textures[1].format = THREE.RGBAFormat; light.textures[1].type = THREE.UnsignedByteType;
    blurA = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, ...PACKED_HDR }); blurB = blurA.clone();
    lampMaterial = raster(lampFragment, { ...lampUniforms, uRoomLight: { value: room.texture } },
      { defines: { SEARCH_TAPS: high ? 16 : 10, SHADOW_TAPS: high ? 32 : 14, REF_DISTANCE2: '900.0' } });
    const taps = high ? 25 : 17, kernel = spreadKernel(taps, PATCH_CM * 10 / size);
    spread = createFullscreenPass({ uniforms: { uSource: { value: null }, uStep: { value: new THREE.Vector2() }, uKernel: { value: kernel } }, defines: { TAPS: taps }, fragmentShader: spreadFragment });
    for (const target of [light, blurA, blurB]) { // only the skin that shows
      const { min, max } = meshes.visible; target.scissorTest = true; target.scissor.set(Math.floor(min.x * size), Math.floor(min.y * size), Math.ceil((max.x - min.x) * size), Math.ceil((max.y - min.y) * size));
    }
    output.uLight.value = light.textures[0]; output.uLightMask.value = light.textures[1]; output.uGlow.value = blurB.texture;
  }

  // Room light reaching each point past the nose, the drape and the folds: one depth view per direction, added up.
  function bakeRoom(renderer, worldScene, casters) {
    const view = createDepthView(512, { width: 22 }), dir = new THREE.Vector3(), centre = new THREE.Vector3(0, 0, 0.8), N = 72;
    const m = raster(roomFragment, { uDepth: { value: view.target.depthTexture }, uMatrix: { value: view.matrix }, uDir: { value: dir }, uRange: { value: view.range }, uWeight: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    renderer.setRenderTarget(room); renderer.setClearColor(0, 0); renderer.clear();
    mesh.material = m; const auto = renderer.autoClear;
    for (let i = 0; i < N; i++) {
      const z = 1 - (i + 0.5) / N, r = Math.sqrt(1 - z * z), a = i * 2.39996; // the half sphere in front of the face
      dir.set(Math.cos(a) * r, Math.sin(a) * r, z);
      view.look(centre.clone().addScaledVector(dir, 30), centre); renderer.autoClear = true; view.render(renderer, worldScene, casters);
      m.uniforms.uWeight.value = 2 / N; renderer.autoClear = false; renderer.setRenderTarget(room); renderer.render(scene, camera);
    }
    renderer.autoClear = auto; view.dispose(); m.dispose();
  }

  const from = new THREE.Vector3(); let baked = false, pending = false;
  function spreadLight(renderer) {
    const s = spread.uniforms; s.uSource.value = light.textures[0]; s.uStep.value.set(1, 0); spread.render(renderer, blurA);
    s.uSource.value = blurA.texture; s.uStep.value.set(0, 1); spread.render(renderer, blurB); pending = false;
  }
  function stamp(casters, skinMesh) {
    const u = uniforms; let next = `${u.uPress.value.toArray()}|${u.uPressRing.value}|${u.uPressDir.value.toArray()}|${lampUniforms.uLampPos.value.toArray()}`;
    for (const c of casters) if (!c.userData.fixed && c !== skinMesh) {
      next += `|${c.id},${c.count ?? 0},${c.instanceMatrix?.version ?? 0},${c.geometry.attributes.position?.version}`;
      for (let i = 0; i < 15; i++) next += `,${c.matrixWorld.elements[i].toFixed(4)}`;
    }
    return next;
  }
  return {
    output, setQuality, depth, touch() { key = ''; },
    // Runs only when something that changes the light has moved. While things keep moving the work is shared between two
    // frames: arriving light in one, its spread through the skin in the next.
    update(renderer, worldScene, skinMesh) {
      const casters = findCasters(worldScene);
      if (!baked) { baked = true; bakeRoom(renderer, worldScene, casters.filter((c) => c === skinMesh || c.userData.fixed)); }
      if (pending && !empty) { spreadLight(renderer); return false; }
      const next = stamp(casters, skinMesh); if (next === key) return false; key = next;
      depth.look(from.copy(LAMP_TARGET).addScaledVector(lampUniforms.uLampDir.value, LAMP_DISTANCE), LAMP_TARGET); lampUniforms.uShadowMatrix.value.copy(depth.matrix);
      depth.render(renderer, worldScene, casters);
      mesh.material = lampMaterial; renderer.setRenderTarget(light); renderer.render(scene, camera); pending = true;
      if (empty) { spreadLight(renderer); empty = false; } // new targets hold nothing yet, so do not wait a frame
      return true;
    },
    dispose() { for (const o of [light, blurA, blurB, lampMaterial, spread, room, depth]) o?.dispose(); },
  };
}
