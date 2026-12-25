import test from 'node:test';
import assert from 'node:assert/strict';
import { createPacer, STEPS } from '../src/render/pacer.js';

// A machine that needs `cost` ms for the full size and proportionally less for a smaller one.
const run = (pacer, cost, seconds) => { let changes = 0, late = 0, n = 0; for (let t = 0; t < seconds;) { const gpu = cost * pacer.scale ** 2, gap = Math.ceil(gpu / 16.7 + 0.02) * 16.7; if (pacer.feed(gap, gpu)) changes++; t += gap / 1000; n++; if (gap > 25) late++; } return { changes, late: late / n }; };
test('a fast machine always draws the full size', () => { const p = createPacer(); assert.equal(run(p, 9, 300).changes, 0); assert.equal(p.scale, 1); });
test('a slow machine soon draws smaller and becomes smooth', () => { const p = createPacer(); run(p, 22, 4); assert.ok(p.scale < 1 && p.scale > STEPS.at(-1)); assert.equal(run(p, 22, 10).late, 0); });
test('it does not keep jumping between two sizes', () => { const p = createPacer(); run(p, 20, 10); const r = run(p, 20, 600); assert.ok(r.changes <= 8, `${r.changes}`); assert.ok(r.late < 0.02, `${r.late}`); });
test('the full size comes back when the machine is free again', () => { const p = createPacer(); run(p, 30, 20); assert.ok(p.scale < 0.8); run(p, 8, 120); assert.equal(p.scale, 1); });
test('a hidden window and slow scripts do not blur the picture', () => { const p = createPacer(); for (let i = 0; i < 500; i++) p.feed(1016, 12); for (let i = 0; i < 500; i++) p.feed(33, 4); assert.equal(p.scale, 1); });
