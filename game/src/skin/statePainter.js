// Draws the simulated skin state into four textures in UV space. Layout: docs/modules.md
import * as THREE from 'three';
import { ZONES } from '../core/view.js';
import { PATCH_CM, clamp } from '../core/space.js';
import { STRIDE, LESION_ATTRIBUTES, isVisible, packLesion, heightOf } from './lesionShape.js';
import { fullVS, patternFS, zoneFS, lesionVS, lesionFS, reliefFS } from './stateShaders.glsl.js';

const MAX_LESIONS = 256, MASK = 96;
const ZONE_SWELL_CM = 0.2; // same number as in zoneFS

export function createStatePainter(renderer, { size = 1024, patch } = {}) {
  // No mipmaps on the result: a texel is never much smaller than a screen pixel, and building them cost more than the painting.
  const half = { type: THREE.HalfFloatType };
  const target = (options) => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: THREE.LinearFilter, ...options });
  const state = target({ count: 4 }), relief = target(half), patterns = target({ count: 4, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping });
  const height = Object.assign(state.textures[3], half, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const [noise, marks, broad, flakes] = patterns.textures, mask = zoneMask(patch);
  Object.assign(noise, half, { format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });

  const material = (vertexShader, fragmentShader, uniforms = {}, blend = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...blend });
  const mesh = (geometry, mat) => { const m = new THREE.Mesh(geometry, mat); m.frustumCulled = false; return m; };
  const quad = new THREE.PlaneGeometry(2, 2), disc = new THREE.CircleGeometry(1.04, 12), lesionDiscs = new THREE.InstancedBufferGeometry();
  lesionDiscs.index = disc.index; lesionDiscs.setAttribute('position', disc.attributes.position);
  const data = new Float32Array(MAX_LESIONS * STRIDE), next = new Float32Array(data.length);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE); buffer.setUsage(THREE.DynamicDrawUsage);
  LESION_ATTRIBUTES.forEach((name, i) => lesionDiscs.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));

  const v3 = () => ({ value: new THREE.Vector3() });
  const zoneU = { uBroad: { value: broad }, uFlakes: { value: flakes }, uMask: { value: mask.texture }, uOil: v3(), uRed: v3(), uScale: v3(), uSwell: v3(), uThin: v3() };
  const zonePass = mesh(quad, material(fullVS, zoneFS, zoneU));
  // Screen blending: overlapping lesions add up but never pass 1. For the small heights in cm it is the same as adding.
  const lesionPass = mesh(lesionDiscs, material(lesionVS, lesionFS, { uNoise: { value: noise }, uMarks: { value: marks }, uBroad: { value: broad } }, {
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
  const reliefPass = mesh(quad, material(fullVS, reliefFS, { uHeight: { value: height }, uTexelCm: { value: PATCH_CM / size } }));
  const patternPass = mesh(quad, material(fullVS, patternFS)), camera = new THREE.Camera();

  // Draws a pass inside box = [left, bottom, right, top] in UV. This memory-bound GPU pays for every texel written.
  const WHOLE = [0, 0, 1, 1], MARGIN = 6; // texels, the reach of reliefFS
  function run(...list) {
    const before = renderer.getRenderTarget(), autoClear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    for (const [rt, pass, box] of list) {
      const [x0, y0, x1, y1] = box.map((x, i) => clamp(i < 2 ? Math.floor(x * size) - MARGIN : Math.ceil(x * size) + MARGIN, 0, size));
      if (x1 <= x0 || y1 <= y0) continue;
      rt.scissorTest = true; rt.scissor.set(x0, y0, x1 - x0, y1 - y0); renderer.setRenderTarget(rt); renderer.render(pass, camera);
    }
    renderer.autoClear = autoClear; renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(before);
  }

  run([patterns, patternPass, WHOLE]);
  patternPass.material.dispose();

  // oil, redness, scale, swelling, thin of each zone: as painted, as last used for the relief, and as asked for
  const zones = new Float32Array(15), reliefZones = new Float32Array(15), nextZones = new Float32Array(15);
  const NOTICEABLE = 0.012; // smaller changes of a whole zone wait until they have added up
  let count = 0, painted = false, covered = [1, 1, 0, 0];
  const same = (a, b, n) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
  const moved = (from, fields) => !painted || from.some((x, i) => fields.includes(i % 5) && Math.abs(x - nextZones[i]) > NOTICEABLE);

  function boxOfLesions(n) {
    const box = [1, 1, 0, 0];
    for (let o = 0; o < n * STRIDE; o += STRIDE) for (const k of [0, 1]) {
      const reach = (data[o + 27] * 1.04) / PATCH_CM; box[k] = Math.min(box[k], data[o + k] - reach); box[k + 2] = Math.max(box[k + 2], data[o + k] + reach);
    }
    return box;
  }

  function paint(view) {
    const shown = view.lesions.filter(isVisible).slice(0, MAX_LESIONS), n = shown.length;
    shown.forEach((l, i) => packLesion(l, next, i * STRIDE));
    ZONES.forEach((name, i) => { const z = view.zones[name] ?? {}; nextZones.set([z.oil ?? 0, z.redness ?? 0, z.scale ?? 0, z.swelling ?? 0, z.thin ?? 0], i * 5); });
    const zonesMoved = moved(zones, [0, 1, 2, 3, 4]), lesionsMoved = n !== count || !same(next, data, n * STRIDE);
    if (!zonesMoved && !lesionsMoved) return;

    const reliefMoved = moved(reliefZones, [2, 3]), old = covered;
    if (lesionsMoved) {
      data.set(next); count = lesionDiscs.instanceCount = n; covered = boxOfLesions(n);
      buffer.clearUpdateRanges(); buffer.addUpdateRange(0, n * STRIDE); buffer.needsUpdate = true;
    }
    if (zonesMoved) { zones.set(nextZones); [zoneU.uOil, zoneU.uRed, zoneU.uScale, zoneU.uSwell, zoneU.uThin].forEach((u, f) => u.value.set(zones[f], zones[5 + f], zones[10 + f])); }
    if (reliefMoved) reliefZones.set(nextZones);
    painted = true;
    const area = covered.map((x, i) => (i < 2 ? Math.min(x, old[i]) : Math.max(x, old[i]))); // where lesions are or were
    run([state, zonePass, zonesMoved ? WHOLE : area], [state, lesionPass, area], [relief, reliefPass, reliefMoved ? WHOLE : area]);
  }

  // The first drawing of a lesion compiles its shader, which would freeze the first squeeze. So one is drawn while loading.
  paint({ zones: {}, lesions: [{ id: 'first', kind: 'pore', u: 0.5, v: 0.5, r: 0.05, shape: 0, redness: 0.2 }] });

  function heightAt(u, v) {
    let h = mask.at(u, v, zones[3], zones[8], zones[13]) * ZONE_SWELL_CM;
    for (let i = 0; i < count; i++) { const add = heightOf(data, i * STRIDE, u, v); h += add - h * add; }
    return h;
  }
  return {
    textures: { a: state.textures[0], b: state.textures[1], c: state.textures[2], d: relief.texture }, paint, heightAt,
    dispose() { for (const x of [state, relief, patterns, mask.texture, quad, disc, lesionDiscs, zonePass.material, lesionPass.material, reliefPass.material]) x.dispose(); },
  };
}

// Soft weights for nose, left cheek and right cheek, sampled from the patch so they follow its real shape.
function zoneMask(patch) {
  const n = MASK, w = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) w[(j * n + i) * 3 + ZONES.indexOf(patch.regionAt((i + 0.5) / n, (j + 0.5) / n))] = 1;
  const blur = (step) => {
    const src = w.slice(), R = 3;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      let s = 0; for (let d = -R; d <= R; d++) s += src[((step ? j : clamp(j + d, 0, n - 1)) * n + (step ? clamp(i + d, 0, n - 1) : i)) * 3 + k];
      w[(j * n + i) * 3 + k] = s / (2 * R + 1);
    }
  };
  for (let i = 0; i < 2; i++) { blur(true); blur(false); }
  const bytes = new Uint8Array(n * n * 4).fill(255); for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) bytes[i * 4 + k] = Math.round(w[i * 3 + k] * 255);
  const texture = new THREE.DataTexture(bytes, n, n); texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
  const at = (u, v, a, b, c) => {
    if (!a && !b && !c) return 0;
    const x = clamp(u * n - 0.5, 0, n - 1.001), y = clamp(v * n - 0.5, 0, n - 1.001), i = x | 0, j = y | 0, fx = x - i, fy = y - j;
    const g = (p, q) => { const o = (q * n + p) * 3; return w[o] * a + w[o + 1] * b + w[o + 2] * c; };
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
  };
  return { texture, at };
}
