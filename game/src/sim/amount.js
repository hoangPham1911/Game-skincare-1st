// The small language the rule files are written in. Facts are read by name through `get`.
//   amount: a number, or { base, plus: {fact: weight}, by: [fact], times: {fact: factor when the fact is 1}, min, max }
//   when:   { fact: [from, below] }   every line must hold, `below` may be left out
//   curve:  [[day, value], ...]       straight lines between the days, flat after the last one
import { clamp } from '../core/space.js';
import { makeRng } from '../core/rng.js';

export function amount(spec, get) {
  if (typeof spec === 'number') return spec;
  let x = spec.base ?? 0;
  for (const f in spec.plus) x += spec.plus[f] * get(f);
  for (const f of spec.by ?? []) x *= get(f);
  for (const f in spec.times) x *= 1 + (spec.times[f] - 1) * clamp(get(f));
  return clamp(x, spec.min ?? 0, spec.max ?? 1);
}
export function holds(when, get) {
  for (const f in when) { const x = get(f), [from, below] = when[f]; if (x < from || (below !== undefined && x >= below)) return false; }
  return true;
}
export function curve(points, day) {
  if (!points || day < 0) return 0;
  if (day <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [d1, v1] = points[i];
    if (day <= d1) { const [d0, v0] = points[i - 1], t = (day - d0) / (d1 - d0); return v0 * (1 - t) + v1 * t; }
  }
  return points[points.length - 1][1];
}
// Largest difference between now and any later point of the curve.
export function stillToCome(points, day) {
  const now = curve(points, day); let most = 0;
  for (const [d, v] of points) if (d > day) most = Math.max(most, Math.abs(v - now));
  return most;
}
// Luck depends only on the case seed and on what is being decided, never on how many dice were thrown before.
export function roll(seed, what) {
  let h = (2166136261 ^ Math.imul(seed | 0, 2654435761)) >>> 0;
  for (let i = 0; i < what.length; i++) h = Math.imul(h ^ what.charCodeAt(i), 16777619) >>> 0;
  return makeRng(h)();
}
