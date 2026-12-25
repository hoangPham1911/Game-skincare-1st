// All visible text lives in vi/*.json and en/*.json. Keys look like "ui.nextDay". tests/i18n.test.js keeps both sides equal.
// "with { type: 'json' }" lets Node load this file too, so the tests can use the real dictionaries.
import viUi from './vi/ui.json' with { type: 'json' };
import viSim from './vi/sim.json' with { type: 'json' };
import viTools from './vi/tools.json' with { type: 'json' };
import enUi from './en/ui.json' with { type: 'json' };
import enSim from './en/sim.json' with { type: 'json' };
import enTools from './en/tools.json' with { type: 'json' };

export const dict = { vi: { ui: viUi, sim: viSim, tools: viTools }, en: { ui: enUi, sim: enSim, tools: enTools } };
export const LANGS = ['vi', 'en'];
// Every key that was asked for and not found, as "vi ui.nextDay". The tests expect this to stay empty.
export const missing = new Set();
const listeners = new Set();
let lang = 'vi';

const find = (key) => key.split('.').reduce((o, k) => o?.[k], dict[lang]);
export const has = (key) => typeof find(key) === 'string';
export const getLang = () => lang;

export function t(key, vars) {
  const s = find(key);
  if (typeof s === 'string') return vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s;
  const id = `${lang} ${key}`;
  if (!missing.has(id)) { missing.add(id); console.warn(`Missing text: ${id}`); }
  return key;
}

export function setLang(next) {
  if (!LANGS.includes(next)) return;
  lang = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  try { localStorage.setItem('lang', next); } catch { /* storage can be blocked, the choice then lasts until the page closes */ }
  for (const f of listeners) f(next);
}
export const onLang = (f) => { listeners.add(f); return () => listeners.delete(f); };
export function initLang(forced) {
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch { /* same */ }
  setLang(forced ?? saved ?? 'vi');
}
