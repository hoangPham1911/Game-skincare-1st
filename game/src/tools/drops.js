// Small loose things: beads of blood and curls of steam. One instanced draw each.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { clamp, cmToUv } from '../core/space.js';
import { lampUniforms } from '../render/shared.js';
import { clinicGLSL } from '../render/environment.js';

const BEADS = 24;
export function createBlood({ scene, skin }) {
  const geometry = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), uniforms = { ...lampUniforms, uGore: { value: 1 } };
  // Dark where it is deep, bright red where the edge is thin, with the lamp mirrored on top.
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms,
    vertexShader: `out vec3 vPos, vNormal; out float vDepth;
      void main() {
        // No drop on skin is a perfect circle: fine furrows pull its edge about. The foot curves out to meet the skin.
        vec3 id = instanceMatrix[3].xyz * 40.0; float a = atan(position.z, position.x), wobble = 1.0 + 0.09 * sin(a * 2.0 + id.x) + 0.06 * sin(a * 3.0 + id.y) + 0.035 * sin(a * 5.0 + id.x * 2.0);
        vec3 p = position; float low = 1.0 - p.y; p.xz *= mix(1.0, wobble, low) * (1.0 + 0.18 * low * low * low); vDepth = position.y;
        vec3 n = normalize(vec3(position.x, position.y * 1.5 + 0.12, position.z)); vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPos = w.xyz; vNormal = mat3(modelMatrix * instanceMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `layout(location = 0) out vec4 oColor; in vec3 vPos, vNormal; in float vDepth; uniform vec3 uLampPos, uLampColor; uniform float uRingRadius, uGore; ${clinicGLSL}
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vPos), toLamp = uLampPos - vPos; float d2 = dot(toLamp, toLamp); vec3 l = toLamp / sqrt(d2), lamp = uLampColor * (900.0 / d2), r = reflect(-v, n);
        vec3 through = exp(-vec3(1.1, 11.0, 13.0) * (0.10 + 1.15 * vDepth)) * vec3(0.55, 0.40, 0.33); through = mix(vec3(0.05, 0.035, 0.03), through, 0.35 + 0.65 * uGore);
        vec3 light = lamp * (0.35 + 0.65 * max(dot(n, l), 0.0)) + clinicLight(n, 0.9) * 2.2; float f = 0.022 + 0.978 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        float ring = smoothstep(0.075, 0.03, abs(acos(clamp(dot(r, l), -1.0, 1.0)) - uRingRadius));
        oColor = vec4(through * light * 0.31831 + f * (lamp * 7.0 * ring + clinicLight(r, 0.08)), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, BEADS); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; scene.add(mesh);
  const beads = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), scale = new THREE.Vector3(), down = new THREE.Vector3(), X = new THREE.Vector3();
  const place = () => {
    beads.forEach((b, i) => {
      const { position, normal } = skin.surfaceAt(b.u, b.v), sag = clamp((b.r - 0.03) / 0.04);
      // z of the drop points down the slope, so a heavy one hangs a little.
      down.set(0, -1, 0).addScaledVector(normal, normal.y).normalize(); X.crossVectors(normal, down); q.setFromRotationMatrix(m.makeBasis(X, normal, down)); position.addScaledVector(down, b.r * 0.3 * sag).addScaledVector(normal, -0.002);
      mesh.setMatrixAt(i, m.compose(position, q, scale.set(b.r, b.r * 0.55, b.r * (1 + 0.3 * sag))));
    });
    mesh.count = beads.length; mesh.visible = beads.length > 0; mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    mesh,
    well(u, v, amount) { let b = beads.find((x) => Math.hypot(x.u - u, x.v - v) < 0.004); if (!b) { if (beads.length >= BEADS) beads.shift(); b = { u, v, r: 0.006, want: 0 }; beads.push(b); } b.want = Math.max(b.want, 0.014 + 0.05 * amount); },
    wipe(u, v, r) { const n = beads.length, c = cmToUv(r); for (let i = n - 1; i >= 0; i--) if (Math.hypot(beads[i].u - u, beads[i].v - v) < c) beads.splice(i, 1); if (beads.length !== n) place(); return n - beads.length; },
    clear() { beads.length = 0; place(); },
    setGore(v) { uniforms.uGore.value = clamp(v); },
    update(dt, skinMoved) { let moving = skinMoved && beads.length > 0; for (const b of beads) if (b.want - b.r > 1e-4) { b.r += (b.want - b.r) * (1 - Math.exp(-dt * 1.7)); moving = true; } if (moving) place(); },
    count: () => beads.length,
    dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); },
  };
}

const PUFFS = 14;
export function createSteam({ scene }) {
  const r = makeRng(5), geometry = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1); geometry.index = plane.index; geometry.setAttribute('position', plane.attributes.position); geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: PUFFS * 4 }, () => r()), 4)); geometry.instanceCount = PUFFS;
  const uniforms = { uTime: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uNormal: { value: new THREE.Vector3(0, 0, 1) }, uAmount: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `in vec4 aSeed; uniform float uTime; uniform vec3 uCentre, uNormal; out vec2 vUv; out float vLife, vSeed;
      void main() {
        float t = fract(uTime * mix(0.16, 0.27, aSeed.x) + aSeed.y); vLife = t; vSeed = aSeed.z * 40.0; vUv = uv * 2.0 - 1.0;
        vec3 c = uCentre + vec3((aSeed.z - 0.5) * 2.0, (aSeed.w - 0.5) * 1.4, 0.0) + uNormal * (0.25 + 0.9 * t) + vec3(0.25 * sin(uTime * 0.9 + aSeed.w * 20.0) * t, 2.6 * t * t + 0.5 * t, 0.0);
        vec4 e = viewMatrix * vec4(c, 1.0); float a = aSeed.w * 6.28 + t * 1.2; e.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * mix(0.7, 2.6, t); gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `layout(location = 0) out vec4 oColor; in vec2 vUv; in float vLife, vSeed; uniform float uAmount;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float d = length(vUv), n = noise(vUv * 1.7 + vSeed) * 0.6 + noise(vUv * 4.1 - vSeed) * 0.4, a = smoothstep(1.0, 0.1, d) * smoothstep(0.2, 0.85, n + 0.25 * (1.0 - d));
        a *= smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.45, vLife) * uAmount * 0.26; oColor = vec4(vec3(0.80, 0.85, 0.87) * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; scene.add(mesh); let want = 0;
  return {
    mesh,
    set(position, normal, amount) { uniforms.uCentre.value.copy(position); uniforms.uNormal.value.copy(normal); want = amount; },
    stop() { want = 0; },
    update(dt, time) { const a = uniforms.uAmount; a.value += (want - a.value) * (1 - Math.exp(-dt * 2)); uniforms.uTime.value = time; mesh.visible = a.value > 0.01; },
    dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); },
  };
}
