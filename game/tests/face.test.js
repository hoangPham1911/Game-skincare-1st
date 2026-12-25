import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadPatch } from '../src/face/patch.js';
import { stretchGrid } from '../src/face/stretch.js';
import { inOpening, OPENING, swellRoom } from '../src/core/opening.js';
import { cases } from '../src/sim/rules/cases.js';
import { zoneAt } from '../src/sim/skinMap.js';

const share = (list, f) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * f)], shapes = [];
for (const { id } of cases.flatMap((c) => c.variants)) {
  const patch = await loadPatch(id), { geometry, frameAt, skyAt, regionAt, landmarks } = patch, pos = geometry.attributes.position, nor = geometry.attributes.normal, sky = geometry.attributes.sky, place = (name) => frameAt(...landmarks[name]).position;
  // What the player can see, without the lining of the nostrils.
  const shown = (u, v) => inOpening(frameAt(u, v).position) && skyAt(u, v) > 0.45;

  test(`${id}: the mesh has the promised size and attributes`, () => {
    assert.ok(geometry.index.count / 3 < 135000); assert.equal((patch.grid.side - 1) % 16, 0, 'the fast mesh needs this');
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['tangent', 4]]) { assert.equal(geometry.attributes[name].itemSize, size); assert.ok(geometry.attributes[name].array.every(Number.isFinite), name); }
  });
  test(`${id}: the nose has the measurements of an adult`, (t) => {
    const tip = place('tip'), left = place('wingL'), right = place('wingR'), bridge = place('bridge'), width = right.x - left.x; let base = 9; for (let v = 0.24; v < 0.42; v += 0.005) { const p = frameAt(0.5, v).position; if (p.y < tip.y - 0.6) base = Math.min(base, p.z); }
    t.diagnostic(`wings ${width.toFixed(2)} cm wide, tip stands out ${(tip.z - base).toFixed(2)} cm`); assert.ok(width > 3.2 && width < 4.8); assert.ok(tip.z - base > 1 && tip.z - base < 2.2); assert.ok(tip.distanceTo(bridge) > 2 && Math.abs(tip.x) < 0.1); shapes.push([width, tip.z - base]);
  });
  test(`${id}: distance on the sheet follows distance on the skin`, (t) => {
    const n = 200, { data } = stretchGrid(patch, n), all = [];
    for (let k = 0; k < n * n; k++) { if (!shown((k % n + 0.5) / n, (Math.floor(k / n) + 0.5) / n)) continue; const [a, b, c] = data.subarray(k * 4, k * 4 + 3), m = (a * a + b * b + c * c) / 2, r = Math.sqrt(Math.max(0, m * m - (a * c) ** 2)); all.push(Math.max(Math.sqrt(m + r), 1 / Math.sqrt(m - r))); }
    t.diagnostic(`stretch: median ${share(all, 0.5).toFixed(2)}, 95th percentile ${share(all, 0.95).toFixed(2)}, 99th ${share(all, 0.99).toFixed(2)}`); assert.ok(share(all, 0.5) < 1.25); assert.ok(share(all, 0.95) < 1.6); assert.ok(share(all, 0.99) < 2.2);
  });
  test(`${id}: no visible triangle is folded over`, () => {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), i = geometry.index.array; let folded = 0;
    for (let t = 0; t < i.length; t += 3) { a.fromBufferAttribute(pos, i[t]); if (sky.getX(i[t]) < 0.45 || !inOpening(a)) continue; b.fromBufferAttribute(pos, i[t + 1]).sub(a); c.fromBufferAttribute(pos, i[t + 2]).sub(a); if (b.cross(c).dot(n.fromBufferAttribute(nor, i[t])) <= 0) folded++; }
    assert.equal(folded, 0);
  });
  test(`${id}: frameAt sits on the mesh, checked with rays`, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), miss = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    while (miss.length < 60) {
      const u = 0.05 + 0.9 * rnd(), v = 0.15 + 0.6 * rnd(); if (!shown(u, v)) continue; const f = frameAt(u, v);
      ray.set(f.position.clone().addScaledVector(f.normal, 0.05), f.normal.clone().negate()); ray.far = 0.2; const [hit] = ray.intersectObject(mesh); assert.ok(hit, `no skin under (${u}, ${v})`); miss.push(Math.abs(hit.distance - 0.05) * 10);
      assert.ok(Math.abs(f.normal.dot(f.tangentU)) < 1e-5 && Math.abs(f.normal.length() - 1) < 1e-5 && Math.abs(f.tangentV.dot(f.normal)) < 1e-5); assert.ok(f.tangentU.x > 0.1 || f.normal.z < 0.5, 'u runs to the right');
    }
    assert.ok(share(miss, 1) < 0.02, `${share(miss, 1)} mm`);
  });
  test(`${id}: the simulation and the face agree on what is nose and what is cheek`, (t) => {
    let same = 0, all = 0; for (let v = 0.1; v < 0.9; v += 0.01) for (let u = 0.03; u < 0.97; u += 0.01) if (shown(u, v)) { all++; if (zoneAt(u, v) === regionAt(u, v)) same++; }
    t.diagnostic(`${(100 * same / all).toFixed(1)}% the same`); assert.ok(same / all > 0.9, `${same / all}`); for (const m in landmarks) assert.equal(regionAt(...landmarks[m]), 'nose', m);
  });
  test(`${id}: the drape hides the eyes and the mouth, but no part of the nose`, () => {
    for (const m of ['tip', 'wingL', 'wingR']) assert.ok(inOpening(place(m)), m); assert.ok(!inOpening({ x: 0, y: place('tip').y - 3 }), 'mouth'); assert.ok(!inOpening({ x: 1.7, y: place('tip').y + 3 }), 'inner corner of the eye');
  });
}
test('the patients do not share a face', () => { for (let i = 0; i < shapes.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(shapes[i][0] - shapes[j][0], shapes[i][1] - shapes[j][1]) > 0.1, `${shapes[i]} and ${shapes[j]}`); });
test('swelling is free in the middle and held down at the drape', () => { assert.equal(swellRoom(0, 0), 1); assert.ok(swellRoom(OPENING.x, 0) < 0.25); assert.equal(swellRoom(0, OPENING.y * 0.5), 1); });
