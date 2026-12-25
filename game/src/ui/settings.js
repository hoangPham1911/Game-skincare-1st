import { h, pane, choice } from './dom.js';
import { icon } from './icons.js';
import { LANGUAGE_NAMES } from './screens.js';
import { t } from '../i18n/index.js';

export function createSettings(el, { act }) {
  return pane(el, (d) => d.open && [
    h('div', { class: 'settings-head' }, h('h2', { class: 'form-title' }, t('ui.settings.title')), h('button', { type: 'button', class: 'icon-button', 'data-key': 'settings-close', 'aria-label': t('ui.settings.close'), onclick: act.closeSettings, svg: icon.close })),
    choice({ name: 'language', label: t('ui.settings.language'), value: d.lang, onpick: act.language, options: Object.entries(LANGUAGE_NAMES).map(([value, text]) => ({ value, text, lang: value })) }),
    choice({ name: 'gore', label: t('ui.settings.gore'), value: d.gore, onpick: act.gore, options: [{ value: 1, text: t('ui.settings.goreFull') }, { value: 0, text: t('ui.settings.goreReduced') }] }),
    choice({ name: 'quality', label: t('ui.settings.quality'), value: d.quality, onpick: act.quality, options: [{ value: 'low', text: t('ui.settings.qualityLow') }, { value: 'high', text: t('ui.settings.qualityHigh') }] }),
    h('label', { class: 'volume' }, h('span', { class: 'caption' }, t('ui.settings.volume')), h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(act.currentVolume() * 100), 'data-key': 'volume', oninput: (e) => act.volume(e.target.value / 100) })),
    h('button', { type: 'button', class: 'button wide', 'data-key': 'hide', onclick: act.hide }, h('span', {}, t('ui.settings.hide')), h('kbd', {}, 'H')),
    h('h3', { class: 'caption' }, t('ui.settings.keys')),
    h('dl', { class: 'keys' }, [['left', 'keyWork'], ['right', 'keyTilt'], ['numbers', 'keyTools'], ['space', 'keyNext'], ['arrows', 'keyBrowse'], ['wheel', 'keyZoom'], ['middle', 'keyTurn']].map(([k, what]) => h('div', {}, h('dt', {}, t(`ui.settings.${what}`)), h('dd', {}, t(`ui.settings.${k}`))))),
  ]);
}
