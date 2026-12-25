// Answers the fact names used in the rule files, for one place on the skin at one moment.
//   patient.*  traits            rest.*   the patient's normal value in this zone     skin.*  slow quantities of this zone
//   on.<product> 0..1            days.<product> days in use      full.<product> on, once it has had time to work
//   act.* the action             is.<product or tool>            prep.<product> cleaned here today     has.<course> how many here
//   me.* the course itself       body.* and look.* the whole face, for what the patient says
//   any other name comes from rules/derived.js
import { clamp } from '../core/space.js';
import { derived } from './rules/derived.js';
import { products } from './rules/products.js';
import { amount } from './amount.js';
import { cmBetween, coverage, covers, vesselRisk } from './skinMap.js';

export const productById = Object.fromEntries(products.map((p) => [p.id, p]));
const HURT_DAYS = 3;

export function reader(ctx) {
  const { state, zone, at, action, lesion, extra } = ctx, memo = {};
  const reach = (spots) => {
    if (!spots) return 1; // swallowed: works everywhere
    if (at) return spots.some((s) => covers(s, at)) ? 1 : 0;
    let sum = 0; for (const s of spots) sum += coverage(zone, s); return Math.min(1, sum);
  };
  const on = (id) => {
    let x = 0;
    for (const e of state.regimen) if (e.product === id) x = Math.max(x, reach(e.spots));
    for (const e of state.once) if (e.product === id) x = Math.max(x, reach(e.spots));
    return x;
  };
  const daysOn = (id) => { const e = state.regimen.find((r) => r.product === id); return e ? state.day - e.since : 0; };
  const here = (l) => (at ? cmBetween(l, at) <= l.r + 0.12 : l.zone === zone || l.zone === 'face');
  const groups = {
    patient: (n) => Number(state.patient[n] ?? 0),
    rest: (n) => state.patient.rest[zone][n] ?? 0,
    skin: (n) => state.zones[zone][n],
    on, days: daysOn,
    full: (n) => on(n) * clamp(daysOn(n) / (productById[n].onset ?? 1)),
    act: (n) => Number(action?.[n] ?? 0),
    is: (n) => (action && (action.product ?? action.tool) === n ? 1 : 0),
    prep: (n) => (at && state.prep.some((p) => p.product === n && covers(p, at)) ? 1 : 0),
    has: (n) => { let c = 0; for (const l of state.lesions) if (l.rule === n && here(l)) c++; return c; },
    me: (n) => lesion[n] ?? 0,
    by: (n) => (lesion.by === n ? 1 : 0),
  };
  const single = {
    vessel: () => (at ? vesselRisk(at) : 0),
    // The patient is allergic to something in the product being used right now.
    allergic: () => (productById[action?.product]?.allergens.some((a) => state.patient.allergies.includes(a)) ? 1 : 0),
    // The product that caused this course is still being used on it.
    still: () => (lesion.by ? on(lesion.by) : 0),
    // How badly this very spot was squeezed during the last days.
    hurt: () => {
      let sum = 0;
      for (let i = state.log.length - 1; i >= 0 && state.day - state.log[i].day <= HURT_DAYS; i--) { const a = state.log[i]; if (a.type === 'squeeze' && cmBetween(a, at) < 0.4) sum += a.overshoot; }
      return clamp(sum / 2);
    },
    // Harsh products piled on top of each other on one day. Two strokes are still one layer.
    layers: () => {
      let n = 0; for (const e of state.once) if (productById[e.product].harsh && reach(e.spots) > 0.3) n++;
      return clamp((n - 2) / 5);
    },
  };
  const get = (name) => {
    if (name in memo) return memo[name];
    let x;
    if (extra && name in extra) x = extra[name];
    else if (single[name]) x = single[name]();
    else if (derived[name]) x = amount(derived[name], get);
    else {
      const dot = name.indexOf('.'), read = groups[name.slice(0, dot)];
      if (!read) throw new Error(`Unknown fact in the rules: ${name}`);
      x = read(name.slice(dot + 1));
    }
    if (!Number.isFinite(x)) throw new Error(`No value for this fact in the rules: ${name}`);
    return (memo[name] = x);
  };
  return get;
}
