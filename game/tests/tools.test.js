import test from 'node:test';
import assert from 'node:assert/strict';
import { createStroke, createSqueeze, poreTraits, thresholdOf, tiltQuality, neighbourFlow, INSTRUMENTS } from '../src/tools/squeeze.js';
import * as THREE from 'three';
import { createSurface } from '../src/tools/surface.js';
import { loadPatch } from '../src/face/patch.js';
import { kindOf, INSTRUMENT_KEYS } from '../src/tools/catalog.js';

const patch = await loadPatch('minh');
const pore = (o = {}) => ({ kind: 'blackhead', plug: 0.8, oxid: 0.7, hard: 0.42, radiusMm: 0.22, depthMm: 0.9, lean: [0.05, 0.03], seed: 7, ...o });
const hold = (seconds, o = {}, tilt = [0, 0], dt = 1 / 60) => {
  const s = createSqueeze({ tool: 'extractor', pore: pore(), ...o }), seen = [];
  for (let t = 0; t < seconds - 1e-9; t += dt) { s.step(dt, tilt); seen.push(...s.events); }
  return { ...s.release(), seen, state: s };
};
// Presses, sees the plug go, and lets go a human reaction time later.
const goodPress = (o = {}, tilt = [0, 0]) => {
  const s = createSqueeze({ tool: 'extractor', pore: pore(), ...o }); let after = 0;
  for (let t = 0; t < 2.5 && after < 0.25; t += 1 / 60) { s.step(1 / 60, tilt); if (s.slipped) after += 1 / 60; }
  return s.release();
};

test('a light press only dents the skin', () => { const a = hold(0.13); assert.equal(a.extracted, 0); assert.equal(a.overshoot, 0); assert.ok(a.force > 0.1 && a.force < 0.3); });
test('pressure settles and stays safe for six seconds', () => {
  for (const tool of ['finger','extractor','suction']) {
    const a = hold(6, {tool, pore:null});
    assert.equal(a.force, INSTRUMENTS[tool].work);
    assert.equal(a.overshoot, 0);
    assert.ok(!a.seen.includes('bleed'));
  }
});
test('a press that stops when the plug slips empties the pore without harm', () => { const a = goodPress(); assert.ok(a.extracted > 0.8, `${a.extracted}`); assert.ok(a.overshoot < 0.1, `${a.overshoot}`); });
test('holding on far too long draws blood', () => { const a = hold(12); assert.ok(a.overshoot > 0.5); assert.ok(a.seen.includes('bleed')); });
test('a wrong tilt leaves the plug broken or stuck', () => {
  const good = goodPress(), bad = hold(1.4, {}, [0.55, 0.2]);
  assert.ok(bad.extracted < good.extracted - 0.3, `${bad.extracted} vs ${good.extracted}`); assert.ok(bad.angle < 0.4);
});
test('following a leaning pore beats pressing straight down', () => {
  const lean = { pore: pore({ lean: [0.38, 0] }) }; assert.ok(goodPress(lean, [0.38, 0]).extracted > 0.8); assert.ok(goodPress(lean, [0, 0]).extracted < 0.6);
});
test('warmth makes a hard plug give way sooner', () => {
  const hard = pore({ hard: 0.95, radiusMm: 0.14 }); assert.ok(thresholdOf(hard, 'extractor', { soft: 1 }) < thresholdOf(hard, 'extractor') - 0.15);
  const cold = goodPress({ pore: hard }), warm = goodPress({ pore: hard, soft: 1 }); assert.ok(warm.extracted > cold.extracted); assert.equal(warm.overshoot, 0); assert.ok(warm.extracted > 0.8);
});
test('the four instruments behave differently', () => {
  const soft = pore({ hard: 0.1, kind: 'filament' }), stiff = pore({ hard: 0.9 });
  assert.ok(goodPress({ tool: 'suction', pore: soft }).extracted > 0.8, 'suction lifts soft filaments');
  assert.ok(hold(1, { tool: 'suction', pore: stiff }).extracted < 0.2, 'suction leaves hard plugs');
  const pricked = hold(0.6, { tool: 'needle' }); assert.ok(pricked.extracted <= INSTRUMENTS.needle.most); assert.ok(pricked.state.loosened > 0.6, 'a needle opens the pore');
  assert.ok(hold(1, { tool: 'needle' }).overshoot > 0.5, 'and bleeds early');
  assert.ok(thresholdOf(pore(), 'finger') > thresholdOf(pore(), 'extractor'), 'fingers need more force');
});
test('the pressure eases when the plug slips, which leaves time to let go', () => {
  const s = createSqueeze({ tool: 'extractor', pore: pore() }); while (!s.slipped) s.step(1 / 60); const at = s.force; for (let i = 0; i < 18; i++) s.step(1 / 60);
  assert.ok(s.force - at < 0.1, `${s.force - at}`); assert.equal(s.overshoot, 0);
});
test('an empty pore gives nothing', () => assert.equal(hold(1, { pore: pore({ kind: 'empty', plug: 0 }) }).extracted, 0));
test('the result hardly depends on the frame rate', () => {
  const a = hold(0.75, {}, [0, 0], 1 / 144), b = hold(0.75, {}, [0, 0], 1 / 30); assert.ok(Math.abs(a.force - b.force) < 0.06); assert.ok(Math.abs(a.extracted - b.extracted) < 0.2, `${a.extracted} ${b.extracted}`);
});
test('every number in an action stays between 0 and 1', () => {
  for (const tool of Object.keys(INSTRUMENTS)) for (let i = 0; i < 60; i++) for (const t of [0.1, 0.5, 0.9, 3]) {
    const p = poreTraits({ plug: [i / 60], oxid: [(i * 7 % 60) / 60], radiusMm: [0.06 + i / 300], depthMm: [0.4 + i / 60] }, 0), a = hold(t, { tool, pore: { ...p, seed: i } }, [i / 90 - 0.3, 0]);
    for (const f of ['force', 'overshoot', 'angle', 'extracted']) assert.ok(a[f] >= 0 && a[f] <= 1, `${tool} ${f} ${a[f]}`);
  }
});
test('most plugs on a nose come out with one well judged press', () => {
  let n = 0, clean = 0; const count = 400, table = { plug: [], oxid: [], radiusMm: [], depthMm: [] };
  for (let i = 0; i < count; i++) { table.plug.push(0.5 + 0.5 * ((i * 37) % 100) / 100); table.oxid.push(((i * 61) % 100) / 100); table.radiusMm.push(0.12 + 0.18 * ((i * 17) % 100) / 100); table.depthMm.push(0.4 + ((i * 29) % 100) / 100); }
  for (let i = 0; i < count; i++) { const a = goodPress({ pore: poreTraits(table, i) }); n++; if (a.extracted > 0.8 && a.overshoot < 0.35) clean++; }
  assert.ok(clean / n > 0.6 && clean / n < 0.97, `${clean}/${n}`);
});
test('tilt quality peaks at the lean of the pore', () => { assert.equal(tiltQuality([0.1, 0.1], [0.1, 0.1], 0.4), 1); assert.ok(tiltQuality([0.5, 0], [0, 0], 0.42) < 0.3); });
test('neighbours give less with distance and never everything', () => { const p = pore({ hard: 0.1, kind: 'filament' }); assert.ok(neighbourFlow(p, 'extractor', 1, 0.05) > neighbourFlow(p, 'extractor', 0.5, 0.2)); assert.ok(neighbourFlow(p, 'extractor', 1, 0) <= 0.6); assert.equal(neighbourFlow(p, 'extractor', 1, 0.5), 0); });
test('the first seven keys are the seven instruments', () => { assert.deepEqual(INSTRUMENT_KEYS, ['finger', 'extractor', 'needle', 'suction', 'warmTowel', 'antiseptic', 'coolTowel']); assert.ok(INSTRUMENT_KEYS.every(kindOf)); assert.equal(kindOf('isotretinoin'), null); });

test('the fast ray agrees with testing every triangle, and is fast', () => {
  const { geometry } = patch, surface = createSurface(geometry), mesh = new THREE.Mesh(geometry), slow = new THREE.Raycaster();
  const rays = []; for (let i = 0; i < 60; i++) { const yaw = -1.1 + (2.2 * i) / 59, eye = new THREE.Vector3(Math.sin(yaw) * 14, ((i * 7) % 11) - 5, Math.cos(yaw) * 14); rays.push([eye, new THREE.Vector3(((i * 13) % 17) / 3 - 2.8, ((i * 5) % 13) / 3 - 2, 0.8).sub(eye).normalize()]); }
  for (const [o, d] of rays) {
    slow.set(o, d); const a = slow.intersectObject(mesh)[0], b = surface.ray(o, d); assert.equal(!!b, !!a);
    if (a) { assert.ok(Math.abs(a.distance - b.distance) < 1e-3, `${a.distance} ${b.distance}`); assert.ok(a.uv.distanceTo(b.uv) < 1e-3); }
  }
  const t = performance.now(); for (let k = 0; k < 40; k++) for (const [o, d] of rays) surface.ray(o, d);
  assert.ok((performance.now() - t) / (40 * rays.length) < 0.1, 'a ray must cost well under 0.1 ms');
  const p = new THREE.Vector3(), n = new THREE.Vector3(), f = patch.frameAt(0.47, 0.44); assert.ok(surface.at(0.47, 0.44, p, n)); assert.ok(p.distanceTo(f.position) < 0.02); assert.ok(n.dot(f.normal) > 0.98);
});

test('rays meet swollen skin where it stands, and go back when it has healed', () => {
  const { geometry, frameAt } = patch, surface = createSurface(geometry), bump = (u, v) => 0.4 * Math.exp(-(((u - 0.6) ** 2 + (v - 0.43) ** 2) / 0.02 ** 2));
  const spot = (u, v, h) => { const f = frameAt(u, v); return f.position.clone().addScaledVector(f.normal, h); }, eye = spot(0.6, 0.43, 14), finish = (work) => { while (!work.next().done); };
  const error = (h) => { let worst = 0; for (const [u, v] of [[0.6, 0.43], [0.59, 0.435], [0.61, 0.425]]) { const at = spot(u, v, h(u, v)), r = surface.ray(eye, at.clone().sub(eye).normalize()); worst = Math.max(worst, r.point.distanceTo(at)); } return worst; };
  assert.ok(error(bump) > 0.05, 'without the lift the ray passes through the swelling');
  finish(surface.lift(bump)); assert.ok(error(bump) < 0.03, `${error(bump)}`);
  finish(surface.lift(() => 0)); assert.ok(error(() => 0) < 0.01);
});

function sweepTest(tool, hold, distance = 0, speed = 1) {
  const near = () => [0, 0.12].map((x,key) => ({ key, at:[x,0], soft:0, loose:0, pore:pore({kind:'filament',hard:0.12}) }));
  const m = createStroke({tool, at:[0,0], near});
  for (let i=0; i<hold*60; i++) m.step(1/60,[0,0]);
  if (distance) for (let i=1; i<=60*(distance/speed+0.25); i++) m.step(1/60,[Math.min(distance,i*speed/60),0]);
  return m.release();
}
test('a stationary loop raises plugs without removing them, sliding clears both', () => {
  const still = sweepTest('extractor',6);
  assert.equal(still.overshoot,0);
  assert.equal(still.worked.length,2);
  assert.ok(still.worked.every(p=>p.out>0 && p.extracted===0));
  const pulled = sweepTest('extractor',0.6,0.6);
  assert.deepEqual(pulled.worked.map(p=>p.extracted),[1,1]);
  assert.equal(pulled.overshoot,0);
  assert.ok(sweepTest('extractor',0.6,3,25).overshoot>0.35);
});
test('vacuum removes adjacent filaments, only prolonged pressure harms skin', () => {
  const vacuum = sweepTest('suction',6);
  assert.deepEqual(vacuum.worked.map(p=>p.extracted),[1,1]);
  assert.equal(vacuum.overshoot,0);
  for (const tool of ['extractor','suction']) assert.ok(sweepTest(tool,11).overshoot>0.35);
});
