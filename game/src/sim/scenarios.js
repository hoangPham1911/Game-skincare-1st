// Fixed stories for the picture tests. Each one is played with ordinary actions; where luck matters, the first seed with that luck is used.
import { apply, createCase, nextDay } from './engine.js';

const NOSE = { u: 0.47, v: 0.43 }, CHEEK = { u: 0.87, v: 0.46 };
const squeeze = (o) => ({ type: 'squeeze', tool: 'extractor', poreId: 1, force: 0.55, overshoot: 0, angle: 1, extracted: 0.95, ...NOSE, ...o });
const rough = (o) => squeeze({ tool: 'finger', force: 1, overshoot: 1, angle: 0.3, extracted: 0.3, ...o });
const daily = (product, at = NOSE, r = 1.4) => ({ type: 'topical', product, mode: 'daily', r, ...at });
const has = (rule) => (days) => days.some((s) => s.lesions.some((l) => l.rule === rule));

// steps: { day: [actions] }. days: how long to play. until: the luck the story needs.
const stories = {
  goodSqueeze: { days: 40, steps: { 0: [squeeze(), squeeze({ u: 0.49, v: 0.4, poreId: 2 }), squeeze({ u: 0.53, v: 0.42, poreId: 3 })] } },
  overSqueeze: { days: 200, steps: { 0: [squeeze({ force: 1, overshoot: 0.85, angle: 0.4, extracted: 0.4 })] }, until: (d) => has('papule')(d) && has('pit')(d) && !has('nodule')(d) && !has('infection')(d) },
  infection: { days: 60, steps: { 0: [rough(), rough()], 1: [rough(), rough()], 2: [rough()] }, until: (d) => has('infection')(d) && has('abscessOpen')(d) },
  irritation: { days: 60, steps: { 0: [daily('retinoid', CHEEK), daily('bpo', CHEEK), daily('bha', CHEEK)], 9: ['retinoid', 'bpo', 'bha'].map((product) => ({ type: 'stop', product })) } },
  allergy: { days: 40, steps: { 0: [{ type: 'topical', product: 'antibioticCream', mode: 'once', r: 1.2, ...CHEEK }] }, until: has('allergicPatch') },
  steroidCream: { days: 240, steps: { 0: [daily('steroidCream', CHEEK, 2), daily('steroidCream', { u: 0.13, v: 0.46 }, 2), daily('steroidCream', NOSE, 1.6)], 75: [{ type: 'stop', product: 'steroidCream' }] } },
  steroidInjection: {
    days: 200, until: (d) => has('dent')(d) && d[1].lesions.some((l) => l.rule === 'papule' && l.sev > 0.6) && !has('nodule')(d) && !has('infection')(d),
    steps: { 0: [squeeze({ ...CHEEK, poreId: -1, force: 1, overshoot: 0.7, angle: 0.4, extracted: 0 })], 2: [{ type: 'inject', product: 'steroidInjection', dose: 0.8, ...CHEEK }] },
  },
  filler: { days: 200, steps: { 0: [{ type: 'inject', product: 'filler', dose: 0.8, u: 0.5, v: 0.43 }] }, until: has('deadSkin') },
  peelDeep: { days: 200, steps: { 0: [{ type: 'peel', product: 'peelDeep', r: 1.6, ...CHEEK }] } },
  laser: { days: 240, steps: { 0: [{ type: 'laser', energy: 0.95, r: 1.1, ...CHEEK }] }, until: has('paleSpot') },
  anaphylaxis: { days: 0, steps: { 0: [{ type: 'oral', product: 'antibioticOral', mode: 'once' }] } },
  drugReaction: { days: 40, steps: { 0: [{ type: 'oral', product: 'antibioticOral', mode: 'daily' }] }, until: has('drugReaction') },
};
export const scenarioNames = Object.keys(stories);

export function playSteps(caseId, seed, steps, days) {
  const out = [createCase(caseId, { seed })];
  for (let day = 0; ; day++) {
    for (const a of steps[day] ?? []) out[day] = apply(out[day], a);
    if (day >= days || out[day].flags.emergency || out[day].flags.referred) return out;
    out.push(nextDay(out[day]));
  }
}
// All day states of one story, day 0 first.
export function runScenario(name, { seed: only } = {}) {
  const { steps, days, until = () => true } = stories[name];
  if (only !== undefined) return playSteps('blackheads', only, steps, days);
  for (let seed = 1; seed <= 3000; seed++) {
    const states = playSteps('blackheads', seed, steps, days);
    if (until(states) && (name === 'anaphylaxis' || name === 'drugReaction' || !states.at(-1).flags.emergency)) return states;
  }
  throw new Error(`No seed gives this story: ${name}`);
}
