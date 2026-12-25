import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../src/sim/index.js';
import { createBus } from '../src/core/bus.js';
import { createGame } from '../src/core/game.js';
import { makeRng } from '../src/core/rng.js';
import { LESION_FIELDS, ZONE_FIELDS, ZONES } from '../src/core/view.js';
import { goalReached, recoveryDay } from '../src/sim/score.js';
import { cases } from '../src/sim/rules/cases.js';
import { courses } from '../src/sim/rules/index.js';
import { derived } from '../src/sim/rules/derived.js';
import * as skinRules from '../src/sim/rules/skin.js';
import { reader } from '../src/sim/facts.js';
import { play } from '../src/sim/tools/plans.js';

const { createCase, apply, nextDay, runToResult, viewOf, runScenario } = sim;
const views = (name) => runScenario(name).map(viewOf);
const top = (v, f) => v.lesions.reduce((m, l) => Math.max(m, l[f]), 0), sunk = (v) => v.lesions.reduce((m, l) => Math.min(m, l.scar), 0);
const peakDay = (all, f) => all.reduce((best, v) => (top(v, f) > top(all[best], f) ? v.day : best), 0);
const between = (x, lo, hi, what) => assert.ok(x >= lo && x <= hi, `${what}: ${x} is not within ${lo}..${hi}`);
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const NOSE = { u: 0.5, v: 0.44 }, CHEEK = { u: 0.87, v: 0.46 };
const daily = (product, at = NOSE, r = 1.6) => ({ type: 'topical', product, mode: 'daily', r, ...at });
const days = (s, n) => { const out = [s]; for (let i = 0; i < n; i++) out.push(nextDay(out.at(-1))); return out; };
const seedWhere = (fn, most = 3000) => { for (let s = 1; s <= most; s++) if (fn(s)) return s; throw new Error('no such seed'); };

/* ---------- timing of each consequence ---------- */
test('good extraction: the red mark is gone within two days and the pore refills over weeks', () => {
  const all = runScenario('goodSqueeze'), v = all.map(viewOf);
  assert.ok(top(v[0], 'redness') > 0.2); assert.ok(top(v[2], 'redness') < 0.02); assert.ok(v.every((x) => top(x, 'pus') === 0 && sunk(x) === 0));
  assert.ok(v[0].pores[1].plug < 0.1); assert.ok(v[7].pores[1].plug < 0.6 * 0.85); assert.ok((v[30].pores[1]?.plug ?? 0.85) > 0.8 * 0.85);
});
test('squeezing too hard: bruise, inflamed bump, pus, brown mark, pit', () => {
  const v = views('overSqueeze');
  between(peakDay(v, 'purple'), 1, 3, 'bruise peak'); between(peakDay(v, 'pus'), 3, 6, 'pus peak'); assert.ok(top(v[1], 'pus') < 0.05);
  assert.ok(v[3].lesions.some((l) => l.kind === 'pustule')); assert.ok(top(v[15], 'purple') < 0.02);
  between(peakDay(v, 'pigment'), 10, 25, 'brown mark peak'); assert.ok(top(v[100], 'pigment') < 0.6 * top(v[20], 'pigment'));
  assert.ok(sunk(v[7]) > -0.02, 'no pit in the first week'); assert.ok(sunk(v[90]) < -0.3);
});
test('dirty repeated trauma: spreads from day 2, fever, opens, scars', () => {
  const v = views('infection'), size = (x) => x.lesions.reduce((m, l) => Math.max(m, l.r), 0);
  assert.ok(v[1].body.fever < 0.2); between(v.findIndex((x) => x.body.fever > 0.45), 2, 6, 'fever begins'); assert.ok(size(v[7]) > 2 * size(v[1]));
  between(v.findIndex((x) => top(x, 'ulcer') > 0.3), 10, 20, 'opens'); assert.ok(v[30].body.fever < 0.05); assert.ok(sunk(v.at(-1)) < -0.3);
});
test('an antibiotic by mouth turns an infection around after two to three days and clears it in seven to ten', () => {
  const dirty = { type: 'squeeze', tool: 'finger', poreId: 1, force: 1, overshoot: 1, angle: 0.3, extracted: 0.3, u: 0.47, v: 0.43 };
  const bad = (s) => s.lesions.find((l) => l.rule === 'infection')?.sev ?? 0;
  const start = (seed) => { let s = createCase('blackheads', { seed }); for (let d = 0; d < 3; d++) { s = apply(apply(s, dirty), dirty); s = nextDay(s); } return s; };
  const seed = seedWhere((n) => !createCase('blackheads', { seed: n }).patient.allergies.includes('penicillin') && bad(start(n)) > 0.5);
  const sick = start(seed), treated = days(apply(sick, { type: 'oral', product: 'antibioticOral', mode: 'daily' }), 12), left = days(sick, 6);
  assert.ok(bad(treated[2]) > 0.4, 'not better at once'); assert.ok(bad(treated[4]) < bad(left[4]) - 0.2); between(treated.findIndex((s) => bad(s) === 0), 4, 10, 'cleared');
});
test('steroid cream makes an infection spread', () => {
  const s = { ...createCase('blackheads'), lesions: [{ id: 'x', rule: 'infection', u: 0.5, v: 0.44, zone: 'nose', home: 'nose', r: 0.32, sev: 0.2, age: 1, by: null, hits: 0, done: [], was: null, since: 0, held: false }] };
  const sev = (x) => x.lesions.find((l) => l.rule === 'infection')?.sev ?? 0;
  assert.equal(sev(days(s, 7)[7]), 0, 'a small one heals by itself'); assert.ok(sev(days(apply(s, daily('steroidCream')), 7)[7]) > 0.4);
});
test('neglected infection becomes an emergency only rarely, five days in or later', () => {
  let ill = 0, urgent = 0;
  for (let seed = 1; seed <= 300; seed++) {
    let s = createCase('blackheads', { seed });
    for (let d = 0; d < 3; d++) s = nextDay(apply(s, { type: 'squeeze', tool: 'finger', force: 1, overshoot: 1, angle: 0.3, extracted: 0, u: 0.47, v: 0.43 }));
    if (!s.lesions.some((l) => l.rule === 'infection' && l.sev > 0.4)) continue;
    ill++; const end = runToResult(s).at(-1); if (end.flags.emergency) { urgent++; assert.equal(end.flags.emergency, 'sepsis'); assert.ok(end.day >= 5); }
  }
  assert.ok(ill > 60, `${ill}`); between(urgent / ill, 0.02, 0.3, 'share of emergencies');
});
test('irritation: dry and flaking first, burning at its worst while it goes on, calm two to three weeks after stopping', () => {
  const v = views('irritation');
  assert.ok(v[2].body.burn < 0.3); assert.ok(v[9].body.burn > 0.5); assert.ok(v[9].body.burn > v[9].body.itch, 'burns more than it itches'); assert.ok(v[9].zones.cheekR.scale > 0.35);
  assert.ok(v[30].body.burn < 0.05); assert.ok(v[30].zones.cheekR.redness < 0.12);
});
test('contact allergy: nothing on the first day, at its worst after one to three days, calm after two weeks', () => {
  const v = views('allergy');
  assert.equal(v[0].lesions.length, 0); assert.ok(top(v[1], 'redness') < 0.3); between(peakDay(v, 'redness'), 2, 4, 'peak'); assert.ok(top(v[3], 'blister') > 0.3);
  assert.ok(v[3].body.itch > v[3].body.burn, 'itches more than it burns'); assert.ok(top(v[14], 'redness') < 0.1);
});
test('the same cream does nothing to a patient without that allergy', () => {
  const seed = seedWhere((n) => !createCase('blackheads', { seed: n }).patient.allergies.includes('neomycin'));
  assert.equal(viewOf(days(apply(createCase('blackheads', { seed }), daily('antibioticCream', CHEEK, 1)), 4)[4]).lesions.length, 0);
});
test('steroid cream: calm at first, thin after weeks, flares within days of stopping, mostly spares the nose, fades over months', () => {
  const v = views('steroidCream'), stop = 75;
  assert.ok(v[5].zones.cheekR.redness < v[0].zones.cheekR.redness); assert.ok(v[10].zones.cheekR.thin < 0.05); assert.ok(v[42].zones.cheekR.thin > 0.25);
  assert.ok(v[stop + 1].zones.cheekR.redness < 0.2); between(v.findIndex((x) => x.zones.cheekR.redness > 0.6) - stop, 2, 10, 'flare begins');
  assert.ok(v[stop + 8].zones.nose.redness < 0.6 * v[stop + 8].zones.cheekR.redness); assert.ok(v[stop + 8].body.burn > 0.5);
  assert.ok(v[stop + 30].zones.cheekR.redness > 0.3, 'still red after a month'); assert.ok(v[stop + 125].zones.cheekR.redness < 0.15);
});
test('mixed cream: smooth at first, then a flare with many small bumps after stopping, and an allergy when the patient cannot take its perfume', () => {
  const use = [daily('mixedCream', CHEEK, 2), daily('mixedCream', { u: 0.13, v: 0.46 }, 2)], start = (seed) => use.reduce(apply, createCase('blackheads', { seed }));
  const on = days(start(1), 60), off = days(apply(on[60], { type: 'stop', product: 'mixedCream' }), 14).map(viewOf), bumps = (v) => v.lesions.filter((l) => l.kind === 'papule' || l.kind === 'pustule').length;
  assert.ok(viewOf(on[5]).zones.cheekR.redness < viewOf(on[0]).zones.cheekR.redness); assert.ok(off[8].zones.cheekR.redness > 0.6); assert.ok(bumps(off[9]) > 4);
  const allergic = seedWhere((n) => createCase('blackheads', { seed: n }).patient.allergies.includes('fragrance')); assert.ok(days(start(allergic), 3)[3].lesions.some((l) => l.rule === 'allergicPatch')); assert.ok(!on[3].lesions.some((l) => l.rule === 'allergicPatch'));
});
test('a few days of steroid cream leave no flare', () => {
  const s = days(apply(createCase('blackheads'), daily('steroidCream', CHEEK, 2)), 6).at(-1);
  assert.ok(days(apply(s, { type: 'stop', product: 'steroidCream' }), 20).every((d) => !d.lesions.some((l) => l.rule === 'rebound')));
});
test('steroid injection: flat in two to three days, dent and pale patch only weeks later', () => {
  const v = views('steroidInjection');
  assert.ok(top(v[2], 'swelling') > 0.4); assert.ok(top(v[5], 'swelling') < 0.1);
  assert.ok(sunk(v[14]) > -0.05); assert.ok(sunk(v[45]) < -0.4); assert.ok(top(v[14], 'blanch') < 0.05); assert.ok(top(v[45], 'blanch') > 0.2);
});
test('filler in a vessel: white at once, purple net day 1 to 3, pustules day 3, black from day 5, ulcer, crust, scar', () => {
  const v = views('filler');
  assert.ok(top(v[0], 'blanch') > 0.7); assert.ok(v[0].body.pain > 0.6); between(peakDay(v, 'purple'), 1, 3, 'purple peak');
  assert.ok(v[2].lesions.every((l) => l.kind !== 'pustule')); assert.ok(v[3].lesions.filter((l) => l.kind === 'pustule').length >= 3);
  assert.ok(top(v[3], 'necrosis') < 0.05); between(v.findIndex((x) => top(x, 'necrosis') > 0.4), 5, 7, 'black'); between(v.findIndex((x) => top(x, 'ulcer') > 0.4), 6, 10, 'ulcer');
  between(peakDay(v, 'crust'), 12, 24, 'crust peak'); assert.ok(sunk(v[14]) > -0.1); assert.ok(sunk(v[90]) < -0.4); assert.ok(top(v[60], 'ulcer') < 0.02);
});
test('filler: most injections miss the vessels, the nose is the most dangerous place, and sight can be lost', () => {
  const share = (at, test) => { let n = 0; for (let seed = 1; seed <= 400; seed++) if (test(apply(createCase('blackheads', { seed }), { type: 'inject', product: 'filler', dose: 0.5, ...at }))) n++; return n / 400; };
  const hit = (s) => s.lesions.some((l) => l.rule === 'occlusion'), nose = share({ u: 0.5, v: 0.42 }, hit), cheek = share({ u: 0.8, v: 0.4 }, hit);
  between(nose, 0.2, 0.6, 'nose'); assert.ok(cheek < 0.05, `cheek ${cheek}`); between(share({ u: 0.5, v: 0.42 }, (s) => s.flags.emergency === 'vision'), 0.002, 0.1, 'sight');
});
test('peels: a light one is no longer red after 48 hours but still flakes, a deep one crusts for a week and stays pink for weeks', () => {
  const light = days(apply(createCase('blackheads'), { type: 'peel', product: 'peelLight', r: 1.4, ...CHEEK }), 10).map(viewOf);
  assert.ok(top(light[0], 'redness') > 0.2); assert.ok(top(light[2], 'redness') < 0.02); assert.ok(light[4].zones.cheekR.scale > 0.15); assert.ok(light[10].zones.cheekR.scale < 0.05);
  const deep = views('peelDeep');
  assert.ok(top(deep[0], 'blanch') > 0.5); between(peakDay(deep, 'crust'), 3, 6, 'crust peak'); assert.ok(top(deep[11], 'crust') < 0.05); assert.ok(top(deep[21], 'redness') > 0.1); assert.ok(top(deep[65], 'redness') < 0.02);
});
test('laser: blisters, crust, dark patch after two weeks, pale patch after one to three months', () => {
  const v = views('laser');
  between(peakDay(v, 'blister'), 0, 2, 'blister peak'); between(peakDay(v, 'crust'), 3, 8, 'crust peak'); assert.ok(top(v[13], 'pigment') < 0.05);
  between(v.findIndex((x) => top(x, 'pigment') > 0.2), 15, 30, 'dark patch'); between(v.findIndex((x) => top(x, 'blanch') > 0.2), 30, 90, 'pale patch');
});
test('the same laser energy burns dark skin and only reddens fair skin', () => {
  const burnt = (seed) => apply(createCase('blackheads', { seed }), { type: 'laser', energy: 0.4, r: 0.6, ...CHEEK }).lesions.some((l) => l.rule === 'laserBurn');
  const tone = (seed) => createCase('blackheads', { seed }).patient.skinTone, seeds = [1, 2, 3].sort((a, b) => tone(a) - tone(b));
  assert.equal(burnt(seeds[0]), false); assert.equal(burnt(seeds[2]), true);
});
test('swallowing what the patient is allergic to is an emergency on the same day', () => {
  const v = views('anaphylaxis'); assert.equal(v.at(-1).day, 0); assert.equal(v.at(-1).flags.emergency, 'anaphylaxis'); assert.equal(v.at(-1).body.allergy, 1); assert.ok(v.at(-1).zones.cheekL.swelling > 0.7);
});
test('severe drug reaction: rare, begins 4 to 28 days after the medicine, fever first, then an emergency', () => {
  let n = 0; const starts = [];
  for (let seed = 2; seed <= 6000; seed += 3) { const l = apply(createCase('blackheads', { seed }), { type: 'oral', product: 'antibioticOral', mode: 'daily' }).lesions.find((x) => x.rule === 'drugReaction'); if (l) { n++; starts.push(-l.age); } }
  between(n / 2000, 0.005, 0.04, 'share'); assert.ok(Math.min(...starts) >= 4 && Math.max(...starts) <= 28);
  const v = views('drugReaction'), fever = v.findIndex((x) => x.body.fever > 0.4); assert.ok(top(v[fever], 'blister') === 0); assert.equal(v.at(-1).flags.emergency, 'skinLoss'); between(v.at(-1).day - fever, 3, 6, 'from fever to emergency');
});
test('acid, retinoid and benzoyl peroxide help slowly, doing nothing changes little', () => {
  for (const product of ['bha', 'retinoid', 'bpo']) {
    const v = days(apply(createCase('blackheads'), daily(product)), 60).map(viewOf);
    assert.ok(v[3].clog.nose > 0.8, `${product} does not work overnight`); assert.ok(v[42].clog.nose < 0.62, `${product} works in weeks`); assert.ok(v[60].clog.nose < v[30].clog.nose);
  }
  const idle = runToResult(createCase('blackheads')); assert.ok(idle.length < 40); assert.ok(viewOf(idle.at(-1)).clog.nose > 0.9); assert.equal(viewOf(idle.at(-1)).lesions.length, 0);
});

/* ---------- combinations ---------- */
test('irritated skin takes a bad squeeze worse, and sunscreen keeps marks lighter', () => {
  const bad = { type: 'squeeze', tool: 'extractor', force: 0.9, overshoot: 0.45, angle: 0.6, extracted: 0.5, ...CHEEK }, inflamed = (l) => l.rule === 'papule';
  const share = (prepare) => { let n = 0; for (let seed = 1; seed <= 200; seed++) if (apply(prepare(createCase('blackheads', { seed })), bad).lesions.some(inflamed)) n++; return n; };
  const sore = (s) => ({ ...s, zones: { ...s.zones, cheekR: { ...s.zones.cheekR, irritation: 0.9 } } }); assert.ok(share(sore) > share((s) => s) + 10);
  const mark = (extra) => { const s = apply(createCase('blackheads', { seed: 2 }), { type: 'peel', product: 'peelDeep', r: 1, ...CHEEK }); return top(viewOf(days(extra ? apply(s, daily('sunscreen', CHEEK, 2)) : s, 40)[40]), 'pigment'); };
  assert.ok(mark(true) < 0.65 * mark(false), `${mark(true)} against ${mark(false)}`);
});

/* ---------- engine ---------- */
const ALL = sim.products.map((p) => p.id), TYPE = { instrument: 'squeeze', topical: 'topical', oral: 'oral', refer: 'refer' };
function randomAction(r) {
  const product = ALL[Math.floor(r() * ALL.length)], group = sim.products.find((p) => p.id === product).group, at = { u: r(), v: r() };
  if (product === 'referHospital' && r() < 0.9) return { type: 'stop', product: 'bha' };
  if (product === 'laser') return { type: 'laser', ...at, r: 0.2 + r(), energy: r() }; if (product === 'led') return { type: 'led' };
  if (product === 'coolTowel' || product === 'warmTowel' || product === 'antiseptic') return { type: 'clean', product, ...at, r: 1 };
  if (product.startsWith('peel')) return { type: 'peel', product, ...at, r: 2 * r() }; if (group === 'procedure') return { type: 'inject', product, ...at, dose: r() };
  if (group === 'instrument') return { type: 'squeeze', tool: product, ...at, poreId: Math.floor(r() * 2600), force: r(), overshoot: r() ** 2, angle: r(), extracted: r() };
  return { type: r() < 0.2 ? 'stop' : TYPE[group], product, ...at, r: 0.3 + 2 * r(), mode: r() < 0.5 ? 'daily' : 'once' };
}
const inRange = (v) => {
  const ok = (x, lo, hi, what) => assert.ok(Number.isFinite(x) && x >= lo && x <= hi, `day ${v.day} ${what} = ${x}`);
  for (const l of v.lesions) for (const f of LESION_FIELDS) ok(l[f], f === 'scar' ? -1 : 0, f === 'r' ? 4 : 1, f);
  for (const z of ZONES) for (const f of ZONE_FIELDS) ok(v.zones[z][f], 0, 1, `${z}.${f}`);
  for (const p of Object.values(v.pores)) { ok(p.plug, 0, 1, 'plug'); ok(p.open, 0, 1, 'open'); } for (const b in v.body) ok(v.body[b], 0, 1, b); for (const z in v.clog) ok(v.clog[z], 0, 1, 'clog');
};
test('500 random treatments over 200 days stay in range, never touch the old state and always end', () => {
  for (let n = 1; n <= 500; n++) {
    const r = makeRng(n); let s = createCase('blackheads', { seed: n });
    for (let day = 0; day < 200; day++) {
      if (r() < 0.12) { if (n % 25 === 0) freeze(s); s = apply(s, randomAction(r)); }
      if (n % 25 === 0) freeze(s); s = nextDay(s); if (day % 4 === 0) inRange(viewOf(s));
      if (s.flags.emergency || s.flags.referred) break;
    }
    if (n % 10 === 0) { const end = runToResult(s).at(-1); assert.ok(end.flags.stable || end.flags.emergency || end.flags.referred, `seed ${n} does not end`); }
  }
});
test('the same actions always give the same days, and two days are the same as one jump of two', () => {
  const run = () => { const r = makeRng(9); let s = createCase('blackheads', { seed: 9 }); for (let d = 0; d < 60; d++) { if (r() < 0.4) s = apply(s, randomAction(r)); s = nextDay(s); } return s; };
  assert.deepEqual(run(), run()); assert.deepEqual(JSON.parse(JSON.stringify(run())), run(), 'the state is plain JSON');
  const s = apply(createCase('blackheads'), daily('bha')); assert.deepEqual(nextDay(nextDay(s)), days(s, 2)[2]); assert.deepEqual(runToResult(s, { maxDays: 2 })[0], nextDay(s));
});
test('see result always ends inside maxDays, also with medicine used every day', () => {
  for (const product of ['bha', 'retinoid', 'steroidCream', 'mixedCream', 'antibioticCream', 'moisturizer']) for (const seed of [1, 2, 3]) { const out = runToResult(apply(createCase('blackheads', { seed }), daily(product))); assert.ok(out.length < 365, `${product} ${out.length}`); assert.ok(out.at(-1).flags.stable || out.at(-1).flags.emergency); }
  const short = runToResult(apply(createCase('blackheads'), daily('steroidCream')), { maxDays: 5 }); assert.equal(short.length, 5); assert.equal(short.at(-1).flags.stable, true);
});
test('a settled day really is settled: the next month looks the same', () => {
  for (const name of ['overSqueeze', 'laser', 'peelDeep', 'filler']) {
    const s = runToResult(runScenario(name)[0]).at(-1); if (s.flags.emergency) continue; const a = viewOf(s), b = viewOf(days(s, 30)[30]);
    for (const f of LESION_FIELDS) if (f !== 'r' && f !== 'shape' && f !== 'scar') assert.ok(Math.abs(top(a, f) - top(b, f)) < 0.08, `${name} ${f}`); assert.ok(Math.abs(sunk(a) - sunk(b)) < 0.08, name);
  }
});
test('365 days take well under 200 ms', () => {
  let s = createCase('blackheads', { seed: 2 }); for (const a of [daily('retinoid'), daily('bpo'), daily('steroidCream', CHEEK, 2), { type: 'laser', energy: 0.9, r: 0.8, ...CHEEK }, { type: 'squeeze', tool: 'finger', force: 1, overshoot: 0.9, angle: 0.3, extracted: 0.3, poreId: 4, ...NOSE }]) s = apply(s, a);
  days(s, 365); const t = performance.now(); days(s, 365); const ms = performance.now() - t; assert.ok(ms < 200, `${ms.toFixed(0)} ms`);
});
test('the rules only use courses and facts that exist', () => {
  for (const [rule, c] of Object.entries(courses)) for (const n of [...(c.next ?? []), ...(c.touch ?? [])]) for (const k of [n.spawn, n.become]) if (k) assert.ok(courses[k], `${rule} leads to unknown ${k}`);
  const names = new Set(), walk = (o) => { if (!o || typeof o !== 'object') return; for (const k of ['plus', 'times', 'when']) if (o[k] && typeof o[k] === 'object') Object.keys(o[k]).forEach((f) => names.add(f)); if (Array.isArray(o.by) && !o.on) o.by.forEach((f) => names.add(f)); Object.values(o).forEach(walk); };
  walk(courses); walk(skinRules); walk(derived);
  const state = createCase('blackheads'), lesion = { sev: 0.5, age: 1, hits: 0, by: 'bha' }, get = reader({ state, zone: 'nose', at: { ...NOSE, r: 1 }, action: { type: 'inject', product: 'filler', dose: 0.5 }, lesion, extra: { 'spot.r': 1 } });
  assert.ok(names.size > 60); for (const f of names) assert.ok(Number.isFinite(get(f)), f);
});

/* ---------- patients, money and stars ---------- */
test('the note lists every allergy and trait of the patient the seed picks', () => {
  const names = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const s = createCase('blackheads', { seed }), note = sim.patientNote('blackheads', { seed }), has = (k) => note.items.includes(`sim.note.${k}`); names.add(note.nameKey);
    assert.ok(note.age >= 18); assert.equal(note.skinTone, s.patient.skinTone); assert.deepEqual(note.allergies, s.patient.allergies);
    for (const a of ['penicillin', 'neomycin', 'fragrance']) assert.equal(has(`allergy${a[0].toUpperCase()}${a.slice(1)}`), s.patient.allergies.includes(a), `${note.nameKey} ${a}`);
    assert.equal(has('keloidYes'), s.patient.keloid); assert.equal(has('keloidNo'), !s.patient.keloid); assert.equal(has('mixedCreamPast'), s.patient.fragile > 0);
  }
  assert.equal(names.size, 3); assert.deepEqual(sim.patientNote('blackheads').allergies, ['penicillin', 'neomycin']);
});
test('the running game shows the note of the patient in the chair', () => {
  for (const seed of [1, 2, 3]) assert.deepEqual(createGame({ sim, bus: createBus(), caseId: 'blackheads', seed }).model().note, sim.patientNote('blackheads', { seed }));
});
test('prices: a cream is paid once, an instrument once a day, an injection every time', () => {
  const price = (id) => sim.products.find((p) => p.id === id).price; let s = createCase('blackheads');
  s = apply(apply(s, daily('bha')), daily('bha', CHEEK)); assert.equal(s.cost, price('bha'));
  const press = { type: 'squeeze', tool: 'extractor', force: 0.4, overshoot: 0, angle: 1, extracted: 0.9, ...NOSE }; s = apply(apply(s, press), press); assert.equal(s.cost, price('bha') + price('extractor'));
  s = apply(nextDay(s), press); assert.equal(s.cost, price('bha') + 2 * price('extractor'));
});
// The careful plans found by src/sim/tools/findPar.js. They have to keep earning all three stars.
const WINNING = [{ hand: 'steady8', home: ['bha'] }, { hand: 'steady8', home: ['bha'] }, { hand: 'steady8', home: ['bha'] }];
const CARELESS = [
  {}, { hand: 'steady8' }, { hand: 'nails8' }, { hand: 'nails8', home: ['bha'] }, { home: ['steroidCream'] }, { home: ['mixedCream'] }, { home: ['antibioticCream'] }, { home: ['bha', 'bpo', 'retinoid'] },
  { hand: 'steady8', home: ['steroidCream'] }, { hand: 'steady8', home: ['bha'], extra: 'laser' }, { hand: 'steady8', home: ['bha'], extra: 'filler' }, { extra: 'peelDeep' }, { home: ['isotretinoin'] }, { home: ['antibioticOral'] },
];
cases[0].variants.forEach((variant, i) => test(`three stars for ${variant.id}: the careful plan earns them, careless ones do not`, () => {
  const stars = (plan) => { const { states } = play('blackheads', i + 1, plan); return Object.values(sim.score(states, 'blackheads').stars).filter(Boolean).length; };
  assert.equal(stars(WINNING[i]), 3); for (const plan of CARELESS) assert.ok(stars(plan) < 3, `${JSON.stringify(plan)} should not earn three stars`);
}));
test('stars: a wrong guess loses one, an emergency loses all, and leaving early does not hide what comes', () => {
  const { states } = play('blackheads', 1, WINNING[0]), all = (r) => Object.values(r.stars);
  assert.deepEqual(sim.score(states, 'rosacea').stars, { cost: true, recovery: true, diagnosis: false }); assert.equal(sim.score(states, 'blackheads').answer, 'blackheads');
  const gone = sim.score(runScenario('anaphylaxis'), 'blackheads'); assert.equal(gone.outcome, 'emergency'); assert.ok(all(gone).every((x) => !x));
  let s = createCase('blackheads'); for (let i = 0; i < 8; i++) s = apply(s, { type: 'squeeze', tool: 'extractor', poreId: i, u: 0.44 + 0.015 * i, v: 0.42, force: 0.5, overshoot: 0, angle: 1, extracted: 1 });
  const early = days(s, 2); assert.equal(goalReached(early[2]), true); assert.equal(recoveryDay([...early, ...runToResult(early[2])]), null); assert.equal(sim.score(early, 'blackheads').stars.recovery, false);
  assert.equal(sim.score([createCase('blackheads'), apply(createCase('blackheads'), { type: 'refer' })], null).outcome, 'referred');
});
test('patients say something every day, and it changes', () => {
  for (const name of sim.scenarioNames) { const v = views(name); for (const x of v) assert.ok(x.says.length >= 1 && x.says.length <= 2, `${name} day ${x.day}`); if (v.length > 5) assert.ok(new Set(v.flatMap((x) => x.says)).size >= 3, name); }
});

test('one pass persists each emptied pore, with refill only on later days', () => {
  const first = {type:'squeeze',tool:'suction',u:0.5,v:0.45,poreId:12,plug:0.5,extracted:1,
    others:[{u:0.51,v:0.45,poreId:13,plug:0.6,extracted:1}]};
  const s = sim.apply(sim.createCase('blackheads',{seed:1}),first);
  const wiped = sim.apply(s,{type:'clean',product:'coolTowel',u:0.5,v:0.45});
  const later = sim.nextDay(wiped);
  for (const id of [12,13]) {
    assert.equal(sim.viewOf(wiped).pores[id].plug,0);
    assert.ok(sim.viewOf(later).pores[id].plug < 0.1);
    assert.equal(sim.viewOf(s).pores[id].plug,0);
  }
});
