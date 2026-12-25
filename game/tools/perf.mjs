// node tools/perf.mjs [seconds] [cam] [key=value ...]   Real window, real clock, pressing a tool the whole time.
// Reports how many frames met the 60 Hz beat, plus GPU time per frame. Add headless=1 for a quick smoke run (not valid as a result).
import { openGame } from './browser.mjs';
const [sec = '60', cam = 'close', ...rest] = process.argv.slice(2);
const { headless, w = '1920', h = '1080', ...params } = Object.fromEntries(rest.map((s) => s.split('=')));
const g = await openGame({ params: { ui: '0', cam, ...params }, width: +w, height: +h, headed: !headless });
try {
  const run = g.page.evaluate(async (ms) => {
    const { renderer, pipeline, rig } = window.__game, gpu = []; pipeline.info.onGpu = (ms) => gpu.push(ms);
    const gaps = []; let prev = 0; const start = performance.now();
    await new Promise((done) => { const f = (now) => { if (prev) gaps.push(now - prev); prev = now; if (now - start < ms) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
    const at = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))]?.toFixed(2); };
    return { visible: document.visibilityState, frames: gaps.length, seconds: +((performance.now() - start) / 1000).toFixed(1), onTime: gaps.filter((x) => x < 25).length, throttled: gaps.filter((x) => x > 900).length, gapMedian: at(gaps, 0.5), gapP95: at(gaps, 0.95), gapP99: at(gaps, 0.99), gpuMedian: at(gpu, 0.5), gpuP95: at(gpu, 0.95), gpuSamples: gpu.length, canvas: [renderer.domElement.width, renderer.domElement.height], internal: pipeline.info?.internalHeight, dist: rig.get().dist };
  }, +sec * 1000);
  // Keep a tool busy: press, drag a little, release, move on.
  let on = true; run.finally(() => { on = false; });
  for (let i = 0; on; i++) {
    const x = +w * (0.42 + 0.16 * ((i * 0.37) % 1)), y = +h * (0.4 + 0.2 * ((i * 0.61) % 1));
    await g.page.mouse.move(x, y, { steps: 8 }); await g.page.mouse.down(); await g.page.waitForTimeout(500); await g.page.mouse.move(x + 6, y + 4, { steps: 4 }); await g.page.mouse.up(); await g.page.waitForTimeout(150);
  }
  const r = await run, expected = Math.round(r.seconds * 60), share = (100 * r.onTime) / Math.max(expected, r.frames);
  console.log(JSON.stringify({ gpu: g.gpu, ...r, expected }, null, 1));
  console.log(`${share.toFixed(1)}% of frames on time (${headless ? 'headless smoke run, not a valid result' : share >= 95 ? 'PASS' : 'FAIL'}, target 95%)`);
  if (r.throttled) console.log('NOT VALID: another window covered this one, so Windows slowed it to one frame per second.');
  if (g.errors.length) console.log('PROBLEMS\n' + [...new Set(g.errors)].join('\n'));
} finally { await g.close(); }
