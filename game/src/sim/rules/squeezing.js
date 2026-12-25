// What pressing on a pore does. Ages are days since the squeeze, values are for severity 1.
export const squeezing = {
  // Good extraction: a tiny red mark that is gone in a day or two.
  redMark: {
    kind: 'pore', shape: 0, r: { base: 0.07, plus: { trauma: 0.08 } },
    starts: [{ on: 'squeeze', sev: { base: 0.55, plus: { trauma: 0.45 } } }],
    values: { redness: [[0, 0.7], [1, 0.25], [2, 0]], swelling: [[0, 0.2], [1, 0]] },
  },
  // A push at a bad angle or a little too hard: sore for some days.
  sore: {
    kind: 'patch', shape: 0.3, r: { base: 0.14, plus: { trauma: 0.2 } },
    starts: [{ on: 'squeeze', when: { trauma: [0.12] }, sev: { base: 0.3, plus: { trauma: 0.7 } } }],
    values: { redness: [[0, 0.7], [1, 0.55], [3, 0.2], [5, 0]], swelling: [[0, 0.3], [1, 0.25], [3, 0]] },
    body: { pain: [[0, 0.5], [1, 0.3], [3, 0]] },
  },
  bruise: {
    kind: 'patch', shape: 0.45, r: { base: 0.14, plus: { trauma: 0.2, 'is.suction': 0.08 } },
    starts: [{ on: 'squeeze', when: { trauma: [0.35] }, sev: { base: 0.2, plus: { trauma: 0.7, 'is.suction': 0.25, 'skin.thin': 0.3 } } }],
    values: {
      purple: [[0, 0.45], [1, 0.8], [2, 0.85], [4, 0.6], [7, 0.32], [10, 0.1], [14, 0]],
      swelling: [[0, 0.3], [1, 0.3], [3, 0.1], [5, 0]],
      pigment: [[3, 0], [7, 0.22], [11, 0.12], [15, 0]], // the yellow-brown stage
    },
    body: { pain: [[0, 0.4], [2, 0.25], [5, 0]] },
  },
  // The follicle wall burst under the skin: red bump, then pus, then a brown mark, sometimes a pit.
  papule: {
    kind: 'papule', kindIf: ['pus', 0.25, 'pustule'], shape: 0, r: { base: 0.13, plus: { trauma: 0.1 } },
    starts: [{
      on: 'squeeze', when: { trauma: [0.2] },
      chance: { base: -0.1, plus: { trauma: 1.1, leftBehind: 0.2, irritated: 0.2, weakSkin: 0.15, openWound: 0.2 } },
      sev: { base: 0.3, plus: { trauma: 0.6, irritated: 0.15, openWound: 0.15 } },
    }],
    values: {
      redness: [[0, 0.3], [1, 0.7], [2, 1], [4, 0.9], [6, 0.6], [9, 0.25], [13, 0]],
      swelling: [[0, 0.15], [1, 0.6], [2, 1], [4, 0.8], [7, 0.3], [10, 0]],
      pus: [[1, 0], [2, 0.2], [3, 0.8], [5, 0.9], [7, 0.2], [8, 0]],
      crust: [[6, 0], [7.5, 0.5], [10, 0.25], [12, 0]],
    },
    speed: { base: 1, plus: { 'full.bpo': 0.2, 'on.antibioticCream': 0.15, 'full.antibioticOral': 0.25, irritated: -0.2, 'skin.steroid': -0.2 }, max: 2 },
    body: { pain: [[0, 0.3], [2, 0.6], [5, 0.4], [8, 0]] },
    rewind: 2,
    touch: [{ on: 'inject', when: { 'is.steroidInjection': [1] }, become: 'flattening' }],
    next: [
      { when: { 'me.age': [7] }, spawn: 'stain', sev: { base: 0.03, plus: { 'me.sev': 0.45, 'patient.skinTone': 0.35 }, times: { 'on.sunscreen': 0.55 } }, r: 0.95 },
      { when: { 'me.age': [9] }, chance: { base: -0.35, plus: { 'me.sev': 0.75, 'me.hits': 0.3 } }, spawn: 'pit', sev: { base: 0.2, plus: { 'me.sev': 0.6 } }, r: 0.6 },
    ],
  },
  // Deep rupture after a very hard push: a sore lump that needs weeks.
  nodule: {
    kind: 'nodule', shape: 0.15, r: { base: 0.3, plus: { trauma: 0.15 } },
    starts: [{ on: 'squeeze', when: { trauma: [0.8] }, chance: { base: 0.1, plus: { trauma: 0.4, hurt: 0.3 } }, sev: { base: 0.4, plus: { trauma: 0.4 } } }],
    values: {
      redness: [[0, 0.1], [2, 0.5], [4, 0.85], [9, 0.8], [16, 0.5], [26, 0.2], [36, 0]],
      swelling: [[0, 0.1], [2, 0.5], [4, 0.95], [9, 0.9], [16, 0.6], [26, 0.2], [34, 0]],
    },
    speed: { base: 1, plus: { 'full.antibioticOral': 0.25, irritated: -0.15 }, max: 2 },
    body: { pain: [[0, 0.3], [3, 0.8], [9, 0.6], [20, 0.1], [26, 0]] },
    rewind: 3,
    touch: [{ on: 'inject', when: { 'is.steroidInjection': [1] }, become: 'flattening' }],
    next: [
      { when: { 'me.age': [20] }, spawn: 'stain', sev: { base: 0.3, plus: { 'patient.skinTone': 0.4 }, times: { 'on.sunscreen': 0.55 } }, r: 0.8 },
      { when: { 'me.age': [22] }, chance: { base: 0.1, plus: { 'me.sev': 0.5 } }, spawn: 'pit', sev: { base: 0.3, plus: { 'me.sev': 0.5 } }, r: 0.5 },
    ],
  },
  // An injected steroid empties a swollen bump in two to three days.
  flattening: { kind: 'papule', shape: 0, blend: 3, values: {}, next: [{ when: { 'me.age': [3] }, spawn: 'stain', sev: { base: 0.1, plus: { 'patient.skinTone': 0.25 } }, r: 0.9 }] },
};
