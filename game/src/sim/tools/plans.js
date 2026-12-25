// Plausible ways to treat the nose, from careful to careless. Used by findPar.js and by the tests.
import { apply, createCase, runToResult } from '../engine.js';
import { recoveryDay } from '../score.js';

const NOSE = { u: 0.5, v: 0.44, r: 1.6 };
// Pores spread over the nose, far enough apart to count as different places.
const pore = (i) => ({ poreId: 100 + i, u: 0.5 + 0.032 * ((i % 5) - 2), v: 0.4 + 0.04 * Math.floor(i / 5) });
const press = (n, how) => Array.from({ length: n }, (_, i) => ({ type: 'squeeze', plug: 0.8, ...pore(i), ...how }));
const clean = { type: 'clean', product: 'antiseptic', ...NOSE, r: 2.5 };
const steady = { tool: 'extractor', force: 0.55, overshoot: 0, angle: 0.95, extracted: 0.9 };
const shaky = { tool: 'extractor', force: 0.65, overshoot: 0.12, angle: 0.8, extracted: 0.75 };
const nails = { tool: 'finger', force: 1, overshoot: 0.7, angle: 0.4, extracted: 0.5 };

export const byHand = {
  none: [],
  steady4: [clean, ...press(4, steady)], steady8: [clean, ...press(8, steady)], steady12: [clean, ...press(12, steady)],
  steadyUnclean8: press(8, steady), shaky8: [clean, ...press(8, shaky)], nails8: press(8, nails),
};
const creams = ['bha', 'bpo', 'retinoid', 'azelaic', 'moisturizer', 'sunscreen', 'cleanser', 'steroidCream', 'mixedCream', 'antibioticCream'];
const subsets = (list, most) => list.reduce((out, x) => [...out, ...out.filter((s) => s.length < most).map((s) => [...s, x])], [[]]);
export const atHome = [...subsets(creams, 3), ['isotretinoin'], ['antibioticOral'], ['antifungal'], ['antiviralCream'], ['antihistamine']];
export const extras = {
  none: [], peelLight: [{ type: 'peel', product: 'peelLight', ...NOSE }], peelDeep: [{ type: 'peel', product: 'peelDeep', ...NOSE }],
  laser: [{ type: 'laser', energy: 0.6, ...NOSE }], led: [{ type: 'led' }], filler: [{ type: 'inject', product: 'filler', dose: 0.5, ...NOSE }], steroidInjection: [{ type: 'inject', product: 'steroidInjection', dose: 0.5, ...NOSE }],
};
const ORAL = new Set(['isotretinoin', 'antibioticOral', 'antihistamine']);

export function play(caseId, seed, { hand = 'none', home = [], extra = 'none' }) {
  let s = createCase(caseId, { seed });
  for (const a of [...byHand[hand], ...extras[extra], ...home.map((product) => ({ type: ORAL.has(product) ? 'oral' : 'topical', product, mode: 'daily', ...NOSE }))]) s = apply(s, a);
  const states = [s, ...runToResult(s)], end = states.at(-1);
  return { states, cost: s.cost, day: recoveryDay(states), end: end.flags.emergency ?? (end.flags.stable ? 'settled' : 'open'), last: end.day };
}
export function* allPlans() {
  for (const hand in byHand) for (const home of atHome) yield { hand, home, extra: 'none' };
  for (const extra in extras) if (extra !== 'none') for (const hand of ['none', 'steady8']) for (const home of [[], ['bha'], ['retinoid'], ['bpo']]) yield { hand, home, extra };
}
export const nameOf = (p) => [p.hand, p.home.join('+') || '-', p.extra].join(' / ');
