// Shared test driver: starts a private Vite server on a free port and opens the game in the installed Edge.
// Refuses to continue on a software renderer, because its pictures and timings would be meaningless.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { rmSync } from 'node:fs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function openGame({ params = {}, width = 1280, height = 720, headed = false, page: pagePath = '/', file } = {}) {
  // file: play a finished page straight from the disk, the way a player opens it, without any server.
  const cacheDir = path.join(ROOT, 'node_modules', `.vite-${process.pid}-${Math.random().toString(36).slice(2, 7)}`);
  const server = file ? null : await createServer({
    root: ROOT, logLevel: 'error',
    cacheDir,
    server: { port: 0, host: '127.0.0.1', hmr: false, watch: null },
  });
  await server?.listen();
  const start = file ? pathToFileURL(file).href : `http://127.0.0.1:${server.httpServer.address().port}${pagePath}`;
  const browser = await chromium.launch({
    channel: 'msedge', headless: !headed,
    args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  const close = async () => { await browser.close().catch(() => {}); await server?.close().catch(() => {}); try { rmSync(cacheDir, { recursive: true, force: true }); } catch {} };
  try {
    const query = new URLSearchParams(params).toString();
    await page.goto(start + (query ? `?${query}` : ''), { waitUntil: 'load' });
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'none';
    });
    if (/swiftshader|warp|basic render|^none$/i.test(gpu)) throw new Error(`Not running on the real GPU: ${gpu}`);
    if (pagePath === '/') {
      await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60000 })
        .catch(() => { throw new Error(`Game did not become ready.\n${errors.join('\n')}`); });
    }
    return { page, browser, server, gpu, errors, close };
  } catch (e) { await close(); throw e; }
}
