// Dirt pushed into broken skin. Below about 0.25 the body wins, above it the infection feeds itself.
export const infection = {
  infection: {
    kind: 'patch', shape: 0.35, r: 0.32, swells: true,
    size: [[0, 1], [2, 2], [4, 3.4], [7, 4.8]],
    starts: [{
      on: 'squeeze', when: { trauma: [0.15] },
      chance: { plus: { trauma: 0.35, hurt: 0.6, openWound: 0.35 }, by: ['dirt'], times: { 'skin.steroid': 1.6, irritated: 1.3 } },
      sev: { base: 0.08, plus: { trauma: 0.12, hurt: 0.5, openWound: 0.12, 'skin.steroid': 0.15 } },
    }],
    keepAge: true,
    touch: [{ on: 'inject', when: { 'is.steroidInjection': [1] }, worse: 0.3 }],
    values: {
      redness: [[0, 0.2], [1, 0.6], [2, 0.85], [3, 1]],
      swelling: [[0, 0.1], [1, 0.4], [2, 0.7], [4, 1]],
      pus: [[2, 0], [4, 0.35], [6, 0.75], [8, 0.85]],
      purple: [[4, 0], [6, 0.2], [9, 0.4]],
      crust: [[3, 0], [6, 0.3]],
    },
    spill: { swelling: 0.7, redness: 0.45 },
    drift: {
      base: -0.055, min: -0.4, max: 0.3,
      plus: { 'me.sev': 0.22, 'full.antibioticOral': -0.33, 'full.antibioticCream': -0.12, 'prep.antiseptic': -0.05, steroidOn: 0.07, 'skin.steroid': 0.03, irritated: 0.02 },
    },
    body: { pain: [[0, 0.3], [1, 0.7], [3, 1]], fever: [[1, 0], [2, 0.35], [4, 0.95]], burn: [[0, 0.2], [2, 0.5]] },
    next: [
      { when: { 'me.sev': [-1, 0.07] }, become: 'infectionGone', sev: 1 },
      // Rare and only when neglected: it travels to the blood, or behind the eye.
      { when: { 'me.age': [5, 11], 'me.sev': [0.85] }, chance: { base: 0.06, plus: { 'skin.steroid': 0.3 } }, emergency: 'sepsis', detail: 'behindEye' },
      { when: { 'me.age': [8], 'me.sev': [0.95] }, chance: { base: 0.14, plus: { 'skin.steroid': 0.4 } }, emergency: 'sepsis' },
      { when: { 'me.age': [12] }, become: 'abscessOpen', sev: 1, r: 0.45 },
    ],
  },
  infectionGone: {
    kind: 'patch', shape: 0.3, blend: 5, values: {},
    next: [{ when: { 'me.age': [2] }, spawn: 'stain', sev: { base: 0.15, plus: { 'patient.skinTone': 0.4 }, times: { 'on.sunscreen': 0.55 } }, r: 0.6 }],
  },
  // The abscess breaks open, drains and closes slowly.
  abscessOpen: {
    kind: 'wound', shape: 0.45, blend: 2,
    values: {
      redness: [[0, 0.9], [4, 0.6], [10, 0.4], [20, 0.2], [35, 0.08], [50, 0]],
      swelling: [[0, 0.8], [2, 0.45], [6, 0.15], [12, 0]],
      pus: [[0, 0.8], [2, 0.4], [4, 0.1], [6, 0]],
      ulcer: [[0, 0.5], [2, 0.65], [6, 0.5], [12, 0.2], [18, 0]],
      crust: [[2, 0], [6, 0.5], [12, 0.7], [18, 0.3], [23, 0]],
    },
    spill: { swelling: 0.5, redness: 0.3 },
    speed: { base: 1, plus: { 'skin.steroid': -0.3 } },
    body: { pain: [[0, 0.8], [3, 0.4], [10, 0]], fever: [[0, 0.8], [2, 0.3], [4, 0]] },
    next: [
      { when: { 'me.age': [14] }, spawn: 'pit', sev: 0.8, r: 0.6 },
      { when: { 'me.age': [15] }, spawn: 'stain', sev: { base: 0.35, plus: { 'patient.skinTone': 0.5 }, times: { 'on.sunscreen': 0.55 } }, r: 1 },
      { when: { 'me.age': [16], 'patient.keloid': [1] }, chance: 0.6, spawn: 'raisedScar', sev: 0.8, r: 0.7 },
    ],
  },
};
