// The skin the player sees: nose, inner cheeks and upper lip as one mesh, plus lookups from UV to a point on it.
// The shape is Google's GNM head (Apache 2.0), flattened and resampled by tools/face/build_patch.py. Every patient has a face.
import { asset } from '../core/asset.js';
import * as THREE from 'three';
import { clamp } from '../core/space.js';

const TYPES = { f4: Float32Array, u2: Uint16Array, i2: Int16Array, u1: Uint8Array };
async function read(face) {
  if (typeof window === 'undefined') { // Node tests
    const { readFile } = await import(/* @vite-ignore */ 'node:fs/promises'), here = import.meta.url, b = await readFile(new URL(`../../public/face/${face}.bin`, here));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  }
  const r = await fetch(asset(`face/${face}.bin`)); if (!r.ok) throw new Error(`Face data did not load (${r.status})`); return r.arrayBuffer();
}
// Returns the cell that contains x, using a table of first guesses.
function cellFinder(axis) {
  const n = 512, last = axis.length - 2, guess = new Uint16Array(n + 1); let c = 0;
  for (let i = 0; i <= n; i++) { while (c < last && axis[c + 1] < i / n) c++; guess[i] = c; }
  return (x) => { let i = guess[(x * n) | 0]; while (i < last && axis[i + 1] < x) i++; return i; };
}

export async function loadPatch(face = 'minh') {
  const file = await read(face), size = new DataView(file).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)));
  const a = Object.fromEntries(Object.entries(meta.arrays).map(([k, x]) => [k, new TYPES[x.type](file, 4 + size + x.offset, x.length)]));
  const { side: SIDE, lo, hi, landmarks } = meta, { us, vs } = a, total = SIDE * SIDE;

  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), tan = new Float32Array(total * 4), uv = new Float32Array(total * 2), sky = new Float32Array(total);
  for (let k = 0; k < total; k++) {
    const x = a.normal[k * 3], y = a.normal[k * 3 + 1], z = a.normal[k * 3 + 2], n = 1 / Math.hypot(x, y, z);
    for (let c = 0; c < 3; c++) pos[k * 3 + c] = lo[c] + (hi[c] - lo[c]) * a.position[k * 3 + c] / 65535;
    nor[k * 3] = x * n; nor[k * 3 + 1] = y * n; nor[k * 3 + 2] = z * n; uv[k * 2] = us[k % SIDE]; uv[k * 2 + 1] = vs[(k / SIDE) | 0]; sky[k] = a.sky[k] / 255;
  }
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) { // direction of +u along the skin
    const l = (k - (i > 0)) * 3, r = (k + (i < SIDE - 1)) * 3, n = k * 3; let x = pos[r] - pos[l], y = pos[r + 1] - pos[l + 1], z = pos[r + 2] - pos[l + 2];
    const d = x * nor[n] + y * nor[n + 1] + z * nor[n + 2]; x -= d * nor[n]; y -= d * nor[n + 1]; z -= d * nor[n + 2]; const s = 1 / (Math.hypot(x, y, z) || 1);
    tan[k * 4] = x * s; tan[k * 4 + 1] = y * s; tan[k * 4 + 2] = z * s; tan[k * 4 + 3] = 1;
  }
  // Narrow columns keep neighbouring triangles close together in the index, which lets the GPU reuse finished points.
  const index = new Uint32Array((SIDE - 1) * (SIDE - 1) * 6), COLUMN = 12;
  for (let c = 0, q = 0; c < SIDE - 1; c += COLUMN) for (let j = 0; j < SIDE - 1; j++) for (let i = c; i < Math.min(SIDE - 1, c + COLUMN); i++) {
    const k = j * SIDE + i; index[q++] = k; index[q++] = k + 1; index[q++] = k + SIDE; index[q++] = k + 1; index[q++] = k + SIDE + 1; index[q++] = k + SIDE;
  }
  const geometry = new THREE.BufferGeometry(), set = (name, array, n) => geometry.setAttribute(name, new THREE.BufferAttribute(array, n));
  set('position', pos, 3); set('normal', nor, 3); set('tangent', tan, 4); set('uv', uv, 2);
  set('sky', sky, 1); // share of the surroundings each point sees: near 0 inside the nostrils
  geometry.setIndex(new THREE.BufferAttribute(index, 1)); geometry.computeBoundingSphere(); geometry.computeBoundingBox();

  const cellU = cellFinder(us), cellV = cellFinder(vs), w = new Float32Array(3), at = new Uint32Array(3);
  const locate = (u, v) => {
    u = clamp(u); v = clamp(v); const i = cellU(u), j = cellV(v), k = j * SIDE + i;
    const x = (u - us[i]) / (us[i + 1] - us[i]), y = (v - vs[j]) / (vs[j + 1] - vs[j]);
    if (x + y <= 1) { at[0] = k; at[1] = k + 1; at[2] = k + SIDE; w[0] = 1 - x - y; w[1] = x; w[2] = y; }
    else { at[0] = k + SIDE + 1; at[1] = k + SIDE; at[2] = k + 1; w[0] = x + y - 1; w[1] = 1 - x; w[2] = 1 - y; }
  };
  const mix = (arr, n, out) => out.set(
    arr[at[0] * n] * w[0] + arr[at[1] * n] * w[1] + arr[at[2] * n] * w[2],
    arr[at[0] * n + 1] * w[0] + arr[at[1] * n + 1] * w[1] + arr[at[2] * n + 1] * w[2],
    arr[at[0] * n + 2] * w[0] + arr[at[1] * n + 2] * w[1] + arr[at[2] * n + 2] * w[2]);
  // Point on the mesh triangle under (u, v) with a right-angled frame: tangentU follows +u, tangentV points up the skin.
  // Pass `out` to reuse the four vectors.
  const frameAt = (u, v, out = { position: new THREE.Vector3(), normal: new THREE.Vector3(), tangentU: new THREE.Vector3(), tangentV: new THREE.Vector3() }) => {
    locate(u, v); mix(pos, 3, out.position); mix(nor, 3, out.normal).normalize(); mix(tan, 4, out.tangentU);
    out.tangentU.addScaledVector(out.normal, -out.tangentU.dot(out.normal)).normalize(); out.tangentV.crossVectors(out.normal, out.tangentU);
    return out;
  };
  const skyAt = (u, v) => { locate(u, v); return sky[at[0]] * w[0] + sky[at[1]] * w[1] + sky[at[2]] * w[2]; };
  const regionAt = (u, v) => { locate(u, v); return a.nose[at[w.indexOf(Math.max(w[0], w[1], w[2]))]] ? 'nose' : u < 0.5 ? 'cheekL' : 'cheekR'; };
  return { face, geometry, frameAt, skyAt, regionAt, landmarks, sizeCm: meta.sizeCm, grid: { side: SIDE, us, vs } };
}
