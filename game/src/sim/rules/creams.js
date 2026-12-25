// Reactions to what is put on the skin: too harsh, or an allergen, or steroid.
const cheeks = { nose: 0.3, cheekL: 1, cheekR: 1 };

export const creams = {
  // Harsh products piled up: burning red skin exactly where they were used, blisters when bad.
  irritantPatch: {
    kind: 'patch', shape: 0.25, r: { plus: { 'spot.r': 0.95 }, max: 3 },
    starts: [{ on: 'day', per: 'zone', at: 'spot', when: { 'skin.irritation': [0.5], 'has.irritantPatch': [0, 1] }, sev: { base: -0.2, plus: { 'skin.irritation': 1.15 } } }],
    values: {
      redness: [[0, 0.35], [1, 0.8], [3, 0.85], [6, 0.5], [10, 0.2], [15, 0]],
      swelling: [[0, 0.1], [1, 0.35], [3, 0.3], [6, 0.05], [8, 0]],
      crust: [[3, 0], [5, 0.3], [9, 0.15], [12, 0]],
      scale: [[1, 0], [3, 0.6], [7, 0.7], [12, 0.25], [16, 0]],
    },
    // While the skin is still being irritated it cannot get past its worst days.
    drift: { plus: { irritated: 0.13 } },
    hold: { at: 4, when: { 'skin.irritation': [0.42] } },
    spill: { scale: 1, swelling: 0.3 },
    body: { burn: [[0, 0.5], [1, 0.9], [4, 0.7], [9, 0.2], [13, 0]], itch: [[2, 0], [5, 0.4], [10, 0.2], [14, 0]] },
    next: [
      { when: { 'me.sev': [0.6], 'me.age': [1] }, spawn: 'irritantBlisters', sev: { plus: { 'me.sev': 0.9 } }, count: 4, spread: 0.7 },
      { when: { 'me.age': [8] }, spawn: 'stain', sev: { base: -0.05, plus: { 'patient.skinTone': 0.6, 'me.sev': 0.15 }, times: { 'on.sunscreen': 0.5 } }, r: 0.9 },
    ],
  },
  irritantBlisters: { kind: 'patch', shape: 0.3, r: 0.16, values: { blister: [[0, 0.5], [1, 0.8], [3, 0.4], [4, 0]], redness: [[0, 0.5], [3, 0.7], [8, 0.2], [11, 0]], crust: [[3, 0], [5, 0.6], [8, 0.3], [11, 0]] } },

  // Contact allergy: nothing on the first day, then a very itchy, swollen, weeping patch 24 to 72 hours after contact.
  allergicPatch: {
    kind: 'patch', shape: 0.4, r: { base: 0.15, plus: { 'act.r': 1 }, max: 3.2 },
    starts: [{ on: 'topical', when: { allergic: [1] }, sev: { base: 0.7, plus: { irritated: 0.2, 'has.allergicPatch': 0.2 } } }],
    rewind: 1,
    values: {
      redness: [[0, 0], [1, 0.25], [2, 0.8], [3, 1], [5, 0.85], [8, 0.4], [12, 0.12], [16, 0]],
      swelling: [[0, 0], [1, 0.12], [2, 0.65], [3, 0.8], [5, 0.5], [8, 0.1], [10, 0]],
      blister: [[1, 0], [2, 0.45], [3, 0.7], [5, 0.4], [7, 0]],
      crust: [[4, 0], [6, 0.45], [9, 0.25], [12, 0]],
      scale: [[4, 0], [7, 0.6], [11, 0.4], [16, 0]],
    },
    hold: { at: 4, when: { still: [0.5] } },
    spill: { swelling: 0.8, redness: 0.35, scale: 1 },
    body: { itch: [[0, 0], [1, 0.45], [2, 1], [5, 0.8], [9, 0.3], [14, 0]], burn: [[1, 0], [2, 0.35], [6, 0]], allergy: [[0, 0], [2, 0.4], [6, 0.3], [12, 0]] },
    next: [{ when: { 'me.age': [9] }, spawn: 'stain', sev: { base: -0.1, plus: { 'patient.skinTone': 0.55 }, times: { 'on.sunscreen': 0.5 } }, r: 0.8 }],
  },

  // Weeks of steroid on the face: small bumps on skin that has become thin.
  steroidBump: {
    kind: 'papule', kindIf: ['pus', 0.2, 'pustule'], shape: 0, r: 0.1,
    starts: [{ on: 'day', per: 'zone', at: 'random', when: { 'skin.steroid': [0.5], 'has.steroidBump': [0, 6] }, chance: 0.12, sev: 0.55 }],
    values: { redness: [[0, 0.4], [3, 0.9], [9, 0.7], [16, 0]], swelling: [[0, 0.3], [3, 0.8], [10, 0.3], [14, 0]], pus: [[2, 0], [4, 0.6], [8, 0.4], [11, 0]] },
  },
  // Stopping after the skin got used to it: fiery burning skin within days, for weeks to months. The nose is mostly spared.
  rebound: {
    place: 'face', zones: cheeks,
    starts: [{ on: 'day', per: 'face', by: ['mixedCream', 'steroidCream'], when: { 'skin.steroid': [0.35], steroidOn: [0, 0.05], 'has.rebound': [0, 1] }, sev: { base: 0, plus: { 'skin.steroid': 1.1, 'patient.fragile': 0.1 } } }],
    values: {
      redness: [[0, 0], [1, 0.05], [2, 0.2], [4, 0.75], [7, 1], [12, 0.9], [25, 0.6], [50, 0.35], [85, 0.12], [120, 0]],
      swelling: [[1, 0], [3, 0.3], [6, 0.65], [12, 0.45], [25, 0.12], [40, 0]],
      scale: [[4, 0], [9, 0.35], [18, 0.8], [35, 0.5], [70, 0.15], [100, 0]],
    },
    // Putting the cream back on hides it, and the flare starts over when it stops again.
    hold: { at: 2, when: { steroidOn: [0.3] } },
    speed: { base: 1, plus: { 'on.moisturizer': 0.1, irritated: -0.2 }, max: 2 },
    body: { burn: [[0, 0], [2, 0.3], [5, 0.95], [14, 0.7], [40, 0.2], [70, 0]], itch: [[4, 0], [10, 0.5], [30, 0.5], [70, 0.1], [90, 0]] },
    next: [
      { when: { 'me.age': [5], 'me.sev': [0.5] }, spawn: 'weeping', sev: { plus: { 'me.sev': 0.8 } }, count: 3, spread: 1 },
      { when: { 'me.age': [6], 'by.mixedCream': [1] }, spawn: 'steroidBump', sev: 0.7, count: 8, spread: 1 },
    ],
  },
  weeping: { kind: 'patch', shape: 0.6, r: 0.5, values: { blister: [[0, 0.2], [2, 0.45], [5, 0.2], [7, 0]], crust: [[3, 0], [6, 0.4], [12, 0.2], [16, 0]], redness: [[0, 0.4], [5, 0.5], [14, 0.2], [22, 0]] } },
};
