// Everything on screen that is not skin: a clipboard with the patient note, a steel tray, a tear-off calendar.
// One state object, one draw(). Each part redraws itself only when its own data has changed.
import './style.css';
import { t, has, dict, onLang, setLang, getLang } from '../i18n/index.js';
import { h } from './dom.js';
import { icon } from './icons.js';
import { paintSurfaces } from './surfaces.js';
import { recall, remember } from './storage.js';
import { calendarMode, canTreat, canGuess, canFinish, offersFinish, useOf, nextPatient } from './logic.js';
import { createChart } from './chart.js';
import { createLabel, createTray, preload } from './tray.js';
import { createCalendar } from './calendar.js';
import { createScreens } from './screens.js';
import { createExamDesk } from './examDesk.js';
import { createSettings } from './settings.js';

const FIRST_TOOL = 'finger', HINT_MS = 3000;

export function createUI(root, { bus, game, sim, rig, tools }) {
  const params = new URLSearchParams(location.search);
  const products = new Map(sim.products.map((p) => [p.id, p]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const s = {
    m: game.model(),
    screen: params.get('intro') === '0' || recall('introSeen') ? null : 'language',
    group: 'instrument', open: FIRST_TOOL, held: FIRST_TOOL, modes: {}, asking: false, done: false,
    picking: false, settings: false, hidden: false,
    gore: recall('gore', 1), quality: params.get('quality') ?? recall('quality', 'low'), volume: recall('volume', 0.8),
  };

  const text = (key, id) => (has(key) ? t(key) : (t(key), id));
  const nameOf = (id) => text(`sim.products.${id}.name`, id);
  const typeOf = (id) => text(`sim.products.${id}.type`, '');
  const money = (n) => t('ui.note.money', { n: n.toLocaleString(getLang()) });
  const conditionOf = (id) => (id ? text(`sim.conditions.${id}`, id) : null);
  const modeOf = (p) => s.modes[p.id] ?? p.modes[0];

  const set = (patch) => { Object.assign(s, patch); draw(); };
  const hold = (id) => bus.emit('tool:select', { id, mode: modeOf(products.get(id)) });
  const setting = (key) => (value) => { s[key] = value; remember(key, value); bus.emit(key, { value }); draw(); };

  const act = {
    next: () => bus.emit('day:next'), week: () => bus.emit('day:week'), result: () => bus.emit('day:result'),
    look: (day) => bus.emit('day:view', { day }), today: () => bus.emit('day:view', { day: s.m.lastDay }),
    stop: (product) => bus.emit('action', { type: 'stop', product }),
    openGuess: () => { set({ picking: true, settings: false }); focus(s.m.diagnosis ? `guess-${s.m.diagnosis}` : 'guess-back'); },
    closeGuess: () => { set({ picking: false }); focus('guess'); },
    guess: (id) => { s.picking = false; bus.emit('diagnosis:set', { id }); draw(); focus('guess'); },
    group: (group) => set({ group }),
    pick(id) {
      set({ open: id, asking: false, done: false });
      // The lamp is held over the face like a tool, but its button works without aiming.
      if (['skin', 'light'].includes(useOf(products.get(id)))) hold(id);
    },
    mode(mode) {
      const p = products.get(s.open);
      s.modes[p.id] = mode; set({ done: false });
      if (useOf(p) === 'skin') hold(p.id);
    },
    use() {
      const p = products.get(s.open), use = useOf(p);
      if (use === 'refer') { set({ asking: true }); focus('refer-no'); return; }
      s.done = true;
      bus.emit('action', use === 'light' ? { type: 'led' } : { type: 'oral', product: p.id, mode: modeOf(p) });
    },
    referNo: () => { set({ asking: false }); focus('use'); },
    referYes: () => { s.asking = false; bus.emit('action', { type: 'refer' }); focus('over'); },
    finish: () => bus.emit('case:finish'),
    review: () => { set({ screen: null }); focus('open-result'); },
    openResult: () => { set({ screen: 'result' }); focus('again'); },
    again: () => bus.emit('case:start', nextPatient(sim, s.m)),
    chooseLanguage: (lang) => { s.screen = 'disclaimer'; setLang(lang); focus('accept'); },
    accept: () => { remember('introSeen', true); set({ screen: null }); },
    language: setLang, gore: setting('gore'), quality: setting('quality'), volume: setting('volume'), currentVolume: () => s.volume,
    toggleSettings: () => (s.settings ? act.closeSettings() : (set({ settings: true, picking: false }), focus('settings-close'))),
    closeSettings: () => { set({ settings: false }); focus('settings'); },
    hide() {
      set({ hidden: !s.hidden, settings: false });
      hint.hidden = !s.hidden; clearTimeout(hintTimer);
      if (s.hidden) hintTimer = setTimeout(() => { hint.hidden = true; }, HINT_MS);
    },
  };

  const chart = h('section', { class: 'chart paper' }), settings = h('section', { class: 'settings paper' });
  const label = h('section', { class: 'label' }), tray = h('section', { class: 'tray' }), calendar = h('section', { class: 'calendar' });
  const gear = h('button', { type: 'button', class: 'gear', 'data-key': 'settings', onclick: act.toggleSettings }, h('i', { svg: icon.gear }), h('span'));
  const play = h('div', { class: 'play' }, h('div', { class: 'column left' }, chart, settings, gear), h('div', { class: 'column right' }, label, tray), calendar);
  const screens = h('div', { class: 'screens' }), hint = h('p', { class: 'hint', role: 'status', hidden: true });
  let hintTimer = 0; const photos = preload(sim.products.map((p) => p.id));
  root.classList.add('clinic'); root.append(play, screens, hint); paintSurfaces(root);

  const desk = createExamDesk({ root:play, bus, rig, tools, calm, focusTray: () => { set({ group:'instrument', asking:false }); focus('item-finger'); } });
  const parts = { chart: createChart(chart, { act }), settings: createSettings(settings, { act }), label: createLabel(label, { act }), tray: createTray(tray, { act }), calendar: createCalendar(calendar, { act, calm: () => calm.matches }), screens: createScreens(screens, { act }) };
  const focus = (key) => root.querySelector(`[data-key="${key}"]:not([disabled])`)?.focus({ preventScroll: true });

  const item = (p) => ({ id: p.id, group: p.group, name: nameOf(p.id) });
  // Brand names alone say little, so boxes on the tray show their type too, as real ones do.
  const boxed = (p) => ({ ...item(p), type: p.group === 'instrument' ? null : typeOf(p.id) });
  const allergen = (id) => text(`sim.allergens.${id}`, id);

  function draw() {
    const { m } = s, lang = getLang(), mode = calendarMode(m), treat = canTreat(m), v = m.view, open = products.get(s.open);
    desk.refresh();
    document.title = t('ui.title');
    play.hidden = !!s.screen || s.hidden; chart.hidden = s.settings; settings.hidden = !s.settings;
    gear.lastChild.textContent = t('ui.settings.title'); gear.setAttribute('aria-expanded', String(s.settings)); hint.textContent = t('ui.settings.hideHint');
    chart.setAttribute('aria-label', t('ui.note.title')); label.setAttribute('aria-label', t('ui.label.title')); tray.setAttribute('aria-label', t('ui.tray.title')); calendar.setAttribute('aria-label', t('ui.time.title'));

    parts.chart({
      lang, day: m.day, isLatest: m.isLatest, canTreat: treat, canGuess: canGuess(m), canFinish: canFinish(m), finished: m.finished, picking: s.picking && canGuess(m),
      ...noteLines(m.note), says: saysOn(m).map((k) => t(k)), regimen: v.regimen.map((r) => ({ id: r.product, name: nameOf(r.product), type: typeOf(r.product) })), cost: money(v.cost),
      guessId: m.diagnosis, guess: conditionOf(m.diagnosis), conditions: sim.conditions.map((c) => ({ id: c.id, name: conditionOf(c.id) })),
    });
    parts.settings({ open: s.settings, lang, gore: s.gore, quality: s.quality });
    label.hidden = !open;
    if (open) parts.label({ lang, canTreat: treat, mode: modeOf(open), asking: s.asking && treat, done: s.done, item: { ...item(open), use: useOf(open), modes: open.modes, price: open.price > 0 && money(open.price), allergens: open.allergens.map(allergen), ingredient: text(`sim.products.${open.id}.ingredient`, ''), type: typeOf(open.id) } });
    const refer = sim.products.find((p) => p.group === 'refer');
    parts.tray({ lang, canTreat: treat, group: s.group, open: s.open, held: s.held, items: sim.products.filter((p) => p.group === s.group).map(boxed), refer: refer && item(refer) });
    parts.calendar({ lang, mode, day: m.day, lastDay: m.lastDay, offer: offersFinish(m), emergency: !!v.flags.emergency });
    parts.screens(s.screen === 'result'
      ? { screen: 'result', lang, answer: conditionOf(m.result.answer), guess: conditionOf(m.diagnosis), stars: m.result.stars, emergency: m.result.outcome === 'emergency' }
      : { screen: s.screen, lang, titles: { vi: dict.vi.ui.title, en: dict.en.ui.title } });
  }

  function noteLines(note) {
    const isAllergy = (key) => key.startsWith('sim.note.allergy');
    return { name: t(note.nameKey), age: note.age, allergies: note.items.filter(isAllergy).map((k) => t(k)), traits: note.items.filter((k) => !isAllergy(k)).map((k) => t(k)) };
  }
  // On the first day the patient tells why they came. "Nothing has changed" makes no sense yet.
  function saysOn(m) {
    if (m.day !== m.firstDay) return m.view.says;
    const now = m.view.says.filter((k) => !k.startsWith('sim.says.same.'));
    return m.view.flags.emergency ? now : [...m.note.says, ...now];
  }

  const off = [
    onLang(draw),
    bus.on('tool:select', ({ id }) => {
      if (!products.has(id)) return;
      if (id !== s.open) Object.assign(s, { open: id, group: products.get(id).group, asking: false, done: false });
      set({ held: id });
    }),
    bus.on('model', (m) => {
      if (m.why === 'start') { Object.assign(s, { screen: null, picking: false, asking: false, done: false, open: s.held, group: products.get(s.held).group }); }
      if (m.why === 'finish') { Object.assign(s, { screen: 'result', picking: false, settings: false }); }
      if (m.why === 'day' || m.why === 'result') Object.assign(s, { done: false, asking: false, picking: false });
      s.m = m; draw();
      if (m.why === 'finish') focus('again');
    }),
  ];

  // Keys work wherever the pointer is, unless a control that needs the same key was reached with the keyboard.
  // The browser's own guess (:focus-visible) is lost whenever a part redraws, so the last way of moving is kept here.
  const byMouse = () => { root.dataset.by = 'mouse'; };
  const keys = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab' || document.activeElement?.matches('input')) root.dataset.by = 'keys';
    if (!s.screen && desk.inRoom()) { desk.key(e); return; }
    if (e.key === 'Escape') { if (s.hidden) act.hide(); else if (s.asking) act.referNo(); else if (s.picking) act.closeGuess(); else if (s.settings) act.closeSettings(); else if (s.screen === 'result') act.review(); else if (!s.screen) desk.key(e); return; }
    if (s.screen) return;
    if (e.key.toLowerCase() === 'h' && !e.repeat) { act.hide(); return; }
    const at = document.activeElement;
    if (s.picking || s.settings || at?.matches('input')) return;
    if (s.hidden && e.key.toLowerCase()==='r') act.hide();
    if (!s.asking && desk.key(e)) return;
    if (e.key === ' ') {
      if (root.dataset.by === 'keys' && at?.matches('button')) return;
      e.preventDefault(); if (e.repeat || s.m.finished) return;
      if (s.m.isLatest) act.next(); else act.look(s.m.day + 1);
      return;
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7, Home: -Infinity, End: Infinity }[e.key];
    if (!step) return;
    e.preventDefault();
    const day = Math.min(s.m.lastDay, Math.max(s.m.firstDay, s.m.day + step));
    if (day !== s.m.day) act.look(day);
  };
  addEventListener('keydown', keys); addEventListener('pointerdown', byMouse, true); byMouse();

  draw();
  if (s.screen) focus('lang-vi');
  // The renderer and the tools subscribe later in main.js, so remembered choices are sent once that is done.
  queueMicrotask(() => {
    hold(FIRST_TOOL); bus.emit('volume', { value: s.volume });
    if (s.gore !== 1) bus.emit('gore', { value: s.gore });
    if (s.quality !== (params.get('quality') ?? 'low')) bus.emit('quality', { value: s.quality });
  });

  return { dispose() { desk.dispose(); off.forEach((f) => f()); removeEventListener('keydown', keys); removeEventListener('pointerdown', byMouse, true); clearTimeout(hintTimer); photos.length = 0; play.remove(); screens.remove(); hint.remove(); } };
}
