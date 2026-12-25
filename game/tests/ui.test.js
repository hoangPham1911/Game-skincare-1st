import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createBus } from '../src/core/bus.js';
import { createGame } from '../src/core/game.js';
import * as sim from '../src/sim/index.js';
import { dict, missing, setLang, t, LANGS } from '../src/i18n/index.js';
import { calendarMode, canFinish, canGuess, canTreat, dayAt, nextPatient, rulerScale, useOf } from '../src/ui/logic.js';

const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]));
const uiDir = new URL('../src/ui/', import.meta.url);
const uiCode = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8') + readdirSync(uiDir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(f, uiDir), 'utf8')).join('\n');
const make = (seed = 2) => createGame({ sim, bus: createBus(), caseId: sim.cases[0].id, seed });

test('the calendar offers what the case allows', () => {
  const game = make(), m = () => game.model();
  assert.deepEqual([calendarMode(m()), canGuess(m()), canFinish(m()), canTreat(m())], ['live', true, false, true]);
  game.advance(2); assert.deepEqual([calendarMode(m()), canGuess(m()), canFinish(m()), canTreat(m())], ['live', false, true, true]);
  game.look(1); assert.deepEqual([calendarMode(m()), canTreat(m())], ['past', false]);
  game.look(2); assert.equal(calendarMode(m()), 'live');
  game.finish(); assert.deepEqual([calendarMode(m()), canFinish(m()), canTreat(m())], ['closed', false, false]);
  game.look(0); assert.equal(calendarMode(m()), 'closed');
});
test('a case that is over can be finished on the very first day', () => {
  const m = { ...make().model(), over: true };
  assert.equal(calendarMode(m), 'over'); assert.equal(canFinish(m), true); assert.equal(canTreat(m), false);
});
test('the ruler stays readable from one day to three years', () => {
  for (const width of [280, 370, 550, 700]) for (let last = 0; last <= 1100; last += 7) {
    const s = rulerScale(last, width);
    assert.ok(s.label * s.px >= 28, `numbers collide at ${last} days, ${width} px`); assert.ok(s.mark * s.px >= 3.9, `marks collide at ${last} days, ${width} px`);
    assert.equal(s.label % s.mark, 0, 'a number needs a mark'); assert.ok(s.span / s.mark <= width / 3.9);
  }
});
test('every day can be reached with the pointer, and no day that has not happened', () => {
  for (const last of [1, 9, 60, 250]) { const { px } = rulerScale(last, 600); for (let d = 0; d <= last; d++) assert.equal(dayAt(d * px, 600, last), d); }
  assert.equal(dayAt(599, 600, 3), 3); assert.equal(dayAt(-20, 600, 3), 0);
});
test('play again brings another person', () => {
  const game = make(), first = game.model();
  for (let i = 0; i < 30; i++) { const next = nextPatient(sim, first); assert.ok(sim.cases.some((c) => c.id === next.caseId)); assert.notEqual(sim.patientNote(next.caseId, { seed: next.seed }).nameKey, first.note.nameKey); }
});
test('every item has a picture and a known use', () => {
  for (const p of sim.products) { assert.ok(p.id === 'referHospital' || existsSync(new URL(`../public/products/${p.id}.webp`, import.meta.url)), `${p.id} has no picture`); assert.ok(['skin', 'give', 'light', 'refer'].includes(useOf(p))); }
});
test('missing text is reported once and shows its key', () => {
  const warn = console.warn; let count = 0; console.warn = () => { count++; };
  try { assert.equal(t('ui.noSuchText'), 'ui.noSuchText'); t('ui.noSuchText'); } finally { console.warn = warn; }
  assert.equal(count, 1); assert.ok(missing.has('vi ui.noSuchText')); missing.clear();
});
test('each text of the interface is used, and each text it uses exists', () => {
  const known = flat(dict.vi.ui, 'ui.').map(([k]) => k), used = new Set();
  // t(`ui.end.${k}`) uses the whole group ui.end.
  const calls = [...uiCode.matchAll(/ui(?:\.\w+)*(?:\.\$\{)?/g)].map((m) => m[0]).filter((s) => s.startsWith('ui.'));
  for (const c of calls) { const hits = known.filter((k) => (c.endsWith('.${') ? k.startsWith(c.slice(0, -2)) : k === c)); assert.ok(hits.length, `${c} is not in ui.json`); for (const k of hits) used.add(k); }
  assert.deepEqual(known.filter((k) => !used.has(k)), [], 'texts nobody shows');
});
test('all texts the interface builds from ids exist in both languages', () => {
  missing.clear(); const warn = console.warn; console.warn = () => {};
  try {
    for (const lang of LANGS) {
      setLang(lang);
      for (const p of sim.products) { t(`sim.products.${p.id}.name`); for (const a of p.allergens) t(`sim.allergens.${a}`); }
      for (const c of sim.conditions) t(`sim.conditions.${c.id}`);
      for (const c of sim.cases) for (let seed = 1; seed <= 6; seed++) { const n = sim.patientNote(c.id, { seed }); t(n.nameKey); for (const k of [...n.items, ...n.says]) t(k); for (const a of n.allergies) t(`sim.allergens.${a}`); }
    }
    assert.deepEqual([...missing], []);
  } finally { console.warn = warn; setLang('vi'); }
});
test('no text on screen gives a dose or tells the player what to do with an item', () => {
  const bad = /\d\s?(mg|ml|g|%)(?![\p{L}])|liều|\bdos(e|age)\b|ngày (hai|ba) lần|(twice|times) (a|per) day|nên (dùng|bôi|uống)|you should|apply (a|to)|chỉ định|indicated/iu;
  for (const lang of LANGS) for (const [k, s] of [...flat(dict[lang].ui, 'ui.'), ...flat(dict[lang].sim.products ?? {}, 'sim.products.')]) assert.ok(!bad.test(s), `${lang} ${k}: ${s}`);
});
test('the English texts hold no Vietnamese letters', () => {
  for (const [k, s] of flat(dict.en.ui, 'ui.')) assert.ok(!/[^\x00-\x7f]/.test(s.replace(/[’“”]/g, '')), `${k}: ${s}`);
});
test('printed texts avoid the one Vietnamese letter that Bahnschrift lacks', () => {
  for (const [k, s] of [...flat(dict.vi.ui, 'ui.'), ...flat(dict.vi.sim.products ?? {}, 'sim.products.')]) assert.ok(!/[ỷỶ]/.test(s.normalize('NFC')), `${k}: ${s}`);
});
