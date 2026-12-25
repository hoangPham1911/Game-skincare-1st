// The tear-off day leaf, the ruler with every simulated day, and the day buttons.
import { h, pane } from './dom.js';
import { icon } from './icons.js';
import { rulerScale, dayAt } from './logic.js';
import { t } from '../i18n/index.js';

export function createCalendar(el, { act, calm }) {
  const offer = h('div', { class: 'offer' }), leafBox = h('div', { class: 'leaf-box' }), ruler = h('div', { class: 'ruler', tabindex: '0', role: 'slider', 'data-key': 'ruler' });
  const strip = h('div', { class: 'strip' });
  el.append(offer, leafBox, ruler, strip);
  const drawOffer = pane(offer, (d) => d.offer && h('div', { class: 'slip', role: 'status' }, h('span', {}, t('ui.time.settled')), h('button', { type: 'button', class: 'button solid', 'data-key': 'offer', onclick: act.finish }, t('ui.time.finish'))));
  const drawStrip = pane(strip, (d) => stripFor(d, act));
  const drawLeaf = leaf(leafBox, calm), drawRuler = rulerPart(ruler, act);
  return (d) => {
    el.dataset.mode = d.mode;
    drawOffer({ lang: d.lang, offer: d.offer }); drawLeaf(d); drawRuler(d); drawStrip(d);
  };
}

const coupon = (key, sign, text, onclick) => h('button', { type: 'button', class: 'coupon', 'data-key': key, onclick }, h('span', {}, text), h('i', { svg: icon[sign] }));
const line = (text, ...buttons) => [h('p', { class: 'strip-text', role: 'status' }, text), buttons];
const stripFor = (d, act) => ({
  live: () => [coupon('next', 'next', t('ui.nextDay'), act.next), coupon('week', 'week', t('ui.week'), act.week), coupon('result', 'end', t('ui.result'), act.result)],
  past: () => line(t('ui.time.past', { day: d.day }), coupon('today', 'next', t('ui.time.toToday', { day: d.lastDay }), act.today)),
  over: () => line(t(d.emergency ? 'ui.time.ambulance' : 'ui.time.referred'), coupon('over', 'end', t('ui.time.finish'), act.finish)),
  closed: () => line(t('ui.time.closed'), coupon('open-result', 'end', t('ui.time.openResult'), act.openResult), coupon('new-case', 'next', t('ui.end.again'), act.again)),
})[d.mode]();

function leaf(box, calm) {
  let day = null, page = null;
  const make = (d) => h('div', { class: 'leaf' }, h('span', { class: 'leaf-word' }, t('ui.dayWord')), h('b', { class: 'leaf-day' }, String(d.day)));
  return (d) => {
    const old = page; page = make(d); box.replaceChildren(page);
    // Going forward tears the old leaf off the block.
    if (old && day !== null && d.day > day && !calm()) {
      old.classList.add('torn'); old.setAttribute('aria-hidden', 'true'); box.append(old);
      old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-.4rem, 2.6rem) rotate(-13deg)', opacity: 0 }], { duration: 360, easing: 'cubic-bezier(.4,0,.8,.6)' }).finished.finally(() => old.remove());
    }
    day = d.day;
  };
}

function rulerPart(el, act) {
  const scale = h('div', { class: 'scale' }), cursor = h('span', { class: 'cursor' }, h('b')), hover = h('span', { class: 'hover' }), marks = h('div', { class: 'marks' }, scale, hover, cursor);
  el.append(marks);
  let data = null, drawn = '';
  const width = () => marks.getBoundingClientRect().width;
  const at = (day) => `${(day / rulerScale(data.lastDay, 1).span) * 100}%`;
  const redraw = () => {
    const w = Math.round(width()), key = `${data.lastDay}/${w}`;
    if (!w || key === drawn) return;
    drawn = key; scale.innerHTML = rulerMarks(data.lastDay, w);
  };
  const dayOf = (e) => dayAt(e.clientX - marks.getBoundingClientRect().left, width(), data.lastDay);
  const go = (e) => { const day = dayOf(e); if (day !== data.day) act.look(day); };
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) { el.setPointerCapture(e.pointerId); go(e); } });
  el.addEventListener('pointermove', (e) => { const day = dayOf(e); hover.style.left = at(day); hover.textContent = String(day); if (el.hasPointerCapture(e.pointerId)) go(e); });
  new ResizeObserver(() => data && redraw()).observe(marks);
  return (d) => {
    data = d; redraw();
    cursor.style.left = at(d.day);
    el.setAttribute('aria-label', t('ui.time.timeline')); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', String(d.lastDay));
    el.setAttribute('aria-valuenow', String(d.day)); el.setAttribute('aria-valuetext', t('ui.day', { day: d.day }));
  };
}

function rulerMarks(lastDay, width) {
  const s = rulerScale(lastDay, width), out = [];
  for (let day = 0; day <= s.span; day += s.mark) {
    const x = (day * s.px).toFixed(1), long = day % s.label === 0, lived = day <= lastDay;
    out.push(`<path d="M${x} 0V${long ? 9 : 5}" class="${lived ? 'lived' : ''}"/>`);
    // The last number would hang over the end of the steel.
    if (long && day * s.px < width - 6) out.push(`<text x="${x}" y="21" class="${lived ? 'lived' : ''}">${day}</text>`);
  }
  return `<svg width="${width}" height="24" aria-hidden="true"><rect x="0" y="0" width="${(lastDay * s.px).toFixed(1)}" height="2.5"/>${out.join('')}</svg>`;
}
