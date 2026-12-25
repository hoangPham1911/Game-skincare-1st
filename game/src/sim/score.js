// The end of a case: which stars were earned. Judged on where the skin really ends up, not on the day the player stopped looking.
import { caseById, isOver, runToResult, variantFor } from './engine.js';
import { FIELDS, look, poreLoad } from './look.js';

export function goalReached(state) {
  const theCase = caseById(state.caseId), { goal, targets } = theCase;
  if (isOver(state) || (goal.load !== undefined && poreLoad(state, targets) > goal.load)) return false;
  const seen = look(state);
  if (seen.thinner > goal.zone.thinner) return false;
  for (const l of seen.lesions) for (const f of FIELDS) if (Math.abs(l[f]) > goal.lesion[f]) return false;
  for (const z of Object.values(seen.zones)) for (const f of ['redness', 'scale', 'swelling']) if (z[f] > goal.zone[f]) return false;
  return true;
}
// First day from which the skin stays at the goal until the end, or null.
export function recoveryDay(states) {
  let day = null;
  for (let i = states.length - 1; i >= 0 && goalReached(states[i]); i--) day = states[i].day;
  return day;
}
export function score(states, diagnosis) {
  const last = states[states.length - 1], theCase = caseById(last.caseId), { budget, par } = variantFor(theCase, last.seed);
  const all = isOver(last) || last.flags.stable ? states : [...states, ...runToResult(last)], end = all[all.length - 1];
  const emergency = !!end.flags.emergency, sentRight = end.flags.referred && theCase.referIsRight;
  const day = sentRight ? end.day : recoveryDay(all), passed = day !== null && !emergency;
  const stars = {
    cost: passed && last.cost <= budget,
    recovery: passed && day <= par,
    diagnosis: !emergency && diagnosis === theCase.condition,
  };
  const outcome = emergency ? 'emergency' : end.flags.referred ? 'referred' : passed ? 'healed' : 'notHealed';
  return { answer: theCase.condition, guessed: diagnosis, stars, outcome };
}
