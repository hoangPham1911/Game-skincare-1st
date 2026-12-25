// Paper grain and brushed steel, made once as two tiny pictures and handed to the stylesheet.
import { makeRng } from '../core/rng.js';

function picture(w, h, shade) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = shade(x, y), i = (y * w + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 0 ? 255 : 0;
    img.data[i + 3] = Math.min(255, Math.abs(v) * 255);
  }
  g.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}

export function paintSurfaces(el) {
  const rng = makeRng(7), noise = () => rng() * 2 - 1;
  const grain = Array.from({ length: 128 * 128 }, noise);
  // Averaging a few neighbours gives soft paper fibres instead of television static.
  const paper = (x, y) => { let s = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [2, 1], [3, 0]]) s += grain[((y + j) % 128) * 128 + ((x + i) % 128)]; return (s / 5) * 0.055; };
  // Brush strokes run left to right: a random level per row, drifting slowly along it.
  const rows = Array.from({ length: 128 }, () => ({ level: noise(), phase: rng() * 6.28, reach: noise() }));
  const steel = (x, y) => { const r = rows[y]; return (r.level + r.reach * Math.sin((x / 256) * 6.28 + r.phase)) * 0.055; };
  el.style.setProperty('--grain', picture(128, 128, paper));
  el.style.setProperty('--brushed', picture(256, 128, steel));
}
