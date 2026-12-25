// Where things are on the 10 cm patch, seen by the simulation. Distances in cm.
import { PATCH_CM, clamp, smooth, uvToCm } from '../core/space.js';
import { zones, vessels } from './rules/skin.js';

export const ZONE_IDS = Object.keys(zones);
export const cmBetween = (a, b) => Math.hypot(a.u - b.u, a.v - b.v) * PATCH_CM;
export function zoneAt(u, v) {
  const [x, y] = uvToCm(u, v);
  if (y > -2.45 && Math.abs(x) < 1.9 + 0.8 * smooth(2.5, -1, y)) return 'nose'; // tests/face.test.js compares this with the real faces
  return x < 0 ? 'cheekL' : 'cheekR';
}
// Share of a zone that a round spot reaches. A dab in the middle of the zone counts for most of it.
export function coverage(zoneId, spot) {
  const z = zones[zoneId], small = Math.min(spot.r, z.r);
  if (small <= 0) return 0;
  return clamp(1.5 * Math.min(1, spot.r / z.r) * clamp((spot.r + z.r - cmBetween(z, spot)) / (2 * small)));
}
export const covers = (spot, p) => (cmBetween(spot, p) <= spot.r + 0.15 ? 1 : 0);
export function vesselRisk(p) {
  let risk = 0;
  for (const s of vessels) risk = Math.max(risk, s.risk * clamp(1.4 - cmBetween(s, p) / s.r));
  return Math.min(1, risk);
}
