// What is left behind.
export const marks = {
  // Brown mark after inflammation. Flat, fades over months, longer on darker skin and without sunscreen.
  stain: {
    rewind: 9,
    kind: 'patch', shape: 0.3, r: 0.2,
    values: { pigment: [[0, 0], [3, 0.45], [9, 1], [30, 0.8], [75, 0.4], [120, 0.12], [150, 0]] },
    speed: { base: 1.1, plus: { 'patient.skinTone': -0.45, 'on.sunscreen': 0.35, 'on.azelaic': 0.2, 'on.retinoid': 0.15, 'on.mixedCream': 0.3 }, min: 0.5, max: 2 },
  },
  // Lost tissue: a pit that does not fill again.
  pit: { keepAge: true, kind: 'patch', shape: 0.35, r: 0.12, values: { scar: [[0, 0], [7, -0.35], [21, -0.75], [50, -1]], redness: [[0, 0.2], [20, 0.25], [50, 0.08], [80, 0]] } },
  // Raised scar in someone who makes them: grows for months.
  raisedScar: {
    keepAge: true,
    kind: 'nodule', shape: 0.3, r: 0.3, size: [[0, 1], [60, 1.1], [200, 1.45]],
    values: { scar: [[0, 0], [21, 0.05], [45, 0.35], [90, 0.75], [180, 1]], redness: [[14, 0], [45, 0.35], [120, 0.35], [200, 0.2]] },
    body: { itch: [[20, 0], [60, 0.3], [160, 0.15], [200, 0]] },
  },
};
