// The sheets that take the middle of the screen, only before the first patient and after a case has ended.
import { h, pane } from './dom.js';
import { icon } from './icons.js';
import { t } from '../i18n/index.js';

const NOTICE = ['game', 'advice', 'doctor'];

export function createScreens(el, { act }) {
  return pane(el, (d) => ({
    language: () => h('div', { class: 'sheet paper intro', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' },
      h('span', { class: 'clip', svg: icon.clip }),
      h('h1', { id: 'sheet-title' }, h('span', { lang: 'vi' }, d.titles.vi), h('span', { lang: 'en' }, d.titles.en)),
      h('div', { class: 'languages' }, ['vi', 'en'].map((lang) => h('button', { type: 'button', class: 'button', lang, 'data-key': `lang-${lang}`, onclick: () => act.chooseLanguage(lang) }, LANGUAGE_NAMES[lang])))),
    disclaimer: () => h('div', { class: 'sheet paper intro', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' },
      h('span', { class: 'clip', svg: icon.clip }),
      h('h1', { id: 'sheet-title' }, t('ui.disclaimer.title')),
      h('div', { class: 'notice written' }, NOTICE.map((k) => h('p', {}, t(`ui.disclaimer.${k}`)))),
      h('button', { type: 'button', class: 'button solid', 'data-key': 'accept', onclick: act.accept }, t('ui.disclaimer.accept'))),
    result: () => result(d, act),
  })[d.screen]?.());
}
export const LANGUAGE_NAMES = { vi: 'Tiếng Việt', en: 'English' };

// Only the names, the stars and the notice. No advice of any kind belongs here (docs/modules.md).
const result = (d, act) => h('div', { class: 'sheet paper result', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' },
  h('span', { class: 'clip', svg: icon.clip }),
  h('p', { class: 'caption' }, t('ui.end.disease')), h('h1', { id: 'sheet-title', class: 'written' }, d.answer),
  h('p', { class: 'caption' }, t('ui.end.guess')), h('p', { class: 'written guessed' }, d.guess ?? t('ui.guess.none')),
  h('ul', { class: 'stars' }, ['cost', 'recovery', 'diagnosis'].map((k) => h('li', { class: d.stars[k] ? 'earned' : '', 'aria-label': t(d.stars[k] ? 'ui.end.earned' : 'ui.end.missed', { star: t(`ui.end.${k}`) }) },
    h('i', { svg: d.stars[k] ? icon.star : icon.starEmpty }), h('span', {}, t(`ui.end.${k}`))))),
  d.emergency && h('p', { class: 'ended' }, t('ui.end.emergency')),
  h('p', { class: 'disclaimer' }, NOTICE.map((k) => t(`ui.disclaimer.${k}`)).join(' ')),
  h('div', { class: 'pair' },
    h('button', { type: 'button', class: 'button solid', 'data-key': 'again', onclick: act.again }, t('ui.end.again')),
    h('button', { type: 'button', class: 'button', 'data-key': 'review', onclick: act.review }, t('ui.end.review'))));
