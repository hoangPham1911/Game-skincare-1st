// node tools/web.mjs [target.html]   Builds the whole game into one page that starts with a double click: no server, no installation.
// A page opened from the disk may not load modules or data files, so everything is placed inside it.
import { build } from 'vite';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './browser.mjs';

const target = path.resolve(process.argv[2] ?? path.join(ROOT, '..', 'ban-choi-thu.html')), out = path.join(ROOT, 'out', 'web');
await build({ root: ROOT, logLevel: 'warn', build: { outDir: out, emptyOutDir: true, copyPublicDir: false, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 4000, rolldownOptions: { output: { codeSplitting: false } } } });

const TYPES = { '.webp': 'image/webp', '.bin': 'application/octet-stream', '.ogg': 'audio/ogg' }, files = {};
for (const dir of ['face', 'products', 'voice']) for (const f of readdirSync(path.join(ROOT, 'public', dir))) files[`${dir}/${f}`] = `data:${TYPES[path.extname(f)]};base64,${readFileSync(path.join(ROOT, 'public', dir, f)).toString('base64')}`;

const safe = (code) => code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
let html = readFileSync(path.join(out, 'index.html'), 'utf8'), script = '';
const read = (ref) => readFileSync(path.join(out, ref), 'utf8');
html = html.replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, ref) => { script += read(ref); return ''; });
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, ref) => `<style>${read(ref)}</style>`);
html = html.replace('<head>', () => '<head>\n<!-- Contains three.js (MIT licence, three.js authors) and head shapes made with Google GNM Head (Apache licence 2.0), cropped, flattened and resampled. -->');
html = html.replace('</body>', () => `<script>window.__files=${JSON.stringify(files)}</script>\n<script type="module">${safe(script)}</script>\n</body>`);
const left = html.replace(/<script[\s\S]*?<\/script>/g, '').match(/(?:src|href)="(?!data:)[^"]+"/g); if (left || !script) throw new Error(`Still outside the page: ${left}`);
writeFileSync(target, html); rmSync(out, { recursive: true, force: true });
console.log(`${target}  ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MB`);
