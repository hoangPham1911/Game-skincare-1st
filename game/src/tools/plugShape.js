// Shape of one wax plug. Length and distance m from its leading end are in cm.
// All variations depend on the pore, so changing tools cannot reroll a plug.
import { clamp, lerp, smooth } from '../core/space.js';

const hash = (i, k) => { const s = Math.sin(i * 269.5 + k * 183.3 + 4.7) * 43758.5453; return s - Math.floor(s); };
const bell = (x, w) => Math.exp(-(x * x) / (w * w));

export function makeThread(pore, { share = 1, thin = 1 } = {}) {
  const { kind, seed } = pore, h = (k) => hash(seed, k);
  const soft = kind === 'filament', pus = kind === 'pus';
  const radius = clamp(pore.radiusMm, 0.09, 0.45) * 0.1 * (pus ? 1.06 : soft ? 0.96 : 0.98) * thin;
  const load = clamp(pore.plug), depth = clamp(pore.depthMm / 2);
  // Short, plump waxy bits that vary noticeably in length, width and curl per pore.
  const aspect = pus
    ? lerp(3.1, 4.1, h(1)) + depth * 0.8
    : soft
      ? lerp(5.2, 9.6, h(1)) + depth * 1.3
      : lerp(4.6, 7.2, h(1)) + depth * 1.1;
  const length = radius * aspect * (0.68 + 0.32 * load) * share;
  // Relative volume is independent of the display shape or how many frames it took.
  const mass = load * (pore.radiusMm / 0.16) ** 2 * (0.46 + depth) * share;
  const sign = h(3) > 0.5 ? 1 : -1;
  const bend = sign * (pus ? 0.28 : soft ? 1.25 : 0.68) * lerp(0.45, 1.75, h(2)) / Math.max(length, 1e-4);
  const waist = 0.34 + h(4) * 0.24, depthOfWaist = 0.18 + h(7) * 0.24;
  const phase = h(5) * 6.28, tint = h(6), cap = lerp(0.14, 0.26, h(8));
  const speed = (soft ? 0.84 : pus ? 0.78 : 0.72) + 0.44 * h(9);
  const ivory = pus ? [0.78, 0.68, 0.36] : soft ? [0.75, 0.61, 0.36] : [0.68, 0.49, 0.22];
  const yellow = [0.70, 0.51, 0.21], amber = [0.35, 0.175, 0.048], black = [0.032, 0.017, 0.008];
  const tipShade = soft ? clamp((pore.oxid ?? 0) * 0.45, 0, 0.16) : 0;
  return {
    kind, seed, radius, length, mass, sign, speed,
    dark: kind === 'blackhead' ? clamp(0.45 + pore.oxid * 0.55) : 0,
    curl(m) {
      const t = m / Math.max(length, 1e-4);
      return [bend * (0.58 + 0.62 * Math.sin(t * 6.4 + phase)), bend * 0.52 * Math.sin(t * 4.4 + phase)];
    },
    droop: pus ? 4.5 : soft ? 2.4 : 0.95,
    // Rounded crown, pinched waist, soft lower bulge and tapered root tail.
    widthAt(m) {
      const t = clamp(m / Math.max(length, 1e-4));
      if (t === 0 || t === 1) return 0;
      const head = Math.sqrt(1 - Math.max(0, 1 - t / cap) ** 2);
      const tail = Math.sqrt(1 - Math.max(0, 1 - (1 - t) / 0.36) ** 2);
      const crownBoost = kind === 'blackhead' ? 0.17 : 0.13;
      const lumps = 0.86 + crownBoost * bell(t - 0.18, 0.12) + 0.15 * bell(t - waist - 0.17, 0.11)
        - depthOfWaist * bell(t - waist, 0.085 + 0.04 * tint);
      const uneven = 1 + 0.055 * Math.sin(17 * t + phase) + 0.035 * Math.sin(37 * t + seed);
      return radius * head * tail * lumps * uneven * (1 - (soft ? 0.28 : 0.40) * smooth(0.42, 1, t));
    },
    colourAt(m, out) {
      const t = clamp(m / Math.max(length, 1e-4));
      const dry = this.dark * smooth(cap * 1.45, cap * 0.52, t);
      const honey = (soft ? 0.22 + 0.24 * tint : 0.58) * smooth(0.62, 0.14, t);
      const warmBand = (0.35 + 0.45 * tint) * bell(t - 0.48, 0.28);
      const fleck = 0.036 * Math.sin(t * 21 + phase) + 0.014 * Math.sin(t * 53 + seed);
      for (let i = 0; i < 3; i++) {
        const pale = lerp(ivory[i], yellow[i], warmBand) + 0.11 * (tint - 0.5) + 0.065 * smooth(0.55, 1, t) + fleck;
        const body = lerp(pale, amber[i], honey);
        const withTip = soft ? lerp(body, amber[i] * 0.7, tipShade * smooth(0.28, 0.04, t)) : body;
        out[i] = clamp(lerp(withTip, black[i], dry), 0.006, 0.92);
      }
    },
  };
}
