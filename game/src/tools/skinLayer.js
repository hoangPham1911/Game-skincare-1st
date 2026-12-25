// A thin sheet lying exactly on the skin. It borrows the skin's own vertices and draws only the triangles it needs,
// so it can never sink into the skin or float above it, dents and swellings included.
import * as THREE from 'three';

export function createSkinLayer({ parent, patch, surface, material, order }) {
  const geometry = new THREE.BufferGeometry(), source = patch.geometry, full = surface.index;
  if (!source.attributes.tangent) source.computeTangents();
  for (const k of ['position', 'normal', 'uv', 'tangent']) geometry.setAttribute(k, source.attributes[k]);
  const index = new THREE.BufferAttribute(new Uint32Array(full.length), 1); index.setUsage(THREE.DynamicDrawUsage); geometry.setIndex(index); geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; parent.add(mesh);
  const cells = new Uint8Array(surface.cells ** 2), used = new Uint8Array(full.length / 3); let count = 0;
  const add = (u, v, r) => {
    const [i0, j0] = surface.cellOf(u - r, v - r), [i1, j1] = surface.cellOf(u + r, v + r), before = count;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * surface.cells + i; if (cells[c]) continue; cells[c] = 1;
      for (const t of surface.trianglesIn(c)) if (!used[t]) { used[t] = 1; index.array[count++] = full[t * 3]; index.array[count++] = full[t * 3 + 1]; index.array[count++] = full[t * 3 + 2]; }
    }
    if (count > before) { index.addUpdateRange(before, count - before); index.needsUpdate = true; geometry.setDrawRange(0, count); }
    mesh.visible = count > 0;
  };
  const clear = () => { cells.fill(0); used.fill(0); count = 0; geometry.setDrawRange(0, 0); mesh.visible = false; };
  return {
    mesh, add, clear,
    settle() { mesh.visible = count > 0; },
    only(u, v, r) { clear(); add(u, v, r); },
    dispose() { parent.remove(mesh); index.array = new Uint32Array(0); for (const k of ['position', 'normal', 'uv', 'tangent']) geometry.deleteAttribute(k); geometry.dispose(); },
  };
}
