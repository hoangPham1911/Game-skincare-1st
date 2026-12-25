import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { catalog } from '../tools/products/catalog.js';

const names = (lang) => JSON.parse(readFileSync(new URL(`../src/i18n/${lang}/sim.json`, import.meta.url), 'utf8')).products;
test('the brand printed on each package is the name shown in the game, in both languages', () => {
  for (const lang of ['vi', 'en']) for (const [id, d] of Object.entries(catalog)) if (d.brand) assert.ok(names(lang)[id].name.includes(d.brand), `${lang} ${id}: ${names(lang)[id].name} / ${d.brand}`);
});
test('the pictures together stay small', () => {
  const kb = Object.keys(catalog).reduce((s, id) => s + statSync(new URL(`../public/products/${id}.webp`, import.meta.url)).size / 1024, 0); assert.ok(kb < 1024, `${kb.toFixed(0)} KB`);
});
test('packages print no strength or dose', () => { for (const [id, d] of Object.entries(catalog)) assert.doesNotMatch(`${d.brand ?? ''} ${d.sub ?? ''} ${d.form ?? ''}`, /\d|%|\bmg\b|\bml\b/i, id); });
