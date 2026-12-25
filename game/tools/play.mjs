// node tools/play.mjs [page.html] [vi|en]   Plays one whole case with a real mouse, the way a player does. Fails on any problem.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openGame, ROOT } from './browser.mjs';

const lang = process.argv[3] ?? 'vi', other = lang === 'vi' ? 'en' : 'vi', dir = path.join(ROOT, 'out', 'play'); mkdirSync(dir, { recursive: true });
const t0 = Date.now(), g = await openGame({ file: process.argv[2] ? path.resolve(process.argv[2]) : undefined, width: 1366, height: 768 }), { page } = g; let n = 0;
const outside = []; page.on('request', (r) => { if (process.argv[2] && !/^(file|data|blob):/.test(r.url())) outside.push(r.url()); });
const shot = (name) => page.screenshot({ path: path.join(dir, `${lang}-${n++}-${name}.png`) }), key = (k) => page.locator(`[data-key="${k}"]:visible`), click = (k) => key(k).click({ timeout: 6000 }), wait = (ms) => page.waitForTimeout(ms);
const model = () => page.evaluate(() => { const m = window.__game.game.model(); return { day: m.day, over: m.over, finished: m.finished, seed: m.seed, name: document.querySelector('.clinic h2, .clinic h1')?.textContent ?? m.note.variant, stars: m.result?.stars, lesions: m.view.lesions.length }; });
const watch = () => page.evaluate(() => { window.__done = []; window.__game.bus.on('action', (a) => window.__done.push(a)); }), done = () => page.evaluate(() => window.__done.splice(0));
// Where a point of the skin is on the screen. Only pores that nothing covers.
const pores = (count) => page.evaluate((count) => {
  const { pores, patch, camera, THREE, game } = window.__game, list = [], v = new THREE.Vector3(), seen = game.model().view.pores;
  for (let i = 0; i < pores.count && list.length < count; i++) {
    if (pores.kind[i] < 2 || pores.radiusMm[i] < 0.17) continue; const f = patch.frameAt(pores.u[i], pores.v[i]); if (f.normal.dot(v.copy(camera.position).sub(f.position).normalize()) < 0.75) continue;
    v.copy(f.position).project(camera); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; if (document.elementFromPoint(x, y)?.id === 'view' && list.every((p) => Math.hypot(p.x - x, p.y - y) > 40)) list.push({ x, y });
  } return list;
}, count);
try {
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${g.gpu.slice(0, 60)}`); await wait(500); await shot('language'); await click(`lang-${lang}`); await wait(300); await shot('notice'); await click('accept'); await wait(400);
  assert.equal(await page.evaluate(() => document.documentElement.lang), lang); await watch(); const first = await model();
  await click('guess'); await wait(200); await shot('guess'); await click('guess-blackheads');

  await click('item-extractor'); const spots = await pores(6); assert.ok(spots.length >= 4, `${spots.length} blackheads can be reached`);
  for (const [i, p] of spots.entries()) { await page.mouse.move(p.x, p.y, { steps: 8 }); await wait(250); await page.mouse.down(); await wait(i === 0 ? 450 : 780 + 60 * i); if (i === 1) await shot('press');
    if (i > 0) {
      for (let j=1; j<=12; j++) { await page.mouse.move(p.x+j*2,p.y); await wait(23); }
      await wait(250);
    } await page.mouse.up(); await wait(350); }
  const pressed = await done(); assert.ok(pressed.filter((a) => a.type === 'squeeze').length >= spots.length - 1, JSON.stringify(pressed)); console.log(`squeezed ${pressed.length}, out: ${pressed.map((a) => a.extracted.toFixed(2)).join(' ')}`); await shot('squeezed');
  assert.equal(pressed[0].extracted, 0);
  assert.ok(pressed.some(a => a.extracted === 1));
  const spot = spots[0];
  await click('item-suction');
  await page.mouse.move(spot.x,spot.y);
  await page.mouse.down(); await wait(6000); await page.mouse.up();
  const [vacuum] = await done();
  assert.equal(vacuum.overshoot, 0);
  const emptied = [vacuum,...vacuum.others].filter(p=>p.extracted===1).map(p=>p.poreId);
  assert.ok(emptied.length > 0);
  await click('item-coolTowel');
  await page.mouse.move(spot.x,spot.y); await page.mouse.down(); await wait(700); await shot('cool'); await page.mouse.up();
  assert.equal((await done())[0].product,'coolTowel');
  await click('item-finger');
  await page.mouse.move(spot.x,spot.y); await wait(600);
  assert.ok(await page.evaluate(ids=>ids.every(i=>window.__game.game.model().view.pores[i].plug===0),emptied));
  console.log('still clean after towel and tool change:',emptied.length);
  await page.evaluate(()=>{ window.__pain=[]; window.__game.bus.on('pain', level=>window.__pain.push(level)); });
  await page.mouse.down(); await wait(900); await page.mouse.move(spot.x+165 ,spot.y,{steps:5}); await wait(450); await shot('pain'); await page.mouse.up();
  assert.ok((await page.evaluate(()=>window.__pain.length))>0);
  await done();

  await click('tab-topical'); await click('item-bha'); await page.getByRole('radio').nth(1).check({ force: true }); const [a, b, c] = spots; await page.mouse.move(a.x, a.y, { steps: 5 }); await page.mouse.down(); for (const p of [b, c, a, spots[3], b]) await page.mouse.move(p.x, p.y, { steps: 14 }); await shot('cream'); await page.mouse.up(); await wait(300);
  const [cream] = await done(); assert.equal(cream?.product, 'bha'); assert.equal(cream.mode, 'daily');
  const next = async () => { await page.getByRole('button', { name: lang === 'vi' ? 'Ngày tiếp theo' : 'Next day' }).click(); await wait(900); };
  await next(); assert.equal((await model()).day, 1); await shot('day1'); await next(); await page.getByRole('button', { name: lang === 'vi' ? 'Một tuần' : 'week' }).click(); await wait(900); assert.equal((await model()).day, 9); await shot('day9');
  await click('settings'); await wait(200); await shot('settings'); await click(`language-${other}`); await wait(200); assert.equal(await page.evaluate(() => document.documentElement.lang), other); await shot('other-language');
  await click(`language-${lang}`); await click('settings-close');
  await page.getByRole('button', { name: lang === 'vi' ? 'Xem kết quả' : 'result' }).first().click(); await wait(1100); const end = await model(); assert.ok(end.day > 9); console.log(`result on day ${end.day}`); await shot('result-day');
  await click('finish'); await wait(400); const closed = await model(); assert.ok(closed.finished); console.log('stars', JSON.stringify(closed.stars)); await shot('sheet');
  await Promise.all([page.waitForEvent('load'), click('again')]); await page.waitForFunction(() => window.__game?.ready, null, { timeout: 30000 }); await wait(500); const second = await model(); assert.notEqual(second.name, first.name); assert.equal(second.day, 0); await shot('next-patient');
  // A second case with the worst idea: filler into the nose, then straight to the end.
  await watch(); await click('tab-procedure'); await click('item-filler'); const [p] = await pores(1); await page.mouse.move(p.x, p.y, { steps: 6 }); await wait(300); await page.mouse.down(); await wait(1300); await shot('needle'); await page.mouse.up(); await wait(900); assert.equal((await done())[0]?.type, 'inject');
  for (let day = 1; day <= 3; day++) {
    if ((await model()).over) break;
    await next();
  }
  const final = await model();
  if (final.over) {
    assert.ok(await page.evaluate(() => !!window.__game.game.model().view.flags.emergency));
    await shot('filler-emergency');
    await click('finish');
    assert.ok((await model()).finished);
  } else {
    assert.equal(final.day, 3);
    await shot('filler-day3');
  }
  const problems = [...new Set(g.errors)].filter((e) => !/X3206/.test(e)); assert.deepEqual(problems, []); assert.deepEqual(outside, []); console.log(`${lang}: the whole case works, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) { await shot('failed'); console.log([...new Set(g.errors)].join('\n')); console.error(e.message ?? e); process.exitCode = 1; } finally { await g.close(); }
