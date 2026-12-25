// Fast questions about the skin mesh: where does a ray meet it, and where is a given UV.
// Triangles are sorted into two flat grids (one over world XY, one over UV), so each question looks at a handful of them.
// Rays meet the skin with its swellings: lift() raises a copy of the mesh when the day has changed the shape.
import * as THREE from 'three';

const CELLS = 128, SIDE = 144; // SIDE: swellings are sampled on a coarser grid

function binTriangles(index, ax, ay, stride, a) {
  // ax, ay: offsets of the two sorting coordinates inside array `a`.
  const tris = index.length / 3; let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const i of index) { const x = a[i * stride + ax], y = a[i * stride + ay]; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const sx = CELLS / (maxX - minX + 1e-6), sy = CELLS / (maxY - minY + 1e-6), start = new Uint32Array(CELLS * CELLS + 1);
  const each = (t, fn) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < 3; k++) { const i = index[t * 3 + k] * stride, x = a[i + ax], y = a[i + ay]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const i0 = Math.floor((x0 - minX) * sx), i1 = Math.min(CELLS - 1, Math.floor((x1 - minX) * sx)), j0 = Math.floor((y0 - minY) * sy), j1 = Math.min(CELLS - 1, Math.floor((y1 - minY) * sy));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * CELLS + i);
  };
  for (let t = 0; t < tris; t++) each(t, (c) => { start[c + 1]++; });
  for (let c = 0; c < CELLS * CELLS; c++) start[c + 1] += start[c];
  const fill = start.slice(), list = new Uint32Array(start[CELLS * CELLS]);
  for (let t = 0; t < tris; t++) each(t, (c) => { list[fill[c]++] = t; });
  return { minX, minY, sx, sy, start, list };
}

export function createSurface(geometry) {
  const pos = geometry.attributes.position.array, nor = geometry.attributes.normal.array, uv = geometry.attributes.uv.array;
  const index = geometry.index?.array ?? Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  const st = binTriangles(index, 0, 1, 2, uv), low = new Float32Array(CELLS * CELLS), high = new Float32Array(CELLS * CELLS);
  let top = pos, xy, rises = new Float32Array((SIDE + 1) ** 2);
  function sortTop() {
    xy = binTriangles(index, 0, 1, 3, top); low.fill(Infinity); high.fill(-Infinity);
    for (let c = 0; c < CELLS * CELLS; c++) for (let k = xy.start[c]; k < xy.start[c + 1]; k++) for (let n = 0; n < 3; n++) {
      const z = top[index[xy.list[k] * 3 + n] * 3 + 2]; if (z < low[c]) low[c] = z; if (z > high[c]) high[c] = z;
    }
  }
  sortTop();
  // riseAt(u, v): cm above the resting mesh. A generator, so that the caller can spread the work over several frames.
  function* lift(riseAt) {
    const next = new Float32Array(rises.length); let change = 0;
    for (let j = 0; j <= SIDE; j++) { for (let i = 0; i <= SIDE; i++) { const k = j * (SIDE + 1) + i; next[k] = riseAt(i / SIDE, j / SIDE); change = Math.max(change, Math.abs(next[k] - rises[k])); } yield; }
    if (change < 0.01) return;
    const raised = new Float32Array(pos.length);
    for (let n = 0; n < pos.length / 3; n++) {
      const x = Math.min(1, Math.max(0, uv[n * 2])) * SIDE, y = Math.min(1, Math.max(0, uv[n * 2 + 1])) * SIDE, i = Math.min(SIDE - 1, Math.floor(x)), j = Math.min(SIDE - 1, Math.floor(y)), k = j * (SIDE + 1) + i, f = x - i, g = y - j;
      const h = (next[k] * (1 - f) + next[k + 1] * f) * (1 - g) + (next[k + SIDE + 1] * (1 - f) + next[k + SIDE + 2] * f) * g; for (let a = 0; a < 3; a++) raised[n * 3 + a] = pos[n * 3 + a] + nor[n * 3 + a] * h;
    }
    yield; rises = next; top = raised; sortTop();
  }
  let hitT = 0, hitB = 0, hitC = 0, hitTri = 0;
  // Moller-Trumbore, front faces only, writes into the variables above.
  const testTriangle = (t, ox, oy, oz, dx, dy, dz, best) => {
    const a = index[t * 3] * 3, b = index[t * 3 + 1] * 3, c = index[t * 3 + 2] * 3;
    const e1x = top[b] - top[a], e1y = top[b + 1] - top[a + 1], e1z = top[b + 2] - top[a + 2], e2x = top[c] - top[a], e2y = top[c + 1] - top[a + 1], e2z = top[c + 2] - top[a + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det < 1e-12) return best;
    const tx = ox - top[a], ty = oy - top[a + 1], tz = oz - top[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < -1e-6 || u > 1.000001) return best;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) / det; if (v < -1e-6 || u + v > 1.000001) return best;
    const d = (e2x * qx + e2y * qy + e2z * qz) / det; if (d <= 0 || d >= best) return best;
    hitB = u; hitC = v; hitTri = t; return d;
  };
  const mix = (arr, size, t, b, c, k) => { const i = index[t * 3] * size + k, j = index[t * 3 + 1] * size + k, l = index[t * 3 + 2] * size + k; return arr[i] * (1 - b - c) + arr[j] * b + arr[l] * c; };

  // Walks the XY grid along the ray and tests only cells whose height range the ray passes through.
  function ray(o, d) {
    let t0 = 0, t1 = 1e6; const spanX = CELLS / xy.sx, spanY = CELLS / xy.sy;
    for (const [p, v, a, len] of [[o.x, d.x, xy.minX, spanX], [o.y, d.y, xy.minY, spanY]]) {
      if (Math.abs(v) < 1e-9) { if (p < a || p > a + len) return null; continue; }
      const n = (a - p) / v, f = (a + len - p) / v; t0 = Math.max(t0, Math.min(n, f)); t1 = Math.min(t1, Math.max(n, f));
    }
    if (t0 >= t1) return null;
    const px = (o.x + d.x * (t0 + 1e-6) - xy.minX) * xy.sx, py = (o.y + d.y * (t0 + 1e-6) - xy.minY) * xy.sy;
    let i = Math.min(CELLS - 1, Math.max(0, Math.floor(px))), j = Math.min(CELLS - 1, Math.max(0, Math.floor(py))), t = t0;
    const stepX = d.x > 0 ? 1 : -1, stepY = d.y > 0 ? 1 : -1, dX = Math.abs(1 / (d.x * xy.sx)), dY = Math.abs(1 / (d.y * xy.sy));
    let nextX = d.x === 0 ? Infinity : ((i + (stepX > 0 ? 1 : 0)) / xy.sx + xy.minX - o.x) / d.x, nextY = d.y === 0 ? Infinity : ((j + (stepY > 0 ? 1 : 0)) / xy.sy + xy.minY - o.y) / d.y;
    while (i >= 0 && j >= 0 && i < CELLS && j < CELLS && t < t1) {
      const out = Math.min(nextX, nextY), c = j * CELLS + i, za = o.z + d.z * t, zb = o.z + d.z * Math.min(out, t1);
      if (Math.min(za, zb) <= high[c] && Math.max(za, zb) >= low[c]) {
        let best = Infinity; for (let k = xy.start[c]; k < xy.start[c + 1]; k++) best = testTriangle(xy.list[k], o.x, o.y, o.z, d.x, d.y, d.z, best);
        if (best <= out + 1e-5) { hitT = best; return { distance: hitT, point: new THREE.Vector3(o.x + d.x * hitT, o.y + d.y * hitT, o.z + d.z * hitT), uv: new THREE.Vector2(mix(uv, 2, hitTri, hitB, hitC, 0), mix(uv, 2, hitTri, hitB, hitC, 1)) }; }
      }
      t = out; if (nextX < nextY) { nextX += dX; i += stepX; } else { nextY += dY; j += stepY; }
    }
    return null;
  }

  // Position and normal of the resting skin at (u, v). Returns false outside the patch.
  function at(u, v, position, normal) {
    const i = Math.floor((u - st.minX) * st.sx), j = Math.floor((v - st.minY) * st.sy); if (i < 0 || j < 0 || i >= CELLS || j >= CELLS) return false;
    const c = j * CELLS + i;
    for (let k = st.start[c]; k < st.start[c + 1]; k++) {
      const t = st.list[k], A = index[t * 3] * 2, B = index[t * 3 + 1] * 2, C = index[t * 3 + 2] * 2, ax = uv[A], ay = uv[A + 1], bx = uv[B] - ax, by = uv[B + 1] - ay, cx = uv[C] - ax, cy = uv[C + 1] - ay;
      const det = bx * cy - cx * by; if (Math.abs(det) < 1e-14) continue; const x = u - ax, y = v - ay, b = (x * cy - cx * y) / det, w = (bx * y - x * by) / det;
      if (b < -1e-4 || w < -1e-4 || b + w > 1.0001) continue;
      position.set(mix(pos, 3, t, b, w, 0), mix(pos, 3, t, b, w, 1), mix(pos, 3, t, b, w, 2));
      if (normal) normal.set(mix(nor, 3, t, b, w, 0), mix(nor, 3, t, b, w, 1), mix(nor, 3, t, b, w, 2)).normalize();
      return true;
    }
    return false;
  }
  // Highest skin above the point (x, y) of the world, for keeping handles out of the nose.
  const down = new THREE.Vector3(0, 0, -1), from = new THREE.Vector3();
  const heightAt = (x, y) => { const h = ray(from.set(x, y, 30), down); return h ? h.point.z : -Infinity; };

  // Calls fn(triangle) for all triangles in the UV cells touched by a box. Used by the film to draw only what it needs.
  const cellOf = (u, v) => [Math.min(CELLS - 1, Math.max(0, Math.floor((u - st.minX) * st.sx))), Math.min(CELLS - 1, Math.max(0, Math.floor((v - st.minY) * st.sy)))];
  const trianglesIn = (cell) => st.list.subarray(st.start[cell], st.start[cell + 1]);
  return { ray, at, heightAt, lift, cellOf, trianglesIn, cells: CELLS, index };
}
