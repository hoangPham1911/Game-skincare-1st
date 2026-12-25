// The label of the item being looked at, and the steel tray with everything the clinic owns.
import { h, pane, choice } from './dom.js';
import { icon } from './icons.js';
import { asset } from '../core/asset.js';
import { t } from '../i18n/index.js';

// Photographs made by tools/products/render.mjs. The way to the hospital is a sign, not a thing.
const photo = (id) => asset(`products/${id}.webp`);
const art = (cls, id) => (id === 'referHospital' ? h('span', { class: cls, svg: icon.hospital }) : h('span', { class: cls }, h('img', { src: photo(id), alt: '', draggable: 'false', decoding: 'sync' })));

// Fetched once and kept, so that a redraw never shows an empty place.
export const preload = (ids) => ids.filter((id) => id !== 'referHospital').map((id) => Object.assign(new Image(), { src: photo(id) }));

export const GROUPS = ['instrument', 'topical', 'oral', 'procedure'];

export function createLabel(el, { act }) {
  return pane(el, (d) => {
    const it = d.item;
    return [
      h('span', { class: `band ${it.group}` }),
      h('div', { class: 'label-top' },
        art('label-art', it.id),
        h('div', {}, h('h2', {}, it.name), it.ingredient && h('p', { class: 'ingredient' }, it.ingredient))),
      h('dl', {},
        it.type && row(t('ui.label.type'), it.type),
        it.group !== 'refer' && row(t('ui.label.allergens'), it.allergens.length ? it.allergens.join(', ') : t('ui.label.noAllergens')),
        it.price && row(t('ui.label.price'), it.price)),
      h('div', { class: 'label-foot' }, d.asking ? ask(act) : uses(d, act)),
    ];
  });
}
const row = (name, value) => h('div', {}, h('dt', {}, name), h('dd', {}, value));

const uses = (d, act) => {
  const it = d.item, off = !d.canTreat;
  const often = it.modes.length > 1 && choice({ name: 'mode', label: t('ui.label.mode'), hideLabel: true, value: d.mode, onpick: act.mode, options: it.modes.map((m) => ({ value: m, text: t(`ui.label.${m}`) })) });
  if (it.use === 'skin') return [often, h('p', { class: 'small held' }, d.canTreat ? t('ui.label.inHand') : t('ui.tray.closed'))];
  const label = { give: d.done ? 'given' : 'give', light: d.done ? 'lit' : 'lightOn', refer: 'refer' }[it.use];
  return [often, h('button', { type: 'button', class: 'button solid', 'data-key': 'use', disabled: off || d.done, onclick: act.use }, t(`ui.label.${label}`))];
};
const ask = (act) => [
  h('p', { class: 'small', role: 'alert' }, t('ui.label.referAsk')),
  h('div', { class: 'pair' },
    h('button', { type: 'button', class: 'button', 'data-key': 'refer-no', onclick: act.referNo }, t('ui.label.referNo')),
    h('button', { type: 'button', class: 'button stop', 'data-key': 'refer-yes', onclick: act.referYes }, t('ui.label.referYes')))];

export function createTray(el, { act }) {
  return pane(el, (d) => [
    h('div', { class: 'tabs', role: 'group', 'aria-label': t('ui.tray.title') }, GROUPS.map((g) => h('button', { type: 'button', 'data-key': `tab-${g}`, 'aria-pressed': String(g === d.group), onclick: () => act.group(g) }, t(`ui.tray.${g}`)))),
    h('ul', { class: 'items' }, d.items.map((it) => h('li', {}, itemButton(it, d, act)))),
    d.refer && h('div', { class: 'tray-foot' }, itemButton(d.refer, d, act)),
  ]);
}
const itemButton = (it, d, act) => h('button', { type: 'button', class: 'item', 'data-key': `item-${it.id}`, disabled: !d.canTreat, 'aria-pressed': String(it.id === d.open), 'data-held': it.id === d.held, onclick: () => act.pick(it.id) },
  art('item-art', it.id), h('span', { class: 'item-name' }, h('b', {}, it.name), it.type && h('span', {}, it.type)));
