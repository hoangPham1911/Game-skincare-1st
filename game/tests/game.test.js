import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../src/core/bus.js';
import { createGame } from '../src/core/game.js';
import * as sim from '../src/sim/index.js';

const make = () => { const bus = createBus(); return { bus, game: createGame({ sim, bus, caseId: sim.cases[0].id, seed: 5 }) }; };
const hurt = { type: 'squeeze', tool: 'extractor', u: 0.47, v: 0.45, poreId: 3, force: 1, overshoot: 0.8, angle: 0.4, extracted: 0.3 };

test('next day moves exactly one day', () => { const { game } = make(); game.advance(1); assert.equal(game.model().day, 1); });
test('one week equals seven single days', () => {
  const a = make(), b = make(); a.game.act(hurt); b.game.act(hurt); a.bus.emit('day:week'); for (let i = 0; i < 7; i++) b.bus.emit('day:next');
  assert.deepEqual(a.game.history(), b.game.history());
});
test('see result keeps every skipped day and ends stable or in an emergency', () => {
  const { bus, game } = make(); game.act(hurt); bus.emit('day:result'); const h = game.history(), f = h.at(-1).flags;
  assert.ok(f.stable || f.emergency, 'must stop on a settled day'); assert.deepEqual(h.map((s) => s.day), h.map((_, i) => i));
  game.look(1); assert.equal(game.model().day, 1); assert.equal(game.model().isLatest, false);
});
test('see result matches pressing next day', () => {
  const a = make(), b = make(); a.game.act(hurt); b.game.act(hurt); const n = a.game.toResult(); b.game.advance(n);
  assert.deepEqual(a.game.history().at(-1), b.game.history().at(-1));
});
test('treating midway changes later days, and old days stay untouched', () => {
  const a = make(), b = make(); for (const x of [a, b]) { x.game.act(hurt); x.game.advance(3); }
  const old = structuredClone(b.game.history().slice(0, 3)); b.game.act({ ...hurt, u: 0.55 }); a.game.advance(3); b.game.advance(3);
  assert.notDeepEqual(a.game.history().at(-1), b.game.history().at(-1)); assert.deepEqual(b.game.history().slice(0, 3), old);
  b.game.look(0); assert.equal(b.game.act(hurt), false, 'cannot treat a past day');
});
test('the guess is locked after the first day', () => {
  const { game } = make(); assert.equal(game.guess(sim.conditions[0].id), true); game.advance(1); assert.equal(game.guess('other'), false); assert.equal(game.model().diagnosis, sim.conditions[0].id);
});
