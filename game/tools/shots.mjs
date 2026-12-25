// node tools/shots.mjs [outDir] [cam,cam,...] [key=value ...]   Saves one picture per camera preset.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openGame, ROOT } from './browser.mjs';
const [out = 'out/shots', cams = 'whole,nose,close,macro,side,cheek', ...rest] = process.argv.slice(2);
const params = { ui: '0', still: '1', ...Object.fromEntries(rest.map((s) => s.split('='))) };
const dir = path.resolve(ROOT, out); mkdirSync(dir, { recursive: true });
const g = await openGame({ params, width: 1280, height: 720 });
try {
  for (const cam of cams.split(',')) {
    await g.page.evaluate((c) => { window.__game.rig.set(c); window.__game.frames(3); }, cam);
    await g.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => { window.__game.frames(1); r(); })));
    await g.page.screenshot({ path: path.join(dir, `${cam}.png`) });
  }
  console.log(`saved ${cams} to ${dir}`); if (g.errors.length) console.log('PROBLEMS\n' + [...new Set(g.errors)].join('\n'));
} finally { await g.close(); }
