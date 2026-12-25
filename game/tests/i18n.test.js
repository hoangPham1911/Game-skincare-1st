import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../src/i18n/', import.meta.url);
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]));
const load = (lang, f) => new Map(flat(JSON.parse(readFileSync(new URL(`${lang}/${f}`, dir), 'utf8'))));
const files = readdirSync(new URL('vi/', dir)).filter((f) => f.endsWith('.json'));
const vars = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();

test('both languages have the same files', () => assert.deepEqual(readdirSync(new URL('en/', dir)).sort(), readdirSync(new URL('vi/', dir)).sort()));
for (const f of files) test(`${f}: every line exists in Vietnamese and English`, () => {
  const vi = load('vi', f), en = load('en', f);
  assert.deepEqual([...vi.keys()].filter((k) => !en.has(k)), [], 'missing in English'); assert.deepEqual([...en.keys()].filter((k) => !vi.has(k)), [], 'missing in Vietnamese');
  for (const [k, s] of vi) { assert.ok(String(s).trim() && String(en.get(k)).trim(), `${k} is empty`); assert.equal(vars(String(s)), vars(String(en.get(k))), `${k} uses different placeholders`); }
});
