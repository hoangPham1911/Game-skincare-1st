// Surgical drape: woven teal cloth with a hemmed oval opening, resting on the face and falling away behind it.
// It hides the edge of the skin patch from every camera angle the player can reach.
import * as THREE from 'three';
import { smooth, clamp, lerp } from '../core/space.js';
import { OPENING } from '../core/opening.js';
import { lampUniforms } from './shared.js';
import { clinicGLSL } from './environment.js';

const HEM = 0.55, REACH = 24, AROUND = 192, CLOTH = 0.05;

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}

// Height of the face under the cloth, continued past the patch, then smoothed the way a cloth bridges hollows:
// roll a ball over it and keep the lowest height the ball allows.
function clothSupport(patch) {
  const half = 8, step = 0.2, n = Math.round((half * 2) / step) + 1, raw = new Float32Array(n * n).fill(NaN), p = patch.geometry.attributes.position;
  for (let k = 0; k < p.count; k++) { // highest skin point in every cell
    const i = Math.round((p.getX(k) + half) / step), j = Math.round((p.getY(k) + half) / step), q = j * n + i;
    if (i >= 0 && j >= 0 && i < n && j < n && !(raw[q] > p.getZ(k))) raw[q] = p.getZ(k);
  }
  // Grow outwards from the edge of the patch, a little lower with every step.
  for (let left = true, ring = 0; left; ring++) {
    left = false; const now = raw.slice();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Number.isNaN(now[j * n + i])) {
      let sum = 0, m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const z = now[clamp(j + b, 0, n - 1) * n + clamp(i + a, 0, n - 1)]; if (!Number.isNaN(z)) { sum += z; m++; } }
      if (m) raw[j * n + i] = sum / m - step * (0.2 + 0.02 * ring); else left = true;
    }
  }
  const roll = (ball, far) => {
    const reach = Math.floor(far / step), rolled = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let best = -1e9;
      for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) {
        const d2 = (a * a + b * b) * step * step; if (d2 > far * far) continue;
        const z = raw[clamp(j + b, 0, n - 1) * n + clamp(i + a, 0, n - 1)] + Math.sqrt(ball * ball - d2) - ball; if (z > best) best = z;
      }
      rolled[j * n + i] = best;
    }
    return rolled;
  };
  const sample = (g) => (x, y) => {
    const fx = clamp((x + half) / step, 0, n - 1.001), fy = clamp((y + half) / step, 0, n - 1.001), i = Math.floor(fx), j = Math.floor(fy), k = j * n + i;
    return lerp(lerp(g[k], g[k + 1], fx - i), lerp(g[k + n], g[k + n + 1], fx - i), fy - j);
  };
  // Around its opening the cloth is glued to the skin, so there it follows even the hollow beside the nose.
  const loose = sample(roll(2.2, 1.6)), glued = sample(roll(0.75, 0.6));
  return {
    skin: sample(raw),
    cloth(x, y, r) { const d = Math.hypot(Math.max(Math.abs(x) - half, 0), Math.max(Math.abs(y) - half, 0)); return Math.max(lerp(glued(x, y), loose(x, y), smooth(0.35, 3, r)) - 0.42 * d - 0.02 * d * d, -14); },
  };
}

function buildGeometry(patch) {
  const support = clothSupport(patch), rings = [-0.004, 0, 0.03, 0.07, 0.13, 0.25, 0.38, 0.47, 0.51, 0.55, 0.6];
  for (let i = 1; i <= 46; i++) rings.push(0.6 + (REACH - 0.6) * (i / 46) ** 1.75);
  const nr = rings.length, na = AROUND + 1, pos = new Float32Array(nr * na * 3), cloth = new Float32Array(nr * na * 2), shade = new Float32Array(nr * na), idx = [];
  const ridge = (x) => Math.exp(-3 * Math.sin(x) ** 2); // round crest, wide valley, like cloth under slight tension
  const folds = (x, y, r) => {
    const bend = noise(x * 0.17 + 9, y * 0.17) * 2.6, angle = Math.atan2(y, x);
    const long = ridge((x * 0.5 + y * 0.86) * 0.42 + bend), cross = ridge((x * 0.93 - y * 0.37) * 0.33 + noise(x * 0.13, y * 0.13 + 4) * 2.2);
    const pull = ridge(angle * 5.5 + noise(x * 0.25, y * 0.25) * 1.3), soft = noise(x * 0.38 + 3, y * 0.38);
    // Ironed-in creases from the way the sterile pack was folded.
    const pressed = Math.exp(-(((y - 5.6 - 0.03 * x) / 0.16) ** 2)) + Math.exp(-(((x + 6.9 + 0.02 * y) / 0.16) ** 2)) - Math.exp(-(((x - 8.6) / 0.16) ** 2));
    return smooth(1.2, 7, r) * (0.55 * long + 0.36 * cross) + smooth(0.5, 3, r) * (0.10 * soft + 0.13 * pull * smooth(8, 2.5, r)) + 0.03 * pressed * smooth(0.9, 1.6, r);
  };
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
    const k = i * na + j, t = (j % AROUND) / AROUND * Math.PI * 2, r = Math.max(rings[i], 0), wobble = 0.05 * Math.sin(t * 3 + 1) + 0.03 * Math.sin(t * 7);
    const ex = Math.cos(t), ey = Math.sin(t), nx = ex / OPENING.x, ny = ey / OPENING.y, nl = Math.hypot(nx, ny);
    const x = ex * OPENING.x + (nx / nl) * (r + wobble), y = ey * OPENING.y + (ny / nl) * (r + wobble);
    const roll = Math.sqrt(1 - (1 - Math.min(r / 0.07, 1)) ** 2), thick = CLOTH + 0.075 * (1 - smooth(HEM - 0.07, HEM + 0.03, r));
    let z = support.cloth(x, y, r) + folds(x, y, r) + thick * roll;
    // The very edge closes down onto the skin, so light and eyes cannot get under it.
    if (rings[i] < 0) z = Math.max(support.skin(x, y) - 0.03, support.cloth(x, y, r) - 0.3);
    pos.set([x, y, z], k * 3); cloth.set([(j / AROUND) * Math.PI * (OPENING.x + OPENING.y), i < 2 ? (i - 1) * 0.12 - 0.06 : r + 0.06 * roll - 0.06], k * 2);
    if (i < nr - 1 && j < na - 1) idx.push(k, k + na, k + 1, k + 1, k + na, k + na + 1);
  }
  // Hollows between folds receive less room light: compare each point with the cloth around it.
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
    let mean = 0, m = 0; const k = i * na + j;
    for (const [di, dj] of [[-3, 0], [3, 0], [0, -4], [0, 4], [-2, -3], [2, 3], [2, -3], [-2, 3]]) { const a = clamp(i + di, 1, nr - 1), b = (j + dj + AROUND) % AROUND; mean += pos[(a * na + b) * 3 + 2]; m++; }
    shade[k] = i === 0 ? 0.6 : clamp(1 - Math.max(mean / m - pos[k * 3 + 2], 0) * 2.2, 0.35, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('cloth', new THREE.BufferAttribute(cloth, 2)); g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; // close the seam where the circle meets itself
  for (let i = 0; i < nr; i++) { const a = i * na, b = a + na - 1, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

const vertexShader = /* glsl */`
in vec2 cloth; in float shade; out vec3 vPos; out vec3 vNormal; out vec2 vCloth; out float vShade;
void main() { vPos = position; vNormal = normal; vCloth = cloth; vShade = shade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const fragmentShader = /* glsl */`
layout(location = 0) out vec4 oColor;
in vec3 vPos; in vec3 vNormal; in vec2 vCloth; in float vShade;
uniform vec3 uLampPos, uLampColor; uniform sampler2D uShadowMap; uniform mat4 uShadowMatrix; uniform float uShadowRange, uShadowWidth;
${clinicGLSL}
float strand(vec2 p) { // smooth noise
  vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
float lampVisible(vec3 p) {
  vec3 s = (uShadowMatrix * vec4(p, 1.0)).xyz; if (any(greaterThan(abs(s.xy - 0.5), vec2(0.485)))) return 1.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0;
  for (int i = 0; i < 8; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + 0.5) / 8.0) * 0.16; vec2 o = vec2(cos(a), sin(a)) * r; sum += step(s.z - (0.03 + r * 0.8) / uShadowRange, textureLod(uShadowMap, s.xy + o / uShadowWidth, 0.0).r); }
  return sum / 8.0;
}
void main() {
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), v = normalize(cameraPosition - vPos), l = uLampPos - vPos; float d2 = dot(l, l); l /= sqrt(d2);
  // Plain weave, 26 threads per cm. In the hem the threads follow the edge. Fades to its average before it can shimmer.
  float hem = 1.0 - smoothstep(${HEM - 0.02}, ${HEM + 0.01}, vCloth.y);
  vec2 p = mix(mat2(0.995, 0.1, -0.1, 0.995) * vPos.xy, vCloth, step(0.5, hem)) * 26.0;
  p += 0.35 * vec2(sin(p.y * 0.23) + sin(p.y * 0.071), sin(p.x * 0.19) + sin(p.x * 0.083)); // no loom is perfect
  vec2 id = floor(p), f = fract(p) - 0.5; float fine = 1.0 - smoothstep(0.10, 0.34, max(length(dFdx(p)), length(dFdy(p))));
  bool warp = mod(id.x + id.y, 2.0) < 0.5; vec2 yarn = warp ? f : f.yx; // yarn: across, along the thread on top
  float fibre = strand(vec2(yarn.x * 7.0 + yarn.y * 2.2, yarn.y * 1.5) + id * 5.3) - 0.5;
  yarn = vec2(yarn.x * 1.7 * (0.6 + yarn.x * yarn.x) + fibre * 0.9, yarn.y * 0.6); vec2 bend = warp ? yarn : yarn.yx;
  float thread = fract(sin((warp ? id.x : id.y + 57.0) * 78.23) * 43758.5), hole = smoothstep(0.28, 0.5, abs(f.x)) * smoothstep(0.28, 0.5, abs(f.y));
  vec3 tx = normalize(vec3(1.0, 0.0, 0.0) - n * n.x), ty = cross(n, tx);
  n = normalize(n + (tx * bend.x + ty * bend.y) * 0.5 * fine);
  // Threads differ in thickness along their length. This is what tells cloth from plastic when the weave is too fine to see.
  vec2 q = p / 26.0; float slub = strand(q * vec2(17.0, 0.7)) + strand(q.yx * vec2(17.0, 0.7) + 31.0), mottled = strand(q * 1.7 + 11.0);
  vec3 dye = vec3(0.018, 0.088, 0.095) * (0.85 + 0.12 * slub + 0.08 * mottled) * mix(0.95, mix(0.93, 1.07, thread) * (1.0 + 0.25 * fibre) * (1.0 - 0.6 * hole), fine);
  // One line of stitches along the hem, and the ridge where the folded cloth ends.
  float along = fract(vCloth.x / 0.3) - 0.5, across = (vCloth.y - 0.4) / 0.022, stitch = smoothstep(0.38, 0.33, abs(along)) * smoothstep(1.0, 0.6, abs(across)), dimple = exp(-pow((vCloth.y - 0.4) / 0.045, 2.0));
  dye = mix(dye * (1.0 - 0.35 * dimple), vec3(0.075, 0.21, 0.215) * (1.0 - 0.45 * across * across), stitch);
  dye *= 1.0 - 0.4 * exp(-pow((vCloth.y - ${HEM.toFixed(2)}) / 0.03, 2.0));
  float ndl = dot(n, l), lit = max(ndl * 0.92 + 0.08, 0.0) * lampVisible(vPos + normalize(vNormal) * 0.05), nov = clamp(dot(n, v), 0.0, 1.0);
  float shade = vShade * mix(0.4, 1.0, smoothstep(-0.16, 0.05, vCloth.y));
  vec3 lamp = uLampColor * 900.0 / d2 * lit, room = clinicLight(n, 1.1) * 3.1416 * shade;
  vec3 colour = dye * (lamp + room) * 0.31831;
  float fuzz = pow(1.0 - nov, 3.0); colour += (lamp + room) * vec3(0.05, 0.085, 0.09) * fuzz * 0.18;
  // Out of the lamp's circle the cloth sinks into the dim room.
  float far = length(vPos.xy); colour *= mix(1.0, 0.10, smoothstep(5.0, 20.0, far));
  oColor = vec4(colour, 1.0);
}`;

export function createDrape({ patch }) {
  const geometry = buildGeometry(patch);
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader, fragmentShader, uniforms: lampUniforms });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'drape'; mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.fixed = true;
  return { mesh, dispose() { geometry.dispose(); material.dispose(); } };
}
