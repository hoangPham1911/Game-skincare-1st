// node tools/products/render.mjs [id,id,...]   Photographs the packages into public/products/<id>.webp
import { writeFileSync } from 'node:fs';
import { openGame } from '../browser.mjs';
const g = await openGame({ page: '/tools/products/studio.html', width: 800, height: 800 });
try {
  await g.page.waitForFunction(() => window.go, null, { timeout: 20000 }).catch(() => { throw new Error(g.errors.join('\n')); });
  const ids = process.argv[2]?.split(',') ?? (await g.page.evaluate(() => window.ids)); let total = 0; const t = Date.now();
  for (const id of ids) { const url = await g.page.evaluate((x) => window.shoot(x), id), b = Buffer.from(url.split(',')[1], 'base64'); total += b.length; writeFileSync(new URL(`../../public/products/${id}.webp`, import.meta.url), b); }
  console.log(`${ids.length} pictures, ${(total / 1024).toFixed(0)} KB together, ${((Date.now() - t) / 1000).toFixed(1)} s`); if (g.errors.length) console.log([...new Set(g.errors)].join('\n'));
} finally { await g.close(); }
