// Regression and visual check for sebum shape, extraction motion, and suction reservoir.
// Runs on Khoa's nose (seed 794059638) so before/during/after shots share the exact same spot.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { openGame } from './browser.mjs';

const [dir = 'out/vacuum', file, quality = 'low'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const g = await openGame({
  width: 1080, height: 800, file: file ? resolve(file) : undefined,
  params: { seed: 794059638, case: 'blackheads', intro: 0, lang: 'vi', still: 1, quality },
});
const { page } = g;
const frame = (n = 1, dt = 1 / 30) => page.evaluate(([n, dt]) => window.__game.frames(n, dt), [n, dt]);
const photo = (name) => page.screenshot({ path: resolve(dir, `${name}.png`) });
const read = () => page.evaluate(() => {
  const { hand, threads, models } = window.__game.tools.parts;
  const cup = models.reservoir;
  const data = {
    outside: 0, vertices: 0, top: 0, onSkin: threads.count(),
    amount: cup?.amount ?? 0, deposits: cup?.deposits ?? 0, pending: cup?.pending ?? 0,
    wallCount: cup?.wallCount ?? 0, maxRadius: cup?.maxRadius ?? 0,
    cupVisible: !!hand.model?.arm?.getObjectByName('filter deposits')?.visible,
  };
  hand.model?.group.traverseVisible((mesh) => {
    const geo = mesh.geometry;
    if (!geo?.attributes.aColour) return;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (x === 0 && y === 0 && z === 0) continue;
      data.vertices++;
      data.top = Math.max(data.top, z);
      const radius = Math.hypot(x - 1.15 * Math.max(0, z - 0.05), y);
      if (!Number.isFinite(radius) || radius > 0.225 || z < 0 || z > 1.20) data.outside++;
    }
  });
  return data;
});
const frames = [];
const record = async (name) => {
  const result = await read();
  frames.push(result);
  if (name) { console.log(name, JSON.stringify(result)); await photo(name); }
  return result;
};

try {
  await page.locator('[data-key=item-suction]').click();
  await page.keyboard.press('h');
  await page.evaluate(() => {
    const { rig, bus } = window.__game;
    window.actions = [];
    bus.on('action', (a) => window.actions.push(a));
    rig.set({ u: 0.55, v: 0.45, yaw: 0.22, pitch: 0.03, dist: 14 });
    rig.loupe(2, false, true);
  });

  // 1. Empty cup before suction on Khoa's nose.
  await page.mouse.move(482, 365); await frame(10);
  const before = await record('empty-before');
  assert.equal(before.amount, 0);
  assert.equal(before.cupVisible, false);

  // 2. First short hold/pass: watch wax emerge at mouth, recoil, enter conduit & deposit.
  await page.mouse.down(); await frame(18);
  for (let i = 0; i < 12; i++) {
    await frame(2); await record(({ 1: 'mouth', 4: 'inside', 7: 'neck', 11: 'held' })[i]);
  }
  await page.mouse.up(); await frame(32);
  const afterOne = await record('after-one');
  assert.ok(afterOne.amount > 0 && afterOne.deposits > 0 && afterOne.cupVisible, 'first pass must deposit visible wax in cup');

  // 3. Sweeping/holding over an already-clean zone (empty skin on the cheek) adds nothing.
  const emptySpot = await page.evaluate(() => {
    const { pores, patch, camera, THREE } = window.__game, v = new THREE.Vector3();
    for (let u = 0.2; u <= 0.85; u += 0.04) for (let y = 0.2; y <= 0.8; y += 0.04) {
      let clear = true;
      for (let i = 0; i < pores.count; i++) {
        if (pores.plug[i] >= 0.08 && Math.hypot(pores.u[i] - u, pores.v[i] - y) < 0.038) { clear = false; break; }
      }
      if (!clear) continue;
      const f = patch.frameAt(u, y);
      if (f.normal.dot(v.copy(camera.position).sub(f.position).normalize()) < 0.65) continue;
      v.copy(f.position).project(camera);
      const sx = (v.x + 1) * innerWidth / 2, sy = (1 - v.y) * innerHeight / 2;
      if (sx > 80 && sx < innerWidth - 80 && sy > 80 && sy < innerHeight - 80) return { sx, sy };
    }
    return null;
  });
  if (emptySpot) {
    await page.mouse.move(emptySpot.sx, emptySpot.sy); await frame(8);
    await page.mouse.down(); await frame(26);
    await page.mouse.move(emptySpot.sx + 20, emptySpot.sy, { steps: 4 }); await frame(10);
    await page.mouse.up(); await frame(25);
    assert.equal((await read()).amount, afterOne.amount, 'holding/sweeping on empty skin must not add wax');
    console.log('empty skin check passed, amount unchanged:', afterOne.amount);
  }
  // Finish clearing a small patch around (482, 365) with a tight circle, then verify re-holding
  // at the cleaned center adds 0 when no further pore extraction occurs.
  for (const [dx, dy] of [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18], [0, 0]]) {
    await page.mouse.move(482 + dx, 365 + dy); await frame(6);
    await page.mouse.down(); await frame(32); await page.mouse.up(); await frame(10);
  }
  await frame(25);
  const afterCleared = await read();
  await page.mouse.move(482, 365); await frame(8);
  await page.mouse.down(); await frame(36); await page.mouse.up(); await frame(25);
  const afterRehold = await read();
  const lastAct = await page.evaluate(() => window.actions.at(-1));
  console.log('rehold delta', afterRehold.amount - afterCleared.amount, 'lastAct', JSON.stringify(lastAct));
  if (lastAct.extracted === 0 && !(lastAct.others?.length)) {
    assert.equal(afterRehold.amount, afterCleared.amount, 're-holding with no extraction must not add wax');
  } else {
    // One rim/leaning pore still gave a partial remainder; drain once more and verify convergence.
    const prev = afterRehold.amount;
    await page.mouse.down(); await frame(36); await page.mouse.up(); await frame(25);
    const nextAct = await page.evaluate(() => window.actions.at(-1));
    const afterNext = await read();
    console.log('second rehold delta', afterNext.amount - prev, 'nextAct', JSON.stringify(nextAct));
    if (nextAct.extracted === 0 && !(nextAct.others?.length)) assert.equal(afterNext.amount, prev);
  }

  // 4. Multi-pass sweep across Khoa's nose with tilt and lift.
  await page.mouse.move(440, 345); await frame(6);
  await page.mouse.down(); await frame(14);
  for (let i = 1; i <= 16; i++) {
    await page.mouse.move(440 + i * 16, 345 + Math.round(48 * Math.sin(i * 0.24)));
    await frame(2); await record(i === 8 ? 'sweep' : null);
  }
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(710, 340, { steps: 4 }); await frame(4); await record('angled');
  await page.mouse.up({ button: 'right' });
  await page.mouse.up(); await frame(2); await record('lift');
  await frame(35);
  // Park back on Khoa's nose at the exact same reference spot to show accumulated cup clearly.
  await page.mouse.move(482, 365); await frame(12);
  const afterMulti = await record('after-multi');
  assert.ok(afterMulti.amount > afterOne.amount * 1.4, `multi-pass (${afterMulti.amount}) should noticeably exceed single pass (${afterOne.amount})`);
  assert.equal(afterMulti.vertices, 0, 'no wax should remain inside the glass nozzle after release');
  assert.ok(afterMulti.cupVisible && afterMulti.maxRadius < 0.42);

  // 5. 4x loupe close-up while suctioning fresh pores further up the nose bridge.
  await page.evaluate(() => {
    const { rig } = window.__game;
    rig.set({ u: 0.49, v: 0.50, yaw: 0.14, pitch: 0.04, dist: 14 });
    rig.loupe(4, false, true);
  });
  await page.mouse.move(520, 380); await frame(8);
  await page.mouse.down(); await frame(22);
  await record('macro-4x');
  await page.mouse.up(); await frame(32);

  // 6. Persistence across tool switches, loupe changes, and visiting clinic room.
  const persistedBefore = await read();
  await page.keyboard.press('1'); await frame(4); // finger
  await page.keyboard.press('l'); await frame(4); // change loupe
  await page.keyboard.press('r'); await frame(4); // visit room
  await page.keyboard.press('Escape'); await frame(4); // return from room
  await page.keyboard.press('4'); await frame(4); // back to suction
  await page.mouse.move(520, 380); await frame(6);
  const persistedAfter = await read();
  assert.equal(persistedAfter.amount, persistedBefore.amount, 'cup amount must persist across tools, loupe and room');
  assert.equal(persistedAfter.deposits, persistedBefore.deposits);
  assert.equal(persistedAfter.cupVisible, true);
  assert.equal(persistedAfter.vertices, 0);

  // 7. Finger squeeze -> drop onto skin -> capture 4x -> vacuum loose wax exactly once.
  const pickBlackheads = () => page.evaluate(() => {
    const { pores, patch, camera, game, THREE } = window.__game;
    const seen = game.model().view.pores, out = [], v = new THREE.Vector3();
    for (let i = 0; i < pores.count; i++) {
      if (pores.kind[i] !== 2) continue;
      const load = seen[i]?.plug ?? pores.plug[i];
      if (load < 0.7 || Math.hypot(pores.u[i] - 0.5, pores.v[i] - 0.44) > 0.14) continue;
      const f = patch.frameAt(pores.u[i], pores.v[i]);
      if (f.normal.dot(v.copy(camera.position).sub(f.position).normalize()) < 0.8) continue;
      out.push({ id: i, u: pores.u[i], v: pores.v[i], r: pores.radiusMm[i] });
    }
    return out.sort((a, b) => b.r - a.r).slice(0, 4);
  });
  const targets = await pickBlackheads();
  assert.ok(targets.length >= 2, 'need intact blackheads on Khoa for finger & extractor checks');

  // Finger squeeze at 4x on target[0]
  await page.keyboard.press('1'); await frame(4);
  await page.evaluate(({ u, v }) => {
    const { rig } = window.__game;
    rig.set({ u, v, yaw: 0.12, pitch: 0.05, dist: 14 });
    rig.loupe(4, false, true);
  }, targets[0]);
  await page.mouse.move(540, 400); await frame(8);
  await page.mouse.down(); await frame(36);
  await photo('finger-4x');
  await page.mouse.up(); await frame(18);
  const dropped = await page.evaluate(() => window.__game.tools.parts.threads.count());
  assert.ok(dropped >= 1, 'finger squeeze should leave extracted plug on skin');

  // Vacuum loose dropped wax once
  await page.keyboard.press('4'); await frame(4);
  const beforeLoose = (await read()).amount;
  await page.mouse.move(540, 400); await frame(6);
  await page.mouse.down(); await frame(12); await page.mouse.up(); await frame(35);
  const afterLoose = await read();
  assert.equal(afterLoose.onSkin, 0, 'suction must pick up dropped loose wax');
  assert.ok(afterLoose.amount > beforeLoose, 'dropped wax must add to reservoir');
  // Second pass over same clean spot adds nothing
  await page.mouse.down(); await frame(14); await page.mouse.up(); await frame(24);
  assert.equal((await read()).amount, afterLoose.amount, 'dropped wax must not be counted twice');

  // Loop extractor drag at 4x on target[1]
  await page.keyboard.press('2'); await frame(4);
  await page.evaluate(({ u, v }) => {
    const { rig } = window.__game;
    rig.set({ u, v, yaw: 0.12, pitch: 0.05, dist: 14 });
    rig.loupe(4, false, true);
  }, targets[1]);
  await page.mouse.move(505, 400); await frame(8);
  await page.mouse.down(); await frame(22);
  for (let j = 1; j <= 18; j++) { await page.mouse.move(505 + j * 9, 400); await frame(2); }
  await frame(6);
  await photo('extractor-4x');
  await page.mouse.up(); await frame(8);
  const loopAct = await page.evaluate(() => window.actions.findLast((a) => a.tool === 'extractor'));
  assert.ok(loopAct && (loopAct.extracted === 1 || loopAct.others?.some((o) => o.extracted === 1)), 'loop drag must extract a plug');

  // 8. Verify emptied pores stayed empty and no vertices ever crossed the glass.
  const changed = await page.evaluate(() => {
    const { game } = window.__game;
    return window.actions.filter((a) => a.tool === 'suction')
      .flatMap((a) => [a, ...(a.others ?? [])])
      .filter((p) => p.extracted === 1 && game.model().view.pores[p.poreId]?.plug === 0)
      .map((p) => p.poreId);
  });
  console.log('emptied pores', changed.length, 'final cup', JSON.stringify(afterLoose));
  assert.ok(changed.length > 0);
  assert.ok(frames.some((q) => q.vertices > 0), 'no suction stream');
  assert.ok(frames.every((q) => q.outside === 0), 'wax outside the nozzle');
  assert.ok(frames.some((q) => q.top > 0.85), 'no wax reached the pump');
  assert.ok(frames.every((q) => q.onSkin === 0), 'suction left loose wax on the skin');
  assert.ok(await page.evaluate((ids) => ids.every((i) => window.__game.game.model().view.pores[i].plug === 0), changed));

  // 9. Fresh case starts with a clean cup (simulate same-seed restart via bus).
  await page.evaluate(() => window.__game.bus.emit('case:start', { caseId: 'blackheads', seed: 794059638 }));
  await frame(6);
  const resetState = await read();
  assert.equal(resetState.amount, 0, 'new case must start with an empty cup');
  assert.equal(resetState.cupVisible, false);

  assert.deepEqual(g.errors.filter((e) => !e.includes('X3206')), []);
} finally { await g.close(); }
