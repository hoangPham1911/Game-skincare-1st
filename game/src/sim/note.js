import { caseById, variantFor } from './engine.js';

// The paper on the desk. Every trait that can change the result is on it, nothing is hidden.
// Pass the same seed as createCase: the seed decides which patient sits in the chair.
export function patientNote(caseId, { seed = 1 } = {}) {
  const v = variantFor(caseById(caseId), seed);
  return {
    variant: v.id, nameKey: `sim.patients.${v.id}`, age: v.age, skinTone: v.skinTone, allergies: [...v.allergies],
    items: v.note.map((n) => `sim.note.${n}`), says: v.says.map((n) => `sim.intro.${n}`),
  };
}
