import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPatch } from '../src/face/patch.js';
import { inOpening } from '../src/core/opening.js';
import { makePores, nearestPore, EMPTY, FILAMENT, BLACKHEAD } from '../src/skin/pores.js';

const patch = await loadPatch('minh'), pores = makePores({ seed: 1, patch }), all = Array.from({ length: pores.count }, (_, i) => i);
const FIELDS = ['u', 'v', 'radiusMm', 'depthMm', 'plug', 'oxid', 'kind', 'stretch', 'angle'];

test('every pore has a complete and sensible row', () => {
  assert.equal(pores.region.length, pores.count); for (const f of FIELDS) { assert.equal(pores[f].length, pores.count, f); assert.ok(pores[f].every(Number.isFinite), f); }
  for (const i of all) {
    assert.ok(pores.u[i] > 0 && pores.u[i] < 1 && pores.v[i] > 0 && pores.v[i] < 1); assert.ok(pores.radiusMm[i] >= 0.039 && pores.radiusMm[i] <= 0.43); assert.ok(pores.plug[i] >= 0 && pores.plug[i] <= 1 && pores.oxid[i] >= 0 && pores.oxid[i] <= 1);
    assert.ok(pores.kind[i] === EMPTY ? pores.plug[i] < 0.08 : pores.plug[i] > 0.3); assert.equal(pores.region[i], patch.regionAt(pores.u[i], pores.v[i]));
  }
});
test('there are 60 to 90 real blackheads, most of them on the nose, darker and wider than the filaments', () => {
  const black = all.filter((i) => pores.kind[i] === BLACKHEAD), thread = all.filter((i) => pores.kind[i] === FILAMENT && pores.region[i] === 'nose'), mean = (list, f) => list.reduce((s, i) => s + pores[f][i], 0) / list.length;
  assert.ok(black.length >= 60 && black.length <= 90, `${black.length}`); assert.ok(black.filter((i) => pores.region[i] === 'nose').length > black.length * 0.75);
  assert.ok(mean(black, 'radiusMm') > mean(thread, 'radiusMm') * 1.3); assert.ok(Math.min(...black.map((i) => pores.oxid[i])) > Math.max(...thread.map((i) => pores.oxid[i])));
});
test('pores never touch and are closer together on the nose than on the cheeks', (t) => {
  const gap = (i) => { let d = 9; const a = patch.frameAt(pores.u[i], pores.v[i]).position; for (const k of all) if (k !== i && Math.abs(pores.u[k] - pores.u[i]) < 0.04 && Math.abs(pores.v[k] - pores.v[i]) < 0.04) { const e = a.distanceTo(patch.frameAt(pores.u[k], pores.v[k]).position) * 10 ; if (e < d) d = e; } return d; };
  const visible = all.filter((i) => inOpening(patch.frameAt(pores.u[i], pores.v[i]).position)), some = visible.filter((_, k) => k % 4 === 0), median = (r) => { const g = some.filter((i) => (pores.region[i] === 'nose') === r).map(gap).sort((a, b) => a - b); return g[g.length >> 1]; };
  for (const i of some) assert.ok(gap(i) > pores.radiusMm[i] * 2, `pore ${i}`);
  const nose = median(true), cheek = median(false); t.diagnostic(`median distance to the nearest neighbour: nose ${nose.toFixed(2)} mm, cheeks ${cheek.toFixed(2)} mm; ${pores.count} pores, ${visible.length} in the opening`); assert.ok(nose < cheek);
});
test('nearestPore agrees with a full search', () => {
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 3000; n++) {
    const u = rnd() * 1.04 - 0.02, v = rnd() * 1.04 - 0.02, maxCm = [0.05, 0.15, 0.6][n % 3]; let best = -1, d = (maxCm / 10) ** 2;
    for (const i of all) { const q = (pores.u[i] - u) ** 2 + (pores.v[i] - v) ** 2; if (q < d) { d = q; best = i; } }
    assert.equal(nearestPore(pores, u, v, maxCm), best);
  }
});
test('the same seed gives the same skin, another seed another skin', () => {
  const again = makePores({ seed: 1, patch }), other = makePores({ seed: 2, patch }); for (const f of FIELDS) assert.deepEqual(again[f], pores[f]);
  assert.notDeepEqual(other.u.slice(0, 50), pores.u.slice(0, 50)); const black = other.kind.filter((k) => k === BLACKHEAD).length; assert.ok(black >= 60 && black <= 90);
});
