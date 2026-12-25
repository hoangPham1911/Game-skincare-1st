import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createThreads } from '../src/tools/threads.js';
import { createSqueezeJob } from '../src/tools/squeezeJob.js';
import { makeThread } from '../src/tools/plugShape.js';
import { createMaterials } from '../src/tools/materials.js';
import { createReservoir } from '../src/tools/reservoir.js';

function fixture(t, { withReservoir = false } = {}) {
  const scene = new THREE.Scene(), group = new THREE.Group(), arm = new THREE.Group();
  group.name = 'suction'; group.add(arm);
  const materials = withReservoir ? createMaterials() : null;
  const reservoir = withReservoir ? createReservoir(arm, materials) : null;
  const skin = {
    material: { uniforms: {} },
    uniforms: {
      uPress: { value: new THREE.Vector4() }, uPressDir: { value: new THREE.Vector2() },
      uPressRing: { value: 0 }, uFlush: { value: new THREE.Vector4() },
    },
    surfaceAt: (u, v) => ({ position: new THREE.Vector3(10 * u - 5, 10 * v - 5, 0.032), normal: new THREE.Vector3(0, 0, 1) }),
  };
  const threads = createThreads({ scene, skin, getReservoir: () => reservoir });
  t.after(() => { threads.dispose(); reservoir?.dispose(); materials?.dispose(); });
  const mesh = () => group.getObjectByName('suction intake');
  const step = (dt = 1 / 30) => {
    threads.update(dt);
    const m = mesh();
    if (!m?.visible) return 0;
    const p = m.geometry.attributes.position;
    let top = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (!x && !y && !z && Number.isFinite(x + y + z)) continue;
      const offset = x - 1.15 * Math.max(0, z - 0.05);
      assert.ok(z >= 0 && z <= 1.2 && Math.hypot(offset, y) < 0.225, `wax crossed the glass: (${x},${y},${z})`);
      top = Math.max(top, z);
    }
    return top;
  };
  return { skin, group, arm, threads, reservoir, mesh, step };
}

const pore = { kind: 'blackhead', plug: 1, oxid: 0.9, radiusMm: 0.4, depthMm: 1.8, lean: [0, 0], seed: 34 };

test('plug shapes vary per pore, sculpt crown/waist/tail, and distinguish blackheads from filaments', () => {
  const bh = makeThread({ ...pore, kind: 'blackhead', oxid: 0.85, seed: 11 });
  const filA = makeThread({ ...pore, kind: 'filament', oxid: 0.1, radiusMm: 0.16, depthMm: 1.1, seed: 12 });
  const filB = makeThread({ ...pore, kind: 'filament', oxid: 0.1, radiusMm: 0.21, depthMm: 1.6, seed: 29 });
  assert.notEqual(filA.length, filB.length);
  assert.notEqual(filA.radius, filB.radius);
  assert.notEqual(filA.speed, filB.speed);
  assert.notEqual(filA.curl(filA.length * 0.5)[0], filB.curl(filB.length * 0.5)[0]);
  // Tapered ends and sculpted bulge + waist profile.
  assert.equal(bh.widthAt(0), 0);
  assert.equal(bh.widthAt(bh.length), 0);
  const crown = bh.widthAt(bh.length * 0.18), tail = bh.widthAt(bh.length * 0.92);
  let minMid = Infinity;
  for (let s = 0.30; s <= 0.62; s += 0.02) minMid = Math.min(minMid, bh.widthAt(bh.length * s));
  assert.ok(crown > minMid, `expected crown (${crown}) > waist (${minMid})`);
  assert.ok(crown > tail, `expected crown (${crown}) > tail (${tail})`);
  // Blackheads have dark oxidized crowns while soft filaments stay light ivory/yellow/amber.
  const bhTip = [0, 0, 0], bhBody = [0, 0, 0], filTip = [0, 0, 0];
  bh.colourAt(bh.length * 0.05, bhTip);
  bh.colourAt(bh.length * 0.72, bhBody);
  filA.colourAt(filA.length * 0.05, filTip);
  assert.ok(bh.dark > 0.5 && filA.dark === 0);
  assert.ok(bhTip[0] < 0.2 && bhBody[0] > bhTip[0] * 2.5, 'blackhead cap should be much darker than its body');
  assert.ok(filTip[0] > bhTip[0] * 2.5, 'soft filament tip should be much lighter than a blackhead cap');
});

test('wax follows the angled bore, clears the pump and stays gone when the wand moves', (t) => {
  const { threads, group, step, mesh } = fixture(t);
  const sources = ['filament', 'blackhead', 'pus'].map((kind, i) => ({
    pore: { ...pore, kind, radiusMm: kind === 'pus' ? 0.45 : pore.radiusMm, seed: i + 3 },
  }));
  let peak = 0;
  for (let i = 0; i < 64; i++) {
    group.rotation.set(i * 0.067, 0.4, i * 0.28);
    group.position.x += 0.035;
    if (i < 6) sources.forEach((s, j) => threads.suck(group, j, s, [0.51 + j * 0.01, 0.49], 1 / 6, i === 5));
    peak = Math.max(peak, step());
  }
  assert.ok(peak > 1);
  assert.equal(threads.count(), 0);
  assert.equal(mesh().visible, false);
});

test('a vacuum pass picks up loose wax from a finger without removing wax beyond the mouth, counting it once', (t) => {
  const { threads, group, reservoir, step, mesh } = fixture(t, { withReservoir: true });
  for (const [id, u] of [[0, 0.5], [1, 0.62]]) {
    const a = threads.rise(id, pore, [u, 0.5]);
    threads.set(a, 1);
    threads.drop(a);
  }
  assert.equal(threads.count(), 2);
  assert.equal(threads.wipe(0.5, 0.5, 0.24, group), 1);
  assert.equal(threads.wipe(0.5, 0.5, 0.24, group), 0); // already collected, never double-counted
  assert.ok(step() > 0);
  assert.equal(threads.count(), 1);
  for (let i = 0; i < 45; i++) step();
  assert.equal(mesh().visible, false);
  assert.equal(threads.count(), 1);
  assert.equal(reservoir.deposits, 1);
  const afterLoose = reservoir.amount;
  assert.ok(afterLoose > 0);
  // Sweeping the empty spot again adds nothing.
  assert.equal(threads.wipe(0.5, 0.5, 0.24, group), 0);
  for (let i = 0; i < 10; i++) step();
  assert.equal(reservoir.amount, afterLoose);
  // Plain towel wipe (no nozzle) discards the other plug without feeding the reservoir.
  assert.equal(threads.wipe(0.62, 0.5, 0.24), 1);
  assert.equal(step(), 0);
  assert.equal(reservoir.amount, afterLoose);
});

test('a partial extraction clears after release or a tool change, settling into the reservoir without losing deposits', (t) => {
  const { threads, group, arm, reservoir, mesh, step } = fixture(t, { withReservoir: true });
  const feed = (seed = 34) => threads.suck(group, seed, { pore: { ...pore, seed } }, [0.5, 0.5], 0.24, false);
  feed(12); assert.ok(step() > 0);
  for (let i = 0; i < 20; i++) step(0.1);
  assert.equal(mesh().visible, false);
  const afterOne = reservoir.amount;
  assert.ok(afterOne > 0);
  assert.equal(arm.getObjectByName('filter deposits').visible, true);

  feed(13); assert.ok(step() > 0);
  threads.wipeTool(); // tool change settles in-flight wax into the cup and keeps deposits
  assert.equal(step(), 0);
  assert.ok(reservoir.amount > afterOne);
  assert.equal(reservoir.pending, 0);
  assert.equal(arm.getObjectByName('filter deposits').visible, true);

  feed(14); assert.ok(step() > 0);
  threads.clear();
  assert.equal(step(), 0);
  assert.equal(arm.getObjectByName('filter deposits').visible, true);

  // New case resets the cup cleanly.
  reservoir.reset();
  assert.equal(reservoir.amount, 0);
  assert.equal(reservoir.deposits, 0);
  assert.equal(reservoir.wallCount, 0);
  assert.equal(arm.getObjectByName('filter deposits').visible, false);
});

test('reservoir grows across passes, stays capped inside the glass under heavy load, and keeps fixed memory', (t) => {
  const { arm, reservoir } = fixture(t, { withReservoir: true });
  const small = { thread: makeThread({ ...pore, kind: 'filament', radiusMm: 0.14, seed: 1 }), shown: 0.04 };
  reservoir.receive(small);
  reservoir.settle();
  const afterLight = reservoir.amount;
  assert.ok(afterLight > 0);

  for (let i = 0; i < 500; i++) {
    const th = makeThread({ ...pore, kind: i % 3 ? 'filament' : 'blackhead', seed: 100 + i });
    reservoir.receive({ thread: th, shown: th.length });
    if (i % 10 === 0) reservoir.update(0.05);
  }
  reservoir.settle();
  assert.ok(reservoir.amount > afterLight * 50);
  assert.ok(reservoir.maxRadius < 0.42, `filter buildup must stay inside glass wall, got ${reservoir.maxRadius}`);
  assert.ok(reservoir.wallCount > 0 && reservoir.wallCount <= 44);
  assert.equal(reservoir.pending, 0);
  assert.equal(arm.getObjectByName('filter deposits').visible, true);
  assert.equal(arm.getObjectByName('wall deposits').visible, true);
});

test('dropped plugs relax and contract compared to their standing length', (t) => {
  const { threads } = fixture(t);
  const tr = threads.rise(5, { ...pore, kind: 'filament', seed: 5 }, [0.5, 0.5]);
  threads.set(tr, 1);
  const arcLen = (pts) => pts.slice(1).reduce((s, p, i) => s + p.distanceTo(pts[i]), 0);
  const standingLen = arcLen(tr.plug.points);
  threads.drop(tr);
  for (let i = 0; i < 20; i++) threads.update(0.03);
  const lyingLen = arcLen(tr.plug.points);
  assert.ok(lyingLen < standingLen * 0.85 && lyingLen > standingLen * 0.5, `expected contraction: ${lyingLen} vs ${standingLen}`);
});

test('vacuum on a raised lesion uses the same intake as pores, without dropping a plug', (t) => {
  const { skin, group, threads, reservoir, step } = fixture(t, { withReservoir: true });
  const sound = new Proxy({}, { get: () => () => {} });
  const squeeze = createSqueezeJob({
    skin, threads, pores: { count: 0 }, hand: { model: { group }, tilt: [0, 0] },
    warmth: () => 0, sound, bus: { emit() {} }, view: () => ({ lesions: [{ id: 1, pus: 0.8, u: 0.5, v: 0.5, r: 0.2 }] }),
  });
  squeeze.down('suction', [0.5, 0.5]);
  let peak = 0;
  for (let i = 0; i < 46; i++) {
    squeeze.update(1 / 30, [0, 0]);
    peak = Math.max(peak, step());
    assert.equal(threads.count(), 0);
  }
  assert.ok(peak > 0.9);
  assert.equal(squeeze.up().extracted, 1);
  for (let i = 0; i < 45; i++) step();
  assert.equal(step(), 0);
  assert.equal(threads.count(), 0);
  assert.ok(reservoir.amount > 0);
});
