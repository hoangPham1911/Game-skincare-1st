// The patient note on its clipboard: who, allergies, what hurts today, what is in daily use, and the player's guess.
import { h, pane } from './dom.js';
import { icon } from './icons.js';
import { t } from '../i18n/index.js';

export function createChart(el, { act }) {
  let inUse = 0;
  const redraw = pane(el, (d) => [
    h('span', { class: 'clip', svg: icon.clip }),
    h('p', { class: 'form-title' }, t('ui.note.title')),
    h('div', { class: 'who' }, h('h2', { class: 'written name' }, d.name), h('span', { class: 'written' }, t('ui.note.age', { age: d.age }))),
    allergies(d),
    d.picking ? guessList(d, act) : [h('div', { class: 'chart-body', 'data-scroll': 'note' }, traits(d), says(d), daily(d, act)), guess(d, act), foot(d, act)],
  ]);
  return (d) => {
    redraw(d);
    // A product that was just added sits at the end of the note, which may have to scroll to show it.
    const body = el.querySelector('.chart-body');
    if (body && d.regimen.length > inUse) body.scrollTop = body.scrollHeight;
    inUse = d.regimen.length;
  };
}

const allergies = (d) => (d.allergies.length
  ? h('ul', { class: 'allergy marked', 'aria-label': t('ui.note.allergy') }, d.allergies.map((s) => h('li', {}, s)))
  : h('p', { class: 'allergy' }, h('span', {}, t('ui.note.allergy')), h('span', { class: 'written' }, t('ui.note.noAllergy'))));

const traits = (d) => d.traits.length > 0 && h('section', { class: 'field' },
  h('h3', { class: 'caption' }, t('ui.note.traits')),
  h('ul', { class: 'traits written' }, d.traits.map((s) => h('li', {}, s))));

const says = (d) => h('section', { class: 'field' },
  h('h3', { class: 'caption' }, d.isLatest ? t('ui.note.saysToday') : t('ui.note.saysDay', { day: d.day })),
  h('div', { class: 'says written', 'aria-live': 'polite' }, (d.says.length ? d.says : [t('ui.note.saysNothing')]).map((s) => h('p', {}, s))));

const daily = (d, act) => d.regimen.length > 0 && h('section', { class: 'field' },
  h('h3', { class: 'caption' }, t('ui.note.daily', { n: d.regimen.length })),
  h('ul', { class: 'daily' }, d.regimen.map((r) => h('li', {}, h('span', { class: 'written' }, r.name, h('span', { class: 'small' }, r.type)),
    h('button', { type: 'button', class: 'link', 'data-key': `stop-${r.id}`, disabled: !d.canTreat, 'aria-label': t('ui.note.stopItem', { item: r.name }), onclick: () => act.stop(r.id) }, t('ui.note.stop'))))));

const guess = (d, act) => h('section', { class: 'field guess' },
  h('h3', { class: 'caption' }, t('ui.guess.title')),
  d.canGuess
    ? [h('button', { type: 'button', class: `guess-line written ${d.guess ? '' : 'empty'}`, 'data-key': 'guess', onclick: act.openGuess }, h('span', {}, d.guess ?? t('ui.guess.choose')), h('i', { svg: icon.pen })),
      h('p', { class: 'small' }, t('ui.guess.until'))]
    : h('p', { class: 'guess-line written locked' }, h('span', {}, d.guess ?? t('ui.guess.none')), h('i', { svg: icon.lock, role: 'img', 'aria-label': t('ui.guess.locked') })));

const guessList = (d, act) => h('section', { class: 'field picking' },
  h('div', { class: 'picking-head' }, h('h3', { class: 'caption' }, t('ui.guess.title')), h('button', { type: 'button', class: 'link', 'data-key': 'guess-back', onclick: act.closeGuess }, t('ui.guess.back'))),
  h('ul', { class: 'names', 'data-scroll': 'names' }, d.conditions.map((c) => h('li', {}, h('button', { type: 'button', class: 'written', 'data-key': `guess-${c.id}`, 'aria-pressed': String(c.id === d.guessId), onclick: () => act.guess(c.id) }, c.name)))));

const foot = (d, act) => h('div', { class: 'chart-foot' },
  h('p', { class: 'cost' }, h('span', { class: 'caption' }, t('ui.note.cost')), h('span', { class: 'written' }, d.cost)),
  !d.finished && h('button', { type: 'button', class: 'button', 'data-key': 'finish', disabled: !d.canFinish, onclick: act.finish }, t('ui.time.finish')));
