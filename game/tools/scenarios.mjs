// node tools/scenarios.mjs [name,name,...] [outDir]   Plays the fixed stories of src/sim/scenarios.js and pictures four days of each.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openGame, ROOT } from './browser.mjs';
import { runScenario, scenarioNames, viewOf } from '../src/sim/index.js';

const names = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : scenarioNames, dir = path.resolve(ROOT, process.argv[3] ?? 'out/scenarios'); mkdirSync(dir, { recursive: true });
const CAMERA = { goodSqueeze: 'close', overSqueeze: 'close', infection: 'close', filler: 'nose', anaphylaxis: 'whole', drugReaction: 'whole', steroidCream: 'nose' };
// How much is going on in a view, to find the worst day.
const bad = (v) => v.lesions.reduce((s, l) => s + (l.redness + l.swelling + 2 * l.pus + l.blister + l.purple + 2 * l.necrosis + 2 * l.ulcer + l.crust) * (0.3 + l.r), 0) + Object.values(v.zones).reduce((s, z) => s + z.redness + z.swelling + z.scale, 0);
const g = await openGame({ params: { ui: '0', still: '1' }, width: 960, height: 640 });
try {
  for (const name of names) {
    const views = runScenario(name).map(viewOf), worst = views.reduce((b, v, i) => (bad(v) > bad(views[b]) ? i : b), 0), last = views.length - 1;
    const days = [...new Set([Math.min(1, last), Math.max(1, Math.round(worst / 2)), worst, Math.min(last, worst + Math.round((last - worst) / 4)), last])].sort((a, b) => a - b).filter((d) => d <= last).slice(-4);
    await g.page.evaluate((c) => window.__game.rig.set(c), CAMERA[name] ?? 'cheek');
    for (const [k, d] of days.entries()) {
      await g.page.evaluate((v) => { window.__game.show(v); window.__game.frames(4); return new Promise((r) => requestAnimationFrame(() => { window.__game.frames(1); r(); })); }, views[d]); await g.page.screenshot({ path: path.join(dir, `${name}-${k}.png`) });
    }
    console.log(`${name}: days ${days.join(', ')}`);
  }
  const problems = [...new Set(g.errors)].filter((e) => !/X3206/.test(e)); if (problems.length) console.log('PROBLEMS\n' + problems.join('\n'));
} finally { await g.close(); }
