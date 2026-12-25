// Peels and laser.
const actionSpot = { plus: { 'act.r': 1 }, max: 3.5 };

export const burns = {
  // Light peel: redness gone within 48 hours, then it flakes like after a sunburn.
  lightPeel: {
    kind: 'patch', shape: 0.2, r: actionSpot,
    starts: [{ on: 'peel', when: { 'is.peelLight': [1] }, sev: { base: 0.75, plus: { irritated: 0.25 } } }],
    values: { redness: [[0, 0.5], [1, 0.28], [2, 0]], swelling: [[0, 0.12], [1, 0.08], [2, 0]], scale: [[1, 0], [2, 0.35], [4, 0.55], [6, 0.25], [8, 0]] },
    spill: { scale: 1 },
    body: { burn: [[0, 0.5], [1, 0.25], [2, 0]] },
  },
  // Deep peel: white frost, then swollen and crusted for about a week, pink for weeks.
  deepPeel: {
    kind: 'patch', shape: 0.3, r: actionSpot,
    starts: [
      { on: 'peel', when: { 'is.peelDeep': [1] }, sev: { base: 0.75, plus: { peelTooDeep: 0.4, irritated: 0.15 } } },
      { on: 'peel', when: { 'is.peelLight': [1], peelTooDeep: [0.12] }, sev: { base: 0.3, plus: { peelTooDeep: 0.6 } } },
    ],
    values: {
      blanch: [[0, 0.9], [1, 0.15], [2, 0]],
      redness: [[0, 0.4], [1, 0.9], [3, 0.95], [7, 0.65], [14, 0.4], [30, 0.2], [50, 0.05], [62, 0]],
      swelling: [[0, 0.3], [1, 0.6], [2, 0.65], [4, 0.35], [7, 0.05], [8, 0]],
      blister: [[0, 0], [1, 0.25], [2, 0.2], [4, 0]],
      crust: [[1, 0], [2, 0.35], [4, 0.8], [6, 0.7], [8, 0.3], [10, 0]],
      scale: [[4, 0], [7, 0.6], [10, 0.35], [14, 0]],
    },
    spill: { scale: 1, swelling: 0.6 },
    touch: [{ on: 'squeeze', hit: 0.5 }], // picking at the crust
    body: { burn: [[0, 0.9], [2, 0.7], [6, 0.3], [10, 0]], itch: [[4, 0], [7, 0.4], [12, 0]] },
    next: [
      { when: { 'me.age': [20] }, spawn: 'stain', sev: { base: -0.1, plus: { 'patient.skinTone': 0.95, 'me.sev': 0.1 }, times: { 'on.sunscreen': 0.5 } }, r: 0.95 },
      { when: { 'me.age': [12] }, chance: { base: -0.6, plus: { 'me.sev': 0.75, 'me.hits': 0.6 } }, spawn: 'pit', sev: 0.6, r: 0.3 },
      { when: { 'me.age': [14], 'patient.keloid': [1] }, chance: { base: 0.1, plus: { 'me.sev': 0.5 } }, spawn: 'raisedScar', sev: 0.7, r: 0.35 },
    ],
  },
  // Laser within what the skin can take: red for about four days.
  laserRed: {
    kind: 'patch', shape: 0.1, r: actionSpot,
    starts: [{ on: 'laser', sev: { base: 0.3, plus: { 'act.energy': 0.6 } } }],
    values: { redness: [[0, 0.7], [1, 0.6], [2, 0.35], [4, 0]], swelling: [[0, 0.2], [1, 0.2], [2, 0]] },
    body: { burn: [[0, 0.5], [1, 0.3], [3, 0]] },
  },
  // Too much energy for this skin: blisters, crust, then months of dark and pale patches.
  laserBurn: {
    kind: 'patch', shape: 0.35, r: actionSpot,
    starts: [{ on: 'laser', when: { heat: [0.03] }, sev: { base: 0.3, plus: { heat: 1.5 } } }],
    values: {
      redness: [[0, 0.7], [1, 1], [4, 0.85], [9, 0.55], [16, 0.35], [30, 0.12], [45, 0]],
      swelling: [[0, 0.3], [1, 0.55], [3, 0.35], [6, 0]],
      blister: [[0, 0.35], [1, 1], [2, 0.8], [3, 0.35], [5, 0]],
      crust: [[1, 0], [3, 0.6], [5, 0.95], [9, 0.55], [13, 0]],
    },
    spill: { swelling: 0.5 },
    touch: [{ on: 'squeeze', hit: 0.5 }],
    body: { burn: [[0, 0.8], [1, 0.9], [4, 0.4], [9, 0]], pain: [[0, 0.7], [2, 0.5], [7, 0]] },
    next: [
      { when: { 'me.age': [14] }, spawn: 'stain', sev: { base: 0.15, plus: { 'patient.skinTone': 0.8 }, times: { 'on.sunscreen': 0.55 } }, r: 1 },
      { when: { 'me.age': [28], 'me.sev': [0.5] }, chance: { base: -0.2, plus: { 'me.sev': 0.7, 'patient.skinTone': 0.6 } }, spawn: 'paleSpot', sev: { base: 0.3, plus: { 'patient.skinTone': 0.6 } }, r: 0.7 },
      { when: { 'me.age': [12], 'me.sev': [0.7] }, chance: { base: -0.4, plus: { 'me.sev': 0.8, 'me.hits': 0.4 } }, spawn: 'pit', sev: 0.6, r: 0.45 },
      { when: { 'me.age': [14], 'patient.keloid': [1] }, chance: { base: 0.2, plus: { 'me.sev': 0.5 } }, spawn: 'raisedScar', sev: 0.8, r: 0.5 },
    ],
  },
  // Colour lost after a burn. Shows after one to three months, may stay.
  paleSpot: { kind: 'patch', shape: 0.45, r: 0.5, values: { blanch: [[0, 0], [14, 0.3], [45, 0.8], [110, 0.75], [200, 0.55]] } },
};
