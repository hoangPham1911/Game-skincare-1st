// Everything liquid or creamy on the skin: creams with real thickness, wet sheen that dries, acid that frosts.
// A half-float texture in UV space holds it. R cream thickness, G wetness, B acid, A time it was put on.
import * as THREE from 'three';
import { skinReliefGLSL, skinVertexGLSL } from '../render/skin.glsl.js';
import { clinicGLSL } from '../render/environment.js';
import { lampUniforms } from '../render/shared.js';
import { createSkinLayer } from './skinLayer.js';
import { cmToUv } from '../core/space.js';

const SIZE = 1024, THICK_CM = 0.034;
const noiseGLSL = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;

// Paints one short piece of a stroke into the texture.
const stampVertex = /* glsl */`
uniform vec2 uA, uB; uniform float uR; out vec2 vP;
void main() { vec2 lo = min(uA, uB) - uR * 1.15, hi = max(uA, uB) + uR * 1.15; vP = mix(lo, hi, position.xy * 0.5 + 0.5); gl_Position = vec4(vP * 2.0 - 1.0, 0.0, 1.0); }`;
const stampFragment = /* glsl */`
layout(location = 0) out vec4 o; in vec2 vP; uniform vec2 uA, uB; uniform float uR, uTravel, uSeed, uTime, uStreak, uBlob; uniform vec4 uAmount; uniform bool uWipe;
${noiseGLSL}
void main() {
  vec2 ab = uB - uA; float len = max(length(ab), 1e-6); vec2 dir = ab / len, q = vP - uA; float along = clamp(dot(q, dir), 0.0, len);
  float d = length(q - dir * along) / uR, side = dot(q, vec2(-dir.y, dir.x)) / uR, travel = (uTravel + dot(q, dir)) * 100.0;
  d += (noise(vP * 260.0 + uSeed) - 0.5) * 0.14;
  float body = smoothstep(1.0, 0.82, d); if (body <= 0.0) discard;
  if (uWipe) { o = vec4(uAmount.rgb * body, 0.0); return; }
  // The edge of a spatula squeezes cream sideways: thin streaks in the middle, a ridge on both sides.
  float streaks = noise(vec2(side * 7.0 + uSeed, travel * 0.16)) * 0.6 + noise(vec2(side * 19.0 - uSeed, travel * 0.3)) * 0.4;
  float ridge = smoothstep(0.6, 0.84, abs(side)) * smoothstep(1.02, 0.86, abs(side));
  float thick = mix(1.0, 0.16 + 0.62 * streaks + 0.5 * ridge, uStreak), dome = sqrt(max(1.0 - d * d, 0.0)) * (0.75 + 0.5 * noise(vP * 420.0 + uSeed));
  thick = mix(thick, dome, uBlob);
  float dry = smoothstep(0.0, 0.35, uAmount.r - 0.55 * noise(vec2(side * 15.0 + uSeed, travel * 0.5)) * (1.0 - uAmount.r)); // the load runs out in streaks
  o = vec4(uAmount.r * thick * dry * body, uAmount.g * body, uAmount.b * body * mix(1.0, 0.6 + 0.6 * streaks, uStreak), uTime);
}`;

const vertexShader = /* glsl */`
in vec4 tangent; uniform sampler2D uFilm; out vec2 vUv; out vec3 vPos, vNormal; out vec4 vTangent;
${skinVertexGLSL}
void main() {
  vec3 n = normalize(normal); vUv = uv; vNormal = normal; vTangent = tangent;
  vPos = displaceSkin(position, n, tangent, uv) + n * (0.0025 + ${THICK_CM} * textureLod(uFilm, uv, 0.0).r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
}`;
const fragmentShader = /* glsl */`
layout(location = 0) out vec4 oColor; in vec2 vUv; in vec3 vPos, vNormal; in vec4 vTangent;
uniform sampler2D uFilm, uSurface, uStateD, uLight, uLightMask; uniform vec3 uLampPos, uLampColor, uTint; uniform float uTime, uCover, uRough, uRingRadius, uHasLight;
${skinReliefGLSL}
${clinicGLSL}
${noiseGLSL}
float ggx(float a2, float c) { float q = (c * a2 - c) * c + 1.0; return a2 / (3.1416 * q * q); }
float pool(vec2 q) { return noise(q) * 0.7 + noise(q * 2.3 + 9.0) * 0.3; }
void main() {
  const float E = 1.0 / ${SIZE}.0; vec4 f = texture(uFilm, vUv); float age = max(uTime - f.a, 0.0);
  float edge = noise(vUv * 340.0), wet = f.g * smoothstep(0.0, 0.3, 1.0 - age / 9.0 - 0.35 * edge);
  float r = f.r, react = smoothstep(0.6, 8.0, age + 2.2 * noise(vUv * 90.0) - 1.1), acid = f.b;
  if (r + wet + acid < 0.006) discard;
  vec2 grad = vec2(texture(uFilm, vUv + vec2(E, 0)).r - texture(uFilm, vUv - vec2(E, 0)).r, texture(uFilm, vUv + vec2(0, E)).r - texture(uFilm, vUv - vec2(0, E)).r) * (${THICK_CM} / (2.0 * E * 10.0));
  float body = 1.0 - exp(-uCover * pow(r, 1.25)), solid = smoothstep(0.02, 0.35, r);
  vec2 pores = slopeOf(texture(uSurface, vUv, 0.6).rg * 2.0 - 1.0), large = slopeOf(texture(uStateD, vUv).rg);
  // Frost comes in islands, thicker around the pores, and joins up.
  float frost = acid * sqrt(acid) * react * smoothstep(0.75, 0.2, noise(vUv * 48.0) * 0.45 + noise(vUv * 170.0) * 0.35 + noise(vUv * 420.0) * 0.2 - 0.3 * acid * react), sheen = max(wet, acid * (1.0 - react) * 0.9);
  // A wet film is never level: it lies in shallow waves, so the lamp breaks up into bright patches that slide as the head turns.
  vec2 wave = vec2(0.0); if (sheen > 0.0) { vec2 q = vUv * 95.0; float w0 = pool(q); wave = vec2(pool(q + vec2(0.1, 0.0)) - w0, pool(q + vec2(0.0, 0.1)) - w0) * 4.6 * sheen; }
  vec3 ng = normalize(vNormal), v = normalize(cameraPosition - vPos), n = tiltNormal(ng, vTangent, large + pores * mix(0.75, 0.08, solid) - grad - wave * (1.0 - solid));
  vec3 toLamp = uLampPos - vPos; float d2 = dot(toLamp, toLamp); vec3 l = toLamp / sqrt(d2), lamp = uLampColor * (900.0 / d2), h = normalize(l + v);
  vec2 mask = mix(vec2(1.0), texture(uLightMask, vUv).rg, uHasLight); float nl = max(dot(n, l), 0.0), nv = clamp(dot(n, v), 0.02, 1.0);
  vec3 light = mix(lamp * nl + clinicLight(n, 0.9) * 3.1416 * 0.7, texture(uLight, vUv).rgb * (0.55 + 0.45 * nl / max(dot(ng, l), 0.25)), uHasLight);
  // Cream is white all through, so light seeps into its hollows.
  float hollow = clamp(0.5 - 0.5 * dot(grad, grad), 0.0, 0.5); vec3 white = uTint * (light + 0.12 * lamp * hollow * mask.r);
  vec3 diffuse = mix(white, vec3(0.90, 0.885, 0.86) * light, clamp(frost * 1.4 - body, 0.0, 1.0)) * 0.31831;
  float alpha = max(max(body, frost * (0.34 + 0.3 * noise(vUv * 480.0))), sheen * 0.16); if (alpha == sheen * 0.16) diffuse = vec3(0.12, 0.05, 0.035) * light * 0.31831;
  // Shine: dull for cream, a mirror of the ring lamp for liquid.
  float rough = mix(uRough, 0.85, frost), a2 = pow(rough, 4.0) + 0.002, fr = 0.03 + 0.97 * pow(1.0 - max(dot(v, h), 0.0), 5.0), fv = 0.03 + 0.5 * pow(1.0 - nv, 5.0);
  vec3 dull = lamp * (nl * ggx(a2, max(dot(n, h), 0.0)) * 0.25 / mix(max(nl, 0.25), 1.0, rough) * fr * mask.r) + clinicLight(reflect(-v, n), rough) * fv * mask.g;
  vec3 nx = dFdx(n), ny = dFdy(n); float blur = 0.03 + min(1.6 * (dot(nx, nx) + dot(ny, ny)), 0.12), off = abs(acos(clamp(dot(reflect(-v, n), l), -1.0, 1.0)) - uRingRadius);
  vec3 mirror = lamp * 9.0 * smoothstep(0.045 + blur, 0.045 - blur, off) * (0.05 / (0.05 + blur * 0.6)) * mask.r + clinicLight(reflect(-v, n), 0.06) * mask.g;
  vec3 gloss = lamp * nl * ggx(0.012, max(dot(n, h), 0.0)) * 0.75 * fr * mask.r;
  vec3 shine = dull * max(solid, frost * 0.5) + gloss * sheen + mirror * (0.022 + 0.978 * pow(1.0 - nv, 5.0)) * sheen;
  oColor = vec4(diffuse * alpha + shine, alpha);
}`;

export function createFilm({ scene, patch, surface, skin }) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1), flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); black.needsUpdate = flat.needsUpdate = true;
  const from = { ...(skin.material.uniforms ?? {}), ...skin.uniforms };
  const uniforms = {
    ...lampUniforms, uFilm: { value: target.texture }, uTime: skin.uniforms.uTime, uTint: { value: new THREE.Color(0xf7f3ea) }, uCover: { value: 5 }, uRough: { value: 0.36 }, uHasLight: { value: from.uLight ? 1 : 0 },
    uPress: skin.uniforms.uPress, uPressRing: skin.uniforms.uPressRing, uPressDir: skin.uniforms.uPressDir,
    uSurface: from.uSurface ?? { value: flat }, uStateD: from.uStateD ?? { value: black }, uLight: from.uLight ?? { value: black }, uLightMask: from.uLightMask ?? { value: black },
  };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const layer = createSkinLayer({ parent: scene, patch, surface, material, order: 2 });

  const stampUniforms = { uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uR: { value: 0 }, uTravel: { value: 0 }, uSeed: { value: 0 }, uTime: { value: 0 }, uStreak: { value: 0 }, uBlob: { value: 0 }, uAmount: { value: new THREE.Vector4() }, uWipe: { value: false } };
  const stampMaterial = (o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: stampUniforms, vertexShader: stampVertex, fragmentShader: stampFragment, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, ...o });
  const lay = stampMaterial({ blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const wipe = stampMaterial({ blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lay), stampScene = new THREE.Scene(), flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; stampScene.add(quad);
  let queue = [], fresh = true; const clearColor = new THREE.Color();

  // Strokes are painted just before the sheet is drawn, which is when the renderer is at hand.
  layer.mesh.onBeforeRender = (renderer) => {
    if (!queue.length && !fresh) return;
    const old = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.getClearColor(clearColor); const alpha = renderer.getClearAlpha();
    renderer.autoClear = false; renderer.setRenderTarget(target);
    if (fresh) { renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); renderer.setClearColor(clearColor, alpha); fresh = false; }
    for (const s of queue) {
      stampUniforms.uA.value.set(s.from[0], s.from[1]); stampUniforms.uB.value.set(s.to[0], s.to[1]); stampUniforms.uR.value = s.r; stampUniforms.uTravel.value = s.travel ?? 0; stampUniforms.uSeed.value = s.seed ?? 0; stampUniforms.uTime.value = s.time;
      stampUniforms.uStreak.value = s.streak ?? 0; stampUniforms.uBlob.value = s.blob ?? 0; stampUniforms.uAmount.value.set(...s.amount, 0); stampUniforms.uWipe.value = !!s.wipe; quad.material = s.wipe ? wipe : lay; renderer.render(stampScene, flatCamera);
    }
    queue = []; renderer.setRenderTarget(old); renderer.autoClear = auto;
  };
  return {
    mesh: layer.mesh, settle: layer.settle,
    // Compiles both brushes before the first stroke.
    prime() { for (const w of [false, true]) queue.push({ from: [0.5, 0.5], to: [0.5, 0.5], r: 1e-4, amount: [0, 0, 0], wipe: w, time: 0 }); },
    // from, to: uv. r in cm. amount: [cream, wet, acid]
    lay(from_, to, r, amount, o = {}) { const q = cmToUv(r); layer.add((from_[0] + to[0]) / 2, (from_[1] + to[1]) / 2, q * 1.3 + Math.hypot(to[0] - from_[0], to[1] - from_[1]) / 2); queue.push({ from: from_, to, r: q, amount, time: skin.uniforms.uTime.value, ...o }); },
    wipe(from_, to, r, amount = [1, 1, 1]) { if (layer.mesh.visible) queue.push({ from: from_, to, r: cmToUv(r), amount, wipe: true, time: 0 }); },
    setLook({ color, cover, rough }) { uniforms.uTint.value.set(color); uniforms.uCover.value = cover; uniforms.uRough.value = rough; },
    clear() { queue = []; fresh = true; layer.clear(); },
    dispose() { layer.dispose(); target.dispose(); material.dispose(); lay.dispose(); wipe.dispose(); quad.geometry.dispose(); },
  };
}
