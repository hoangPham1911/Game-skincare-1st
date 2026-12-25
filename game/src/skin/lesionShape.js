// Turns one lesion of the view into the numbers the painter shader draws from, and evaluates the same broad relief on the CPU.
// Pure math, no Three.js, so it runs in Node tests. Lengths are centimetres.
import { PATCH_CM, clamp, lerp, smooth } from '../core/space.js';

export const STRIDE = 36; // nine vec4 per lesion, see LESION_ATTRIBUTES
export const LESION_ATTRIBUTES = ['aPlace', 'aBlood', 'aWound', 'aScar', 'aSwell', 'aCap', 'aField', 'aAxes', 'aMore'];

const hash = (id) => { let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 9973) / 9973; };
const dir = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

// Where blood from a blocked branch would have gone: up beside the nose to the inner eye corner,
// across to the wing of the nose, and down the fold beside the cheek. In units of the lesion radius.
function vesselAxes(x, y) {
  const s = x < 0 ? -1 : 1, up = dir(s * 1.25 - x, 3.6 - y), wing = dir(s * 0.45 - x, Math.min(-0.9 - y, -0.2) * 0.5), down = dir(s * 0.8, -0.75);
  return [up[0] * 1.45, up[1] * 1.45, wing[0] * 0.85, wing[1] * 0.85, down[0] * 0.9, down[1] * 0.9];
}

const VISIBLE = ['redness', 'swelling', 'pus', 'blister', 'purple', 'blanch', 'necrosis', 'ulcer', 'crust', 'pigment', 'scar'];
export const isVisible = (l) => VISIBLE.some((k) => Math.abs(l[k] ?? 0) > 0.002);

export function packLesion(l, out, o) {
  const g = (k) => l[k] ?? 0, r = Math.max(0.02, l.r ?? 0.15), kind = l.kind, x = (l.u - 0.5) * PATCH_CM, y = (l.v - 0.5) * PATCH_CM;
  const patch = kind === 'patch', wound = kind === 'wound', nodule = kind === 'nodule';
  const branching = smooth(0.45, 0.85, g('shape'));
  const scattered = branching > 0.3 || patch || (wound && r > 0.6); // many small blisters or pustules instead of one
  const pus = g('pus'), blister = g('blister'), scar = g('scar');

  // Loss of fat under intact skin (steroid dent, rolling scar) is a smooth bowl without scar tissue.
  const bowl = scar < 0 && !wound && kind !== 'pore' && r >= 0.35 && branching < 0.3;
  const deepest = bowl ? Math.min(0.26, r * 0.32) : r < 0.12 ? 0.10 : r < 0.45 ? 0.065 : 0.1;
  const hScar = scar > 0 ? scar * Math.min(0.32, 0.07 + r * 0.32) : scar * deepest;
  const shoulder = scar > 0 ? 0.95 : bowl ? 1 : r < 0.12 ? 0.85 : branching > 0.5 ? 0.8 : 0.6; // how much of the radius the slope takes

  let capR = 0, capH = 0, capV = 0;
  // Deep pus only shows once it comes to a head. In a shallow pustule it is visible from the start.
  const head = nodule ? smooth(0.3, 1, pus) : pus;
  if (!scattered && head > 0.02) { capR = r * (nodule ? 0.1 + 0.24 * head : 0.36 + 0.36 * head); capH = capR * (nodule ? 0.18 : 0.32) * smooth(0, 0.25, head); capV = 0.5 + (nodule ? 0.3 : 0.5) * smooth(0, 0.7, head); }
  else if (!scattered && blister > 0.02) { capR = r * (0.45 + 0.45 * blister); capH = capR * 0.5 * smooth(0, 0.3, blister); capV = 0.46 * smooth(0, 0.3, blister); }

  const age = clamp(1.05 - 1.15 * g('redness') - 1.2 * (pus + blister) - 0.3 * g('ulcer') + 2 * g('necrosis') + 0.4 * branching); // of the crust: 0 fresh and yellow, 1 old and black
  const irregular = (0.1 + 0.4 * g('shape') + (patch || wound ? 0.16 : 0)) * (scar > 0.2 ? 0.55 : 1);
  out.set([
    l.u, l.v, r, branching,
    Math.max(g('redness'), Math.max(0, scar) * 0.65), g('purple'), g('blanch'), g('necrosis'),
    g('ulcer'), g('crust'), age, g('pigment'),
    bowl ? 0 : scar > 0 ? scar : -scar * (r < 0.45 ? 0.6 : 0.95), hScar, shoulder, hash(l.id),
    g('swelling') * 0.25 * (1 - Math.exp(-4 * r)), nodule ? 2.1 : 1.4, patch || wound ? 1 : branching, nodule ? 1 : patch ? 0.12 : wound ? 0.4 : 0.8,
    capR, capH, capV, irregular,
    scattered ? pus : 0, scattered ? blister : 0, bowl ? -scar * 0.75 : 0, r * (branching > 0 ? 2.5 : patch ? 1.6 : nodule ? 2.15 : wound ? 1.8 : 1.95) + 0.05,
  ], o);
  const ax = vesselAxes(x, y); for (let i = 0; i < 6; i++) out[o + 28 + i] = ax[i] * r;
  out[o + 34] = Math.min(0.13, r * 0.32) * g('ulcer') * smooth(0, 0.6, g('ulcer') + (r > 0.5 ? 0.3 : 0)); out[o + 35] = 0.91 - 0.86 * g('ulcer'); // depth of the wound, and where it starts
}

const seg = (x, y, bx, by, w0, w1) => { const t = clamp((x * bx + y * by) / (bx * bx + by * by)); return Math.hypot(x - bx * t, y - by * t) / lerp(w0, w1, t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// Relief of one packed lesion at (u, v). Must stay the same as lesionHeight in stateShaders.glsl.js, minus the noise.
export function heightOf(d, o, u, v) {
  const x = (u - d[o]) * PATCH_CM, y = (v - d[o + 1]) * PATCH_CM, reach = d[o + 27];
  if (x * x + y * y > reach * reach) return 0;
  const r = d[o + 2], branching = d[o + 3], rho = Math.hypot(x, y) / r, eps = 0.05 / r;
  let depth = 1 - rho;
  if (branching > 0) {
    const a = seg(x, y, d[o + 28], d[o + 29], 0.6 * r, 0.36 * r), b = seg(x, y, d[o + 30], d[o + 31], 0.52 * r, 0.3 * r), c = seg(x, y, d[o + 32], d[o + 33], 0.52 * r, 0.28 * r);
    depth = lerp(depth, 1 - smin(smin(a, b, 0.4), c, 0.4), branching);
  }
  const t = rho / d[o + 17], dome = t < 1 ? (1 - t * t) ** 3 : 0;
  let h = d[o + 16] * lerp(dome, smooth(-0.12, 0.6, depth), d[o + 18]);
  if (d[o + 20] > 0) { const q = (rho * r) / d[o + 20]; if (q < 1) h += d[o + 21] * (1 - q * q) ** 0.9; }
  h += d[o + 13] * smooth(-0.04, d[o + 14], depth);
  if (d[o + 8] > 0) h -= d[o + 34] * smooth(-eps, eps, depth - d[o + 35]);
  return h + 0.02 * d[o + 9] * smooth(0, 0.3, depth);
}
