// The skin itself: zones, vessels under it, and the slow quantities that move a little every day.
export const zones = {
  nose: { u: 0.5, v: 0.44, r: 1.9 },
  cheekL: { u: 0.14, v: 0.45, r: 1.5 },
  cheekR: { u: 0.86, v: 0.45, r: 1.5 },
};
// Where an injection can meet an artery. risk 1 = the worst places (nose, between the brows). r in cm.
export const vessels = [
  { u: 0.5, v: 0.92, r: 0.9, risk: 1 },
  { u: 0.5, v: 0.72, r: 0.7, risk: 0.8 },
  { u: 0.5, v: 0.58, r: 0.7, risk: 0.85 },
  { u: 0.5, v: 0.42, r: 0.8, risk: 1 },
  { u: 0.27, v: 0.4, r: 0.5, risk: 0.8 },
  { u: 0.73, v: 0.4, r: 0.5, risk: 0.8 },
  { u: 0.3, v: 0.6, r: 0.6, risk: 0.45 },
  { u: 0.7, v: 0.6, r: 0.6, risk: 0.45 },
];
// Each day: value += (toward - value) * speed, with `up` when it has to rise and `down` when it has to fall.
export const quantities = {
  oil: { start: { plus: { 'rest.oil': 1 } }, toward: { plus: { 'rest.oil': 1 }, times: { 'full.isotretinoin': 0.12, 'on.cleanser': 0.9, 'on.bpo': 0.92, 'on.bha': 0.92 } }, up: 0.12, down: 0.08 },
  irritation: {
    start: 0,
    toward: {
      plus: {
        'on.cleanser': 0.05, 'on.bha': 0.2, 'on.bpo': 0.28, 'on.retinoid': 0.38, retinoidHabit: -0.2, 'on.azelaic': 0.13, 'on.antifungal': 0.05, 'on.antiviralCream': 0.05,
        'full.isotretinoin': 0.26, 'on.moisturizer': -0.13, 'on.steroidCream': -0.35, 'on.mixedCream': -0.3, layers: 0.7,
      },
      times: { weakSkin: 1.5, 'skin.irritation': 1.25 },
    },
    up: { base: 0.24, plus: { layers: 0.5 } }, down: { base: 0.13, times: { 'on.moisturizer': 1.5, weakSkin: 0.8 } },
  },
  // Steroid stored up in the skin. This is what the skin gets used to.
  steroid: { start: 0, toward: { plus: { 'on.steroidCream': 0.85, 'on.mixedCream': 1 } }, up: 0.045, down: 0.025 },
  // Steroid quiets redness and itch within a day or two, and hides what goes on below.
  calm: { start: 0, toward: { plus: { steroidOn: 1 } }, up: 0.6, down: 0.5 },
  thin: { start: { plus: { 'rest.thin': 1 } }, toward: { base: -0.25, plus: { 'skin.steroid': 1.2, 'rest.thin': 1.2 } }, up: 0.05, down: 0.008 },
  // How full the pores of the zone are, compared with the pore table. Changes over weeks, never overnight.
  clog: {
    start: 'case',
    toward: { base: 1, times: { 'on.bha': 0.3, 'on.retinoid': 0.2, 'on.bpo': 0.42, 'on.azelaic': 0.5, 'full.isotretinoin': 0.08 } },
    up: 0.045, down: { base: 0.034, plus: { 'on.retinoid': 0.004, 'full.isotretinoin': 0.015 } },
  },
};
// What a zone shows of these quantities.
export const zoneLook = {
  oil: { plus: { 'skin.oil': 1 } },
  redness: { base: -0.2, plus: { 'skin.irritation': 0.9 } },
  scale: { base: -0.12, plus: { 'skin.irritation': 0.75 } },
  swelling: { base: -0.5, plus: { 'skin.irritation': 0.7 } },
  thin: { plus: { 'skin.thin': 1 } },
};
// How much of each sign stays visible while the steroid holds the skin down. 1 = all of it.
export const hiddenBySteroid = { redness: 0.35, swelling: 0.5, scale: 0.4, itch: 0.25, burn: 0.35 };
export const bodyLook = {
  itch: { base: -0.1, plus: { 'skin.irritation': 0.5 } },
  burn: { base: -0.2, plus: { 'skin.irritation': 1 } },
};
export const itchWithAntihistamine = 0.4;

// A pore that was emptied drifts back to the fullness of its zone.
export const poreRefill = { base: 0.1, times: { 'on.bha': 0.25, 'on.retinoid': 0.2, 'on.bpo': 0.35, 'on.azelaic': 0.45, 'full.isotretinoin': 0.15 } };
export const poreClosing = 0.14;
export const usualPlug = 0.85;

// What a procedure does to these quantities at the moment it is done, times how much of the zone it reaches.
export const jolts = [
  { on: 'peel', when: { 'is.peelLight': [1] }, irritation: 0.22, clog: -0.1 },
  { on: 'peel', when: { 'is.peelDeep': [1] }, irritation: 0.45, clog: -0.2 },
  { on: 'laser', irritation: 0.12, clog: -0.03 },
  { on: 'clean', when: { 'is.coolTowel': [1] }, irritation: -0.035 },
  { on: 'led', irritation: -0.06 },
];
