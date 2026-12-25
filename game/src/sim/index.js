// What happens to the skin day after day. Pure functions on plain JSON state: no DOM, no Three.js, no Math.random.
// The medicine is in rules/*.js, the engine only follows it.
import { conditions } from './rules/conditions.js';
import { products as all } from './rules/products.js';
import { cases as patients } from './rules/cases.js';

export { createCase, apply, nextDay, runToResult } from './engine.js';
export { viewOf } from './view.js';
export { patientNote } from './note.js';
export { score } from './score.js';
export { runScenario, scenarioNames } from './scenarios.js';
export { conditions };
export const cases = patients.map(({ id, condition, variants }) => ({ id, condition, variants: variants.length }));
export const products = all.map(({ id, group, modes, price, allergens }) => ({ id, group, modes, price, allergens }));
