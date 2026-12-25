// Injections. The dose is never shown to the player, it only sets the odds and the size of what follows.
export const needles = {
  prick: { kind: 'pore', shape: 0, r: 0.05, starts: [{ on: 'inject', sev: 0.7 }], values: { redness: [[0, 0.8], [1, 0.3], [2, 0]], purple: [[0, 0.3], [1, 0.3], [3, 0]] }, body: { pain: [[0, 0.3], [1, 0]] } },

  // Steroid eats the fat under the skin: nothing for two weeks, then a dent with a pale patch.
  dent: {
    keepAge: true,
    kind: 'patch', shape: 0.2, r: { base: 0.3, plus: { 'act.dose': 0.35 } },
    starts: [{ on: 'inject', when: { 'is.steroidInjection': [1] }, chance: { base: 0.4, plus: { 'act.dose': 0.6, 'skin.thin': 0.3 } }, sev: { base: 0.3, plus: { 'act.dose': 0.65, 'skin.thin': 0.2 } } }],
    values: {
      scar: [[0, 0], [14, 0], [21, -0.2], [30, -0.55], [45, -0.9], [70, -1], [180, -0.85], [280, -0.8]],
      blanch: [[0, 0], [14, 0], [24, 0.3], [40, 0.65], [80, 0.65], [180, 0.4], [280, 0.35]],
    },
  },

  // Filler that stayed out of the vessels: a soft bump and some bruising.
  fillerBump: {
    kind: 'nodule', shape: 0.2, r: { base: 0.35, plus: { 'act.dose': 0.35 } },
    starts: [{ on: 'inject', when: { 'is.filler': [1] }, sev: { base: 0.4, plus: { 'act.dose': 0.5 } } }],
    values: { swelling: [[0, 0.5], [2, 0.6], [7, 0.32], [30, 0.25], [150, 0.15], [280, 0]], redness: [[0, 0.3], [2, 0.15], [5, 0]], purple: [[0, 0.1], [1, 0.4], [4, 0.25], [9, 0]] },
    body: { pain: [[0, 0.3], [3, 0]] },
  },
  // Filler inside an artery. White at once, a net of purple by day 1 to 3, small pustules about day 3, black skin from day 5.
  occlusion: {
    kind: 'patch', shape: 1, r: { base: 0.9, plus: { 'act.dose': 0.7 } },
    starts: [{
      on: 'inject', when: { 'is.filler': [1], vessel: [0.05] },
      chance: { base: 0.25, plus: { 'act.dose': 0.4 }, by: ['vessel'] },
      sev: { base: 0.35, plus: { 'act.dose': 0.45, vessel: 0.25 } },
      emergency: { kind: 'vision', chance: { base: 0.05, plus: { 'act.dose': 0.12 }, by: ['vessel'] } },
    }],
    values: {
      blanch: [[0, 1], [1, 0.4], [2, 0.18], [3, 0]],
      purple: [[0, 0.25], [1, 0.8], [2, 1], [3, 0.95], [5, 0.7], [8, 0.35], [14, 0.1], [20, 0]],
      redness: [[0, 0], [2, 0.25], [5, 0.5], [12, 0.5], [25, 0.3], [45, 0.12], [70, 0]],
      swelling: [[0, 0.25], [2, 0.45], [5, 0.5], [9, 0.3], [16, 0]],
    },
    spill: { swelling: 0.6 },
    body: { pain: [[0, 0.95], [1, 0.6], [3, 0.6], [6, 0.8], [12, 0.4], [25, 0]] },
    next: [
      { when: { 'me.age': [3] }, spawn: 'smallPustule', sev: { base: 0.3, plus: { 'me.sev': 0.6 } }, count: 6, spread: 0.6 },
      { when: { 'me.age': [4], 'me.sev': [0.55] }, spawn: 'deadSkin', sev: { base: 0.1, plus: { 'me.sev': 0.9 } }, r: 0.55 },
    ],
  },
  smallPustule: { kind: 'pustule', shape: 0, r: 0.07, values: { pus: [[0, 0.7], [1, 0.9], [3, 0.5], [5, 0]], redness: [[0, 0.6], [3, 0.5], [7, 0]], swelling: [[0, 0.4], [2, 0.4], [5, 0]] } },
  // Starts on day 4 after the injection: ages here are 4 days behind.
  deadSkin: {
    kind: 'wound', shape: 0.7,
    values: {
      necrosis: [[0, 0.05], [1, 0.55], [3, 1], [6, 1], [10, 0.7], [16, 0.25], [22, 0]],
      blister: [[0, 0.15], [1, 0.4], [2, 0.3], [4, 0]],
      ulcer: [[1, 0.05], [3, 0.4], [6, 0.95], [10, 0.85], [16, 0.5], [24, 0.15], [32, 0]],
      crust: [[2, 0], [5, 0.3], [9, 0.75], [15, 0.9], [22, 0.6], [32, 0.15], [38, 0]],
      redness: [[0, 0.3], [4, 0.7], [16, 0.6], [32, 0.45], [60, 0.25], [110, 0.05], [140, 0]],
      swelling: [[0, 0.3], [4, 0.5], [12, 0.2], [20, 0]],
      scar: [[12, 0], [24, -0.35], [45, -0.7], [90, -0.95], [160, -0.9]],
      blanch: [[60, 0], [120, 0.25], [200, 0.25]],
    },
    speed: { base: 1, plus: { irritated: -0.15, 'skin.steroid': -0.2 } },
    body: { pain: [[0, 0.6], [4, 0.7], [14, 0.3], [25, 0]] },
    next: [
      { when: { 'me.age': [24] }, spawn: 'stain', sev: { base: 0.25, plus: { 'patient.skinTone': 0.55 }, times: { 'on.sunscreen': 0.55 } }, r: 1.15 },
      { when: { 'me.age': [26], 'patient.keloid': [1] }, chance: 0.6, spawn: 'raisedScar', sev: 0.9, r: 0.6 },
    ],
  },
};
