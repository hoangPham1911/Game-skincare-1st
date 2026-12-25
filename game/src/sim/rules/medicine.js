// Reactions of the whole body to a swallowed medicine.
const everywhere = { nose: 1, cheekL: 1, cheekR: 1 };

export const medicine = {
  // Within minutes of swallowing something the patient is allergic to.
  anaphylaxis: {
    place: 'face', zones: everywhere,
    starts: [{ on: 'oral', when: { allergic: [1] }, sev: 1, emergency: 'anaphylaxis' }],
    values: { redness: [[0, 0.75]], swelling: [[0, 0.9]] },
    body: { allergy: [[0, 1]], itch: [[0, 0.7]] },
  },
  // Very rare. Silent for 4 to 28 days, then like flu, then painful rash and skin that comes off.
  drugReaction: {
    place: 'face', zones: everywhere,
    starts: ['antibioticOral', 'antifungalOral', 'isotretinoin'].map((id, i) => (
      { on: 'oral', when: { [`is.${id}`]: [1], allergic: [0, 1], 'has.drugReaction': [0, 1] }, chance: [0.02, 0.015, 0.006][i], delay: [4, 28], sev: 1 })),
    values: { redness: [[1, 0], [2, 0.35], [3, 0.8], [4, 1]], swelling: [[1, 0], [3, 0.4], [4, 0.6]] },
    body: { fever: [[0, 0.55], [1, 0.8], [3, 0.95]], pain: [[0, 0.3], [2, 0.6], [4, 1]], burn: [[1, 0], [3, 0.8]] },
    next: [
      { when: { 'me.age': [2] }, spawn: 'peelingSkin', sev: 1, count: 5, spread: 1 },
      { when: { 'me.age': [4] }, emergency: 'skinLoss' },
    ],
  },
  peelingSkin: { kind: 'wound', shape: 0.6, r: 0.7, values: { purple: [[0, 0.4], [1, 0.6]], redness: [[0, 0.7], [2, 1]], blister: [[0, 0.1], [1, 0.7], [2, 0.9]], ulcer: [[1, 0], [2, 0.6]] } },
};
