// The patch has about 130 000 triangles, one to a few pixels each. The GPU shades a pixel again for every triangle that
// touches it, so drawing them all costs up to twice as much for the same picture. These are the same vertices joined
// into fewer triangles, with the full set kept where the skin is being pressed. Normals stay smooth and fine relief comes
// from textures. Raycasts and the sheets that the tools lay on the skin use the full geometry.
import * as THREE from 'three';
import { inOpening } from '../core/opening.js';

const NEAR_CM = 9.5, TILE = 16;
const SPARE = 0.42; // cm of skin kept beyond the opening of the drape

export function createSkinMesh(patch) {
  const full = patch.geometry, side = patch.grid?.side, position = full.attributes.position, uv = full.attributes.uv;
  const middle = patch.frameAt(...patch.landmarks.tip).position.clone(), visible = new THREE.Box2();
  for (let k = 0; k < position.count; k++) {
    if (inOpening({ x: position.getX(k), y: position.getY(k) }, SPARE)) visible.expandByPoint(new THREE.Vector2(uv.getX(k), uv.getY(k)));
  }
  const cells = side - 1; if (!side || cells % TILE) return { fine: full, coarse: full, visible, near: () => true, view: () => full }; // unknown layout: draw it as it is
  const grid = (step, i0, j0, i1, j1, out, at) => {
    for (let j = j0; j < j1; j += step) for (let i = i0; i < i1; i += step) { const k = j * side + i, u = k + step, v = k + step * side; out[at++] = k; out[at++] = u; out[at++] = v; out[at++] = u; out[at++] = v + step; out[at++] = v; }
    return at;
  };
  const share = (index) => { const g = new THREE.BufferGeometry(); for (const name in full.attributes) g.setAttribute(name, full.attributes[name]); g.setIndex(new THREE.BufferAttribute(index, 1)); g.boundingSphere = full.boundingSphere; return g; };
  const every = (step) => { const index = new Uint32Array((cells / step) ** 2 * 6); grid(step, 0, 0, cells, cells, index, 0); return share(index); };
  const fine = every(2), coarse = every(4), mixed = share(new Uint32Array(cells * cells * 9)); mixed.index.setUsage(THREE.DynamicDrawUsage);
  let shown = '';
  // Tiles near the dent get every triangle. They overlap their neighbours a little, so no gap can open at the border.
  function around(press) {
    const reach = press.z * 2.4, dense = new Set();
    for (let j = 0; j < cells; j += TILE) for (let i = 0; i < cells; i += TILE) {
      const a = j * side + i, b = a + TILE * (side + 1), dx = Math.max(uv.getX(a) - press.x, 0, press.x - uv.getX(b)), dy = Math.max(uv.getY(a) - press.y, 0, press.y - uv.getY(b));
      if (Math.hypot(dx, dy) < reach) dense.add(a);
    }
    const next = [...dense].join(); if (next === shown) return mixed; shown = next;
    const out = mixed.index.array; let at = 0;
    for (let j = 0; j < cells; j += TILE) for (let i = 0; i < cells; i += TILE) {
      at = dense.has(j * side + i) ? grid(1, Math.max(i - 2, 0), Math.max(j - 2, 0), Math.min(i + TILE + 2, cells), Math.min(j + TILE + 2, cells), out, at) : grid(2, i, j, i + TILE, j + TILE, out, at);
    }
    mixed.setDrawRange(0, at); mixed.index.clearUpdateRanges(); mixed.index.addUpdateRange(0, at); mixed.index.needsUpdate = true; return mixed;
  }
  return { fine, coarse, visible, near: (camera) => camera.position.distanceTo(middle) / camera.zoom <= NEAR_CM, view: (camera, press) => (camera.position.distanceTo(middle) / camera.zoom > NEAR_CM ? coarse : press.w !== 0 ? around(press) : fine) };
}
