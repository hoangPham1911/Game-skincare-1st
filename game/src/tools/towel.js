// A folded, steaming cloth that drapes over whatever skin is under it.
import * as THREE from 'three';
import { clamp, smooth } from '../core/space.js';

const NX = 32, NY = 24, W = 1.5, H = 1.1, SX = 16, SY = 12; // half sizes in cm, and the coarse grid that feels the skin
export function createTowel({ scene, surface, material }) {
  const count = (NX + 1) * (NY + 1), pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), idx = [];
  for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) { uv[k * 2] = i / NX; uv[k * 2 + 1] = j / NY; if (i < NX && j < NY) { const a = k, b = k + NX + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setIndex(idx);
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = true; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), from = new THREE.Vector3(), down = new THREE.Vector3(), raw = new Float32Array((SX + 1) * (SY + 1)), felt = new Float32Array(raw.length), floor = new Float32Array(count), z = new Float32Array(count), seen = { at: new THREE.Vector3(), normal: new THREE.Vector3(), lift: 9 };
  // Height of the skin above the plane of the cloth, felt with a few rays.
  function feel(at, normal) {
    down.copy(normal).negate();
    for (let j = 0, k = 0; j <= SY; j++) for (let i = 0; i <= SX; i++, k++) { from.copy(at).addScaledVector(X, ((i / SX) * 2 - 1) * W).addScaledVector(Y, ((j / SY) * 2 - 1) * H).addScaledVector(normal, 6); const hit = surface.ray(from, down); raw[k] = hit ? Math.max(6 - hit.distance, -1.6) : -1.6; }
    // Between two rays the skin can stand higher than either, so each point also listens to its neighbours.
    for (let j = 0, k = 0, w = SX + 1; j <= SY; j++) for (let i = 0; i <= SX; i++, k++) felt[k] = 0.5 * raw[k] + 0.5 * Math.max(raw[k], i ? raw[k - 1] : -2, i < SX ? raw[k + 1] : -2, j ? raw[k - w] : -2, j < SY ? raw[k + w] : -2);
  }
  const lookUp = (px, py) => { const x = clamp((px / W + 1) / 2 * SX, 0, SX - 1e-4), y = clamp((py / H + 1) / 2 * SY, 0, SY - 1e-4), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, k = j * (SX + 1) + i; return (felt[k] * (1 - fx) + felt[k + 1] * fx) * (1 - fy) + (felt[k + SX + 1] * (1 - fx) + felt[k + SX + 2] * fx) * fy; };
  // Outline of the cloth in its own plane: rounded corners, edges that are not ruler-straight.
  const plane = [0, 0], outline = (a, b) => { const corner = 1 - 0.7 * Math.max(0, Math.hypot(Math.max(0, Math.abs(a) - 0.82), Math.max(0, Math.abs(b) - 0.76)) - 0.15); plane[0] = (a * W + 0.05 * Math.sin(b * 4 + 1)) * corner; plane[1] = (b * H + 0.05 * Math.sin(a * 5)) * corner; return plane; };
  return {
    mesh,
    // lift: 1 hovering, 0 lying on the skin
    place(at, normal, lift) {
      if (seen.at.distanceToSquared(at) < 1e-6 && seen.normal.distanceToSquared(normal) < 1e-6 && Math.abs(seen.lift - lift) < 2e-3) return;
      seen.at.copy(at); seen.normal.copy(normal); seen.lift = lift;
      X.set(0, 1, 0).cross(normal).normalize(); Y.crossVectors(normal, X); feel(at, normal);
      for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
        // Three soft layers with rolled rims, one laid a little short of the next.
        const a = (i / NX) * 2 - 1, b = (j / NY) * 2 - 1, rim = 1 - smooth(0.88, 1, Math.max(Math.abs(a), Math.abs(b)));
        const [x, y] = outline(a, b); floor[k] = lookUp(x, y) + 0.04 + (0.07 + 0.07 * smooth(-0.42, -0.36, b) + 0.06 * smooth(0.05, 0.11, b)) * Math.sqrt(rim); z[k] = floor[k];
      }
      // Cloth is pulled straight between the high points and never sinks into the skin.
      for (let pass = 0; pass < 16; pass++) for (let j = 1, w = NX + 1; j < NY; j++) for (let i = 1; i < NX; i++) { const k = j * w + i; z[k] = Math.max(floor[k], z[k] * 0.2 + 0.2 * (z[k - 1] + z[k + 1] + z[k - w] + z[k + w])); }
      for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
        const a = (i / NX) * 2 - 1, b = (j / NY) * 2 - 1, [x, y] = outline(a, b), crease = 0.022 * Math.sin(a * 4.6 + b * 2.4 + 0.6) + 0.014 * Math.sin(b * 6.1 - a * 3.3), h = z[k] + crease + 0.03 + lift * (0.35 + 0.2 * a);
        for (let c = 0; c < 3; c++) pos[k * 3 + c] = at.getComponent(c) + X.getComponent(c) * x + Y.getComponent(c) * y + normal.getComponent(c) * h;
      }
      geometry.attributes.position.needsUpdate = true; geometry.computeVertexNormals();
    },
    dispose() { scene.remove(mesh); geometry.dispose(); },
  };
}
