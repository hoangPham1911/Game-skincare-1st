// Small helpers so the screens can be written as nested calls without a framework.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'svg') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

// A part of the screen that is redrawn only when the data it shows has changed.
// Focus and scrolling survive a redraw: elements are matched by data-key.
export function pane(el, draw) {
  let last;
  return (data) => {
    const now = JSON.stringify(data);
    if (now === last) return;
    last = now;
    const key = el.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const scrolled = [...el.querySelectorAll('[data-scroll]')].map((e) => [e.dataset.scroll, e.scrollTop]);
    el.replaceChildren(...[draw(data)].flat(Infinity).filter(Boolean));
    for (const [name, top] of scrolled) { const e = el.querySelector(`[data-scroll="${name}"]`); if (e) e.scrollTop = top; }
    if (key) el.querySelector(`[data-key="${key}"]:not([disabled])`)?.focus({ preventScroll: true });
  };
}

// Choice between a few values, shown as one row. Native radio buttons underneath, so the keyboard works by itself.
export function choice({ name, label, value, options, onpick, hideLabel = false }) {
  return h('fieldset', { class: 'choice' },
    h('legend', { class: hideLabel ? 'sr' : 'caption' }, label),
    h('div', { class: 'choice-row' }, options.map((o) => h('label', { class: 'choice-item', lang: o.lang },
      h('input', { type: 'radio', name, value: o.value, checked: o.value === value, 'data-key': `${name}-${o.value}`, onchange: () => onpick(o.value) }),
      h('span', {}, o.text)))));
}
