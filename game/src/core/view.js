import { lerp } from './space.js';

export const LESION_FIELDS = ['r', 'shape', 'redness', 'swelling', 'pus', 'blister', 'purple', 'blanch', 'necrosis', 'ulcer', 'crust', 'pigment', 'scar'];
export const ZONE_FIELDS = ['oil', 'redness', 'scale', 'swelling', 'thin'];
export const ZONES = ['nose', 'cheekL', 'cheekR'];

// Blend two day views so the skin morphs instead of jumping. Lesions are matched by id.
export function lerpView(a, b, t) {
  if (!a || t >= 1) return b;
  const before = new Map(a.lesions.map((l) => [l.id, l]));
  const after = new Set(b.lesions.map((l) => l.id));
  const lesions = b.lesions.map((l) => mix(before.get(l.id) ?? faded(l), l, t));
  for (const l of a.lesions) if (!after.has(l.id)) lesions.push(mix(l, faded(l), t));
  const zones = {};
  for (const z of ZONES) {
    zones[z] = {};
    for (const f of ZONE_FIELDS) zones[z][f] = lerp(a.zones[z][f] ?? 0, b.zones[z][f] ?? 0, t);
  }
  return { ...b, lesions, zones };
}
const mix = (x, y, t) => {
  const out = { ...y };
  for (const f of LESION_FIELDS) out[f] = lerp(x[f] ?? 0, y[f] ?? 0, t);
  return out;
};
const faded = (l) => { const o = { ...l }; for (const f of LESION_FIELDS) if (f !== 'r' && f !== 'shape') o[f] = 0; return o; };
