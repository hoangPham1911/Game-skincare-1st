// Draws every thread that has come out of a pore. All threads share one mesh and one draw call;
// only a thread that is moving has its vertices rewritten.
import * as THREE from 'three';
import { lampUniforms } from '../render/shared.js';
import { clinicGLSL } from '../render/environment.js';
import { clamp } from '../core/space.js';

const MAX = 56, RINGS = 40, SIDES = 12, PER = RINGS * (SIDES + 1);
const v3 = () => new THREE.Vector3();
// Share of the visible length below ring k. Rings crowd towards the tip, where the shape and the colour change fastest.
export const ringAt = (k) => 1 - (1 - k / (RINGS - 1)) ** 1.8;

export function createPlugMaterial(skin) {
  const shared = skin.material.uniforms ?? {}, white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...lampUniforms, uLightMask: shared.uLightMask ?? { value: white } },
    vertexShader: `in vec4 aColour, aSkin; out vec4 vColour, vSkin; out vec3 vPos, vNormal;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; vNormal = mat3(modelMatrix) * normal; vColour = aColour; vSkin = aSkin; gl_Position = projectionMatrix * viewMatrix * w; }`,
    // Wax: light leaks around the edge and through thin parts, the surface keeps a dull shine.
    fragmentShader: `layout(location = 0) out vec4 oColor; in vec4 vColour, vSkin; in vec3 vPos, vNormal;
      uniform vec3 uLampPos, uLampColor; uniform sampler2D uLightMask; ${clinicGLSL}
      float ggx(float a2, float c) { float q = (c * a2 - c) * c + 1.0; return a2 / (3.1416 * q * q); }
      float hash(float x) { return fract(sin(x * 91.7) * 43758.5); }
      float ripple(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      void main() {
        // Pressed through the pore, wax carries fine rings, mottled colour and patchy gloss.
        vec3 v = normalize(cameraPosition - vPos), n = normalize(vNormal); float m = vColour.a, rough = ripple(m * 520.0) * 0.6 + ripple(m * 1300.0 + 7.0) * 0.4;
        float patchy = clamp(0.5 + 0.34 * sin(m * 68.0 + n.x * 5.2 + n.z * 4.7) + 0.26 * cos(m * 142.0 - n.y * 6.3 + n.x * 3.1), 0.0, 1.0);
        n = normalize(n + (0.14 * (rough - 0.5) + 0.07 * (patchy - 0.5)) * vec3(hash(floor(m * 300.0)) - 0.5, 0.6, 0.3));
        vec3 toLamp = uLampPos - vPos; float d2 = dot(toLamp, toLamp); vec3 l = toLamp / sqrt(d2), h = normalize(l + v);
        float lit = mix(1.0, texture(uLightMask, vSkin.xy).r, 0.85), ao = vSkin.z, thin = vSkin.w; vec3 lamp = uLampColor * (900.0 / d2) * lit;
        // Light wanders inside the wax: it leaks past the edge of the shadow and comes out deeper in colour.
        float nl = dot(n, l), nv = max(dot(n, v), 0.0); vec3 wrap = vec3(0.72, 0.50, 0.28) * mix(0.45, 1.0, thin), front = clamp((nl + wrap) / ((1.0 + wrap) * (1.0 + 0.5 * wrap)), 0.0, 1.0);
        // The oxidised cap is dry and crumbly: patchy in colour, almost without shine.
        float dry = clamp(1.0 - vColour.r * 4.0, 0.0, 1.0), crumb = 0.5 * sin(vNormal.x * 9.0 + m * 170.0) * sin(vNormal.y * 11.0 + 1.3) + 0.35 * sin(vNormal.z * 13.0 - vNormal.x * 7.0 + m * 90.0);
        vec3 base = vColour.rgb * (0.88 + 0.16 * (rough - 0.5) + 0.12 * (patchy - 0.5)) * (1.0 + dry * 1.15 * crumb);
        vec3 deep = pow(max(base, vec3(0.002)), vec3(1.0) + 0.82 * (1.0 - front) + 0.42 * (1.0 - nv));
        vec3 colour = deep * (lamp * front * 0.31831 + clinicLight(n, 0.9) * mix(0.32, 1.0, ao) * 0.60) + pow(max(base, vec3(0.002)), vec3(1.55)) * lamp * pow(1.0 - nv, 2.0) * thin * 0.06;
        float f = 0.025 + 0.975 * pow(1.0 - max(dot(v, h), 0.0), 5.0), rim = 0.03 + 0.32 * pow(1.0 - nv, 5.0), nh = max(dot(n, h), 0.0);
        float sheen = (1.0 - 0.85 * dry) * (0.55 + 0.95 * patchy), aBroad = mix(0.11, 0.026, patchy), aWet = mix(0.024, 0.007, patchy);
        colour += sheen * lamp * max(nl, 0.0) * f * (ggx(aBroad, nh) * (0.14 + 0.10 * rough) + ggx(aWet, nh) * (0.04 + 0.05 * patchy)) + clinicLight(reflect(-v, n), mix(0.55, 0.25, patchy)) * rim * ao * (0.45 + 0.45 * patchy);
        oColor = vec4(colour * mix(0.41, 0.86, ao), 1.0);
      }`,
  });
}

// A soft dark strip under a thread that lies on the skin. Without it the thread seems to float.
function createShade(parent) {
  const geometry = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(MAX * RINGS * 9), 3), dark = new THREE.BufferAttribute(new Float32Array(MAX * RINGS * 3), 1), idx = [];
  for (let p = 0; p < MAX; p++) for (let k = 0; k < RINGS - 1; k++) for (let j = 0; j < 2; j++) { const a = (p * RINGS + k) * 3 + j; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  geometry.setAttribute('position', pos); geometry.setAttribute('aDark', dark); geometry.setIndex(idx);
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: 'in float aDark; out float vDark; void main() { vDark = aDark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'layout(location = 0) out vec4 oColor; in float vDark; void main() { float a = 0.75 * vDark * vDark; oColor = vec4(vec3(0.05, 0.012, 0.006) * a, a); }',
  });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false; parent.add(mesh); const side = v3();
  const send = (slot) => { pos.addUpdateRange(slot * RINGS * 9, RINGS * 9); dark.addUpdateRange(slot * RINGS * 3, RINGS * 3); pos.needsUpdate = dark.needsUpdate = true; };
  return {
    mesh, clear(slot) { pos.array.fill(0, slot * RINGS * 9, (slot + 1) * RINGS * 9); send(slot); },
    write(slot, points, normals, radius, strength) {
      for (let k = 0; k < RINGS; k++) {
        const p = points[k], n = normals[k], r = radius(k); side.copy(points[Math.min(RINGS - 1, k + 1)]).sub(points[Math.max(0, k - 1)]).cross(n).normalize();
        for (let j = 0; j < 3; j++) { const i = (slot * RINGS + k) * 3 + j, o = (j - 1) * (r * 1.9 + 0.012); pos.setXYZ(i, p.x + side.x * o - n.x * r * 0.75, p.y + side.y * o - n.y * r * 0.75 - r * 0.35, p.z + side.z * o - n.z * r * 0.75); dark.setX(i, j === 1 ? strength : 0); }
      }
      send(slot);
    },
    dispose() { parent.remove(mesh); geometry.dispose(); material.dispose(); },
  };
}

export function createPlugs(parent, material, { shade: withShade = false } = {}) {
  const geometry = new THREE.BufferGeometry(), arrays = {}, attr = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * PER * size), size); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); arrays[name] = a; return a; };
  attr('position', 3); attr('normal', 3); attr('aColour', 4); attr('aSkin', 4);
  const idx = new Uint16Array(MAX * (RINGS - 1) * SIDES * 6); let w = 0;
  for (let p = 0; p < MAX; p++) for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const k = p * PER + i * (SIDES + 1) + j, q = k + SIDES + 1; idx[w++] = k; idx[w++] = k + 1; idx[w++] = q; idx[w++] = q; idx[w++] = k + 1; idx[w++] = q + 1; }
  geometry.setIndex(new THREE.BufferAttribute(idx, 1)); geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.castShadow = true; mesh.visible = false; parent.add(mesh);
  const slots = new Array(MAX).fill(null), shade = withShade ? createShade(parent) : null; let clock = 0;

  const T = v3(), A = v3(), B = v3(), R = v3(), N = v3(), last = v3(), colour = [0, 0, 0];
  const range = () => { let top = 0; for (let i = 0; i < MAX; i++) if (slots[i]) top = i + 1; geometry.setDrawRange(0, top * (RINGS - 1) * SIDES * 6); mesh.visible = top > 0; if (shade) shade.mesh.visible = top > 0; };

  // points: RINGS positions from root to tip. mAt(k): distance from the tip of ring k.
  function write(slot, thread, points, mAt, uv, lying) {
    const o = slot * PER; A.set(0, 0, 0); let step = 1;
    for (let k = 0; k < RINGS; k++) {
      T.copy(points[Math.min(RINGS - 1, k + 1)]).sub(points[Math.max(0, k - 1)]); step = Math.max(T.length(), 1e-6); T.divideScalar(step);
      if (k === 0) { A.set(1, 0, 0); if (Math.abs(T.x) > 0.8) A.set(0, 1, 0); }
      A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A);
      const m = mAt(k), r = thread.widthAt(m), slope = (thread.widthAt(Math.max(0, mAt(Math.min(RINGS - 1, k + 1)))) - thread.widthAt(mAt(Math.max(0, k - 1)))) / step;
      thread.colourAt(m, colour); const crumbly = clamp(1 - colour[0] * 5), ao = lying ? 0.8 : clamp(0.2 + points[k].distanceTo(points[0]) / 0.11), thin = clamp(1.1 - r / 0.045, 0.35, 1);
      for (let j = 0; j <= SIDES; j++) {
        const t = (j / SIDES) * Math.PI * 2, i = o + k * (SIDES + 1) + j, bump = 1 + 0.082 * Math.sin(t * 2 + m * 25 + thread.seed) + 0.043 * Math.sin(t * 3 + m * 60 + thread.seed) + 0.03 * (1 - crumbly) * Math.sin(t * 5 - m * 140) + crumbly * (0.08 * Math.sin(t * 2 + thread.seed + m * 50) + 0.05 * Math.sin(t + thread.seed * 1.7));
        R.set(0, 0, 0).addScaledVector(A, Math.cos(t)).addScaledVector(B, Math.sin(t)); N.copy(R).addScaledVector(T, -clamp(slope, -25, 25)).normalize();
        arrays.position.setXYZ(i, points[k].x + R.x * r * bump, points[k].y + R.y * r * bump, points[k].z + R.z * r * bump); arrays.normal.setXYZ(i, N.x, N.y, N.z);
        arrays.aColour.setXYZW(i, colour[0], colour[1], colour[2], m); arrays.aSkin.setXYZW(i, uv[0], uv[1], ao, thin);
      }
    }
    for (const a of Object.values(arrays)) { a.addUpdateRange(o * a.itemSize, PER * a.itemSize); a.needsUpdate = true; }
  }
  return {
    mesh, RINGS, meshes: shade ? [mesh, shade.mesh] : [mesh],
    add(thread, uv) {
      let slot = slots.indexOf(null); if (slot < 0) slot = slots.reduce((best, p, i) => (p.born < slots[best].born ? i : best), 0);
      const plug = { slot, thread, uv, born: ++clock, out: 0, points: Array.from({ length: RINGS }, v3) }; if (slots[slot]) slots[slot].slot = -1; slots[slot] = plug; plug.points.forEach((p) => p.set(0, 0, 0)); range(); return plug;
    },
    remove(plug) { if (plug.slot < 0) return; slots[plug.slot] = null; const o = plug.slot * PER, a = arrays.position; a.array.fill(0, o * 3, (o + PER) * 3); a.addUpdateRange(o * 3, PER * 3); a.needsUpdate = true; shade?.clear(plug.slot); plug.slot = -1; range(); },
    list: () => slots.filter(Boolean),
    clear() { for (const p of slots) if (p) this.remove(p); },

    // A thread standing in its pore with `length` cm above the skin. base: { position, normal }, lean: unit direction it leaves in.
    grow(plug, base, lean, length) {
      if (plug.slot < 0) return; const { thread } = plug, n = base.normal, P = plug.points;
      T.copy(lean); A.crossVectors(T, Math.abs(T.y) > 0.9 ? last.set(1, 0, 0) : last.set(0, 1, 0)).normalize(); B.crossVectors(T, A);
      P[0].copy(base.position).addScaledVector(n, -Math.min(0.004, thread.radius*0.25));
      for (let k = 1; k < RINGS; k++) {
        const s = length * ringAt(k), ds = s - length * ringAt(k - 1), m = length - s, [a, b] = thread.curl(m), ease = Math.min(1, s / (0.32*thread.length));
        T.addScaledVector(A, a * ds * ease).addScaledVector(B, b * ds * ease); T.y -= thread.droop * ds * ease; T.normalize();
        P[k].copy(P[k - 1]).addScaledVector(T, ds);
        const above = (P[k].x - base.position.x) * n.x + (P[k].y - base.position.y) * n.y + (P[k].z - base.position.z) * n.z, need = Math.min(s, thread.radius * 0.95);
        if (above < need) { P[k].addScaledVector(n, need - above); const into = T.dot(n); if (into < 0) T.addScaledVector(n, -into).normalize(); }
      }
      plug.shown = length; write(plug.slot, thread, P, (k) => length * (1 - ringAt(k)), plug.uv, false);
    },
    // Any other pose: the caller supplies the points.
    pose(plug, { lying = true, normals = null, strength = 1 } = {}) {
      if (plug.slot < 0) return; const mAt = (k) => plug.shown * (1 - ringAt(k)); write(plug.slot, plug.thread, plug.points, mAt, plug.uv, lying);
      if (shade && normals) shade.write(plug.slot, plug.points, normals, (k) => plug.thread.widthAt(mAt(k)), strength);
    },
    dispose() { shade?.dispose(); parent.remove(mesh); geometry.dispose(); },
  };
}
