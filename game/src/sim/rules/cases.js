// The patients. The seed picks one of the variants. All are fictional adults.
// skinTone: 0 very fair .. 1 very dark. rest: what is normal for this patient in each zone.
// budget (dong) and par (days) come from src/sim/tools/findPar.js, see tests/sim.test.js.
const rest = (nose, cheek) => ({ nose, cheekL: cheek, cheekR: cheek });

export const cases = [{
  id: 'blackheads',
  condition: 'blackheads',
  referIsRight: false,
  start: { clog: 0.9 },
  // Pores that have to be cleared by hand to count as a clean nose.
  targets: 8,
  goal: {
    load: 0.45,
    lesion: { redness: 0.25, swelling: 0.15, pus: 0.05, blister: 0.05, purple: 0.12, blanch: 0.15, necrosis: 0.02, ulcer: 0.02, crust: 0.08, pigment: 0.3, scar: 0.15 },
    zone: { redness: 0.24, scale: 0.24, swelling: 0.1, thinner: 0.15 },
  },
  variants: [
    {
      id: 'minh', age: 24, skinTone: 0.35, allergies: ['penicillin', 'neomycin'], keloid: false, fragile: 0,
      rest: rest({ oil: 0.7, redness: 0.12, thin: 0 }, { oil: 0.35, redness: 0.08, thin: 0 }),
      note: ['allergyPenicillin', 'allergyNeomycin', 'keloidNo', 'medicineNone', 'mixedCreamNever'], says: ['minh1', 'minh2'],
      budget: 480000, par: 21,
    },
    {
      id: 'thao', age: 33, skinTone: 0.75, allergies: ['neomycin'], keloid: true, fragile: 0,
      rest: rest({ oil: 0.6, redness: 0.07, thin: 0 }, { oil: 0.3, redness: 0.05, thin: 0 }),
      note: ['allergyNeomycin', 'keloidYes', 'medicineIron', 'mixedCreamNever'], says: ['thao1', 'thao2'],
      budget: 480000, par: 21,
    },
    {
      id: 'khoa', age: 41, skinTone: 0.5, allergies: ['penicillin', 'fragrance'], keloid: false, fragile: 0.7,
      rest: rest({ oil: 0.5, redness: 0.16, thin: 0.12 }, { oil: 0.28, redness: 0.17, thin: 0.22 }),
      note: ['allergyPenicillin', 'allergyFragrance', 'keloidNo', 'medicineBloodPressure', 'mixedCreamPast'], says: ['khoa1', 'khoa2'],
      budget: 480000, par: 21,
    },
  ],
}];
