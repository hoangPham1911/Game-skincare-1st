// Named mixtures of facts, so the rules below can speak in plain terms.
export const derived = {
  // Squeezing
  badPush: { base: 1, by: ['act.force', 'badAngle'] },
  badAngle: { base: 1, plus: { 'act.angle': -1 } },
  leftBehind: { base: 1, plus: { 'act.extracted': -1 } },
  // Fingertips are blunt: they press on more skin than an instrument does.
  bluntPush: { base: 1, by: ['act.force', 'is.finger'] },
  trauma: { plus: { 'act.overshoot': 0.85, badPush: 0.4, bluntPush: 0.2 }, times: { 'prep.warmTowel': 0.85 } },
  dirt: { plus: { 'is.finger': 0.75, 'is.needle': 0.35, 'is.extractor': 0.25, 'is.suction': 0.2 }, times: { 'prep.antiseptic': 0.1, 'prep.cleanser': 0.6 } },
  openWound: { plus: { 'has.papule': 0.4, 'has.nodule': 0.5, 'has.abscessOpen': 0.8, 'has.deepPeel': 0.6, 'has.laserBurn': 0.6, 'has.deadSkin': 0.7 } },
  // Skin state
  steroidOn: { plus: { 'on.steroidCream': 1, 'on.mixedCream': 1 } },
  irritated: { base: -0.4, plus: { 'skin.irritation': 1.6667 } },
  weakSkin: { plus: { 'patient.fragile': 0.6, 'skin.thin': 0.6 } },
  // Retinoid: the skin gets used to it after a few weeks.
  retinoidHabit: { base: -0.5, plus: { 'days.retinoid': 1 / 28 }, by: ['on.retinoid'] },
  sun: { base: 1, plus: { 'on.sunscreen': -1 } },
  // Laser: how far the energy is above what this skin can take. Darker skin takes less.
  heat: { base: -0.55, plus: { 'act.energy': 1, 'patient.skinTone': 0.35, 'skin.thin': 0.2, irritated: 0.15, 'on.isotretinoin': 0.15 } },
  // Peel on skin that is already hurt goes deeper than meant.
  peelTooDeep: { base: -0.35, plus: { 'skin.irritation': 1, 'skin.thin': 0.8, 'on.isotretinoin': 0.3 } },
};
