// The picture of one day that the rest of the game draws. Shape: docs/modules.md, "View".
import { holds } from './amount.js';
import { caseById } from './engine.js';
import { look, poreLoad } from './look.js';
import { mostLines, says } from './rules/says.js';

export function viewOf(state) {
  const seen = look(state);
  return {
    day: state.day, lesions: seen.lesions, zones: seen.zones,
    pores: Object.fromEntries(Object.entries(state.pores).map(([id, p]) => [id, { plug: p.plug * p.full, open: p.open }])),
    clog: seen.clog, // multiply the plugs of all other pores in the zone by this
    skinTone: state.patient.skinTone,
    body: seen.body, says: linesFor(state, seen),
    flags: { ...state.flags }, regimen: state.regimen.map(({ product, mode }) => ({ product, mode })), cost: state.cost,
  };
}

function linesFor(state, seen) {
  const most = (f, of = seen.lesions) => of.reduce((m, l) => Math.max(m, l[f]), 0), zone = (f) => most(f, Object.values(seen.zones));
  const purple = seen.lesions.reduce((a, l) => (l.purple > (a?.purple ?? 0) ? l : a), null), { emergency, detail } = state.flags;
  const theCase = caseById(state.caseId);
  const extra = {
    'look.r': () => purple?.r ?? 0, 'look.blanchNow': () => (purple && purple.purple > 0.1 ? purple.blanch : 0),
    'look.sunken': () => Math.max(0, ...seen.lesions.map((l) => -l.scar)), 'look.raised': () => most('scar'),
    'look.zoneSwelling': () => zone('swelling'), 'look.zoneScale': () => zone('scale'), 'look.zoneRedness': () => zone('redness'),
    'look.calm': () => seen.calm, 'look.thinner': () => seen.thinner,
    'emergency.behindEye': () => Number(detail === 'behindEye'),
    load: () => (theCase.targets ? poreLoad(state, theCase.targets) : 1),
  };
  const get = (name) => {
    if (extra[name]) return extra[name]();
    const [group, key] = name.split('.');
    if (group === 'body') return seen.body[key];
    if (group === 'emergency') return Number(emergency === key);
    return most(key);
  };
  const lines = [], topics = new Set();
  for (const s of says) {
    if (lines.length >= mostLines || (lines.length && s.topic === 'mood') || topics.has('emergency')) break;
    if (topics.has(s.topic) || !holds(s.when, get)) continue;
    topics.add(s.topic); lines.push(`sim.says.${s.id}.${1 + ((state.day + state.seed) % s.lines)}`);
  }
  return lines;
}
