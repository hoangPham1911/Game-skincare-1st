// Moves the skin from one day to the next by following the rule files. Pure functions: a state goes in, a new state comes out.
import { clamp, lerp } from '../core/space.js';
import { amount, holds, roll, stillToCome } from './amount.js';
import { productById, reader } from './facts.js';
import { BODY, FIELDS, lesionValues, look } from './look.js';
import { cmBetween, coverage, zoneAt, ZONE_IDS } from './skinMap.js';
import { cases } from './rules/cases.js';
import { courses, startsOn } from './rules/index.js';
import { jolts, poreClosing, poreRefill, quantities, usualPlug, zones } from './rules/skin.js';

const MOST_LESIONS = 60, MOST_SPOTS = 6;
const STILL = 0.002, STILL_DAYS = 2; // settled: nothing moves more than this for so many days
const LONGEST = 340; // no rule runs longer than this after the last treatment

export const caseById = (id) => { const c = cases.find((x) => x.id === id); if (!c) throw new Error(`Unknown case: ${id}`); return c; };
export const variantFor = (theCase, seed) => theCase.variants[(((Math.round(seed) - 1) % theCase.variants.length) + theCase.variants.length) % theCase.variants.length];
export const isOver = (state) => !!state.flags.emergency || state.flags.referred;

export function createCase(caseId, { seed = 1 } = {}) {
  const theCase = caseById(caseId), v = variantFor(theCase, seed);
  const state = {
    caseId, seed, variant: v.id, day: 0, lastTreated: 0,
    patient: { skinTone: v.skinTone, allergies: v.allergies, keloid: v.keloid, fragile: v.fragile, rest: v.rest },
    zones: {}, pores: {}, lesions: [], nextId: 1,
    regimen: [], once: [], prep: [], stopped: {}, log: [], paid: {}, cost: 0, quietDays: 0,
    flags: { emergency: null, stable: false, referred: false },
  };
  for (const z of ZONE_IDS) {
    const get = reader({ state, zone: z }); state.zones[z] = {};
    for (const q in quantities) state.zones[z][q] = quantities[q].start === 'case' ? theCase.start[q] : amount(quantities[q].start, get);
  }
  return state;
}
// Copies only what changes. Nested objects are always replaced, never edited, so states may share them.
const copy = (s) => ({ ...s, flags: { ...s.flags }, zones: { ...s.zones }, pores: { ...s.pores } });

/* ---------- treating ---------- */
const num = (x, fallback, lo = 0, hi = 1) => (Number.isFinite(x) ? clamp(x, lo, hi) : fallback);
const PRODUCT_OF = { laser: 'laser', led: 'led', refer: 'referHospital' };
function tidy(action) {
  const a = { ...action, product: action.product ?? PRODUCT_OF[action.type] ?? action.tool };
  a.u = num(a.u, 0.5); a.v = num(a.v, 0.45); a.r = num(a.r, 1.2, 0.05, 4);
  if (a.type === 'squeeze') { a.force = num(a.force, 0.5); a.overshoot = num(a.overshoot, 0); a.angle = num(a.angle, 1); a.extracted = num(a.extracted, 0); }
  if (a.type === 'inject') a.dose = num(a.dose, 0.5);
  if (a.type === 'laser') a.energy = num(a.energy, 0.5);
  return a;
}
export function apply(state, rawAction) {
  const s = copy(state);
  if (isOver(state)) return s;
  const a = tidy(rawAction), product = productById[a.product];
  if (!product) throw new Error(`Unknown product: ${a.product}`);
  s.log = [...state.log, { day: s.day, ...a }]; s.lastTreated = s.day; s.quietDays = 0; s.flags.stable = false;
  if (a.type === 'stop') {
    s.regimen = state.regimen.filter((e) => e.product !== a.product); s.stopped = { ...state.stopped, [a.product]: s.day };
    return s;
  }
  pay(s, product);
  if (a.type === 'refer') { s.flags.referred = true; return s; }
  const spot = { u: a.u, v: a.v, r: a.r };
  if (a.type === 'topical' || a.type === 'oral') use(s, a, a.type === 'oral' ? null : spot);
  if (a.type === 'clean') s.prep = [...state.prep, { product: a.product, ...spot }];
  if (a.type === 'squeeze') {
    // One gesture costs once and causes at most one injury, even across many pores.
    emptyPore(s, a);
    for (const pore of a.others ?? []) emptyPore(s, pore);
    if (a.injury) { a.u = a.injury.u; a.v = a.injury.v; }
  }
  const at = a.type === 'oral' || a.type === 'led' ? null : spot, zone = zoneAt(a.u, a.v);
  const get = reader({ state, zone, at, action: a });
  jolt(s, a, at, get);
  touchCourses(s, a);
  // Every start reads the skin as it was before this action, so the order of the rule files does not matter.
  (startsOn[a.type] ?? []).forEach(({ rule, start }, i) => {
    const key = `${s.day}.${s.log.length}.${i}`;
    if (!holds(start.when, get) || !(roll(s.seed, `${key}.start`) < amount(start.chance ?? 1, get))) return;
    begin(s, rule, { u: a.u, v: a.v, zone, sev: amount(start.sev ?? 1, get), by: a.product, get, delay: start.delay && lerp(...start.delay, roll(s.seed, `${key}.delay`)) });
    const e = start.emergency;
    if (e && (typeof e === 'string' || roll(s.seed, `${key}.emergency`) < amount(e.chance, get))) s.flags.emergency = e.kind ?? e;
  });
  trim(s);
  return s;
}
function pay(s, { id, price, charge }) {
  const due = charge === 'each' || !(id in s.paid) || (charge === 'visit' && s.paid[id] !== s.day);
  if (due) { s.cost += price; s.paid = { ...s.paid, [id]: s.day }; }
}
function use(s, a, spot) {
  if (a.mode !== 'daily') { s.once = [...s.once, { product: a.product, spots: spot && [spot] }]; return; }
  const old = s.regimen.find((e) => e.product === a.product);
  // A dab inside an area that is already treated adds nothing, a larger area swallows the smaller ones.
  const inside = (p, q) => cmBetween(p, q) + p.r <= q.r * 1.1, had = old?.spots ?? [];
  const spots = spot && (had.some((p) => inside(spot, p)) ? had : [...had.filter((p) => !inside(p, spot)).slice(1 - MOST_SPOTS), spot]);
  const entry = { product: a.product, mode: 'daily', since: old?.since ?? s.day, spots };
  s.regimen = [...s.regimen.filter((e) => e !== old), entry];
}
function emptyPore(s, a) {
  if (a.poreId == null || a.poreId < 0 || !(a.extracted > 0)) return;
  const zone = zoneAt(a.u, a.v), p = s.pores[a.poreId] ?? { zone, plug: num(a.plug, usualPlug), full: s.zones[zone].clog, open: 0 };
  s.pores[a.poreId] = { ...p, full: p.full * (1 - a.extracted), open: Math.max(p.open, 0.3 + 0.7 * a.extracted) };
}
function jolt(s, a, at, get) {
  for (const j of jolts) {
    if (j.on !== a.type || !holds(j.when, get)) continue;
    for (const z of ZONE_IDS) {
      const share = at ? coverage(z, at) : 1, q = { ...s.zones[z] };
      for (const f in q) if (j[f]) q[f] = clamp(q[f] + j[f] * share);
      s.zones[z] = q;
    }
  }
}
// Something is done to skin that is already going through a course: injecting a bump, picking at a crust.
function touchCourses(s, a) {
  s.lesions = s.lesions.map((l) => {
    let next = l;
    for (const t of courses[l.rule].touch ?? []) {
      if (t.on !== a.type || cmBetween(l, a) > lesionValues(l).r + 0.15) continue;
      if (!holds(t.when, reader({ state: s, zone: l.home, at: l, action: a, lesion: l }))) continue;
      if (t.become) next = turn(next, t.become, next.sev);
      if (t.worse) next = { ...next, sev: clamp(next.sev + t.worse) };
      if (t.hit) next = { ...next, hits: next.hits + t.hit * a.force };
    }
    return next;
  });
}

/* ---------- courses ---------- */
const sizeOf = (rule, get) => amount(typeof courses[rule].r === 'number' ? courses[rule].r : { max: 4, ...courses[rule].r }, get);
function begin(s, rule, { u, v, zone, sev, by = null, get, r = sizeOf(rule, get), delay = 0 }) {
  const course = courses[rule], face = course.place === 'face';
  if (!(sev > 0.01)) return;
  const same = s.lesions.findIndex((l) => l.rule === rule && (face || cmBetween(l, { u, v }) < 0.5 * Math.min(l.r + r, 2 * l.r + 0.05)));
  if (same >= 0) { // the same thing again on the same spot: one worse course, not two
    const l = s.lesions[same], again = { ...l, sev: Math.min(1, Math.max(l.sev, sev) + 0.1 * Math.min(l.sev, sev)), r: Math.max(l.r, r), hits: l.hits + 1, by };
    if (!course.keepAge && l.age > (course.rewind ?? 0)) { again.age = course.rewind ?? 0; again.done = []; again.was = lesionValues(l); again.since = 0; }
    s.lesions = s.lesions.with(same, again); return;
  }
  s.lesions = [...s.lesions, { id: `l${s.nextId}`, rule, u, v, zone: face ? 'face' : zone, home: zone, r, sev, age: -Math.round(delay), by, hits: 0, done: [], was: null, since: 0, held: false }];
  s.nextId += 1;
}
const turn = (l, rule, sev, scale = 1) => {
  const now = lesionValues(l);
  return { ...l, rule, sev, r: now.r * scale, age: 0, done: [], was: now, since: 0, held: false };
};
// Keep the state small: when there are too many marks, the faintest go first.
function trim(s) {
  if (s.lesions.length <= MOST_LESIONS) return;
  const weight = (l) => { const v = lesionValues(l), c = courses[l.rule]; let w = l.zone === 'face' ? 9 : 0; for (const f of FIELDS) w = Math.max(w, Math.abs(v[f]), c.values[f] ? stillToCome(c.values[f], l.age) * l.sev : 0); return w; };
  const keep = new Set([...s.lesions].sort((a, b) => weight(b) - weight(a)).slice(0, MOST_LESIONS));
  s.lesions = s.lesions.filter((l) => keep.has(l));
}
const lastDay = {}; // when each course has nothing left to show
for (const [rule, c] of Object.entries(courses)) {
  const curves = [...Object.values(c.values), ...Object.values(c.body ?? {})];
  lastDay[rule] = { day: Math.max(c.blend ?? 0, ...curves.map((p) => p.at(-1)[0])), empty: curves.every((p) => p.at(-1)[1] === 0) };
}
const waiting = (l) => (courses[l.rule].next ?? []).some((n, i) => !l.done.includes(i) && (n.when['me.age']?.[0] ?? 0) > l.age);
const isGone = (l) => l.age >= 0 && !l.was && !waiting(l) && (l.sev < 0.01 || (lastDay[l.rule].empty && l.age >= lastDay[l.rule].day));
const hasMoreToCome = (l) => {
  if (l.held) return false;
  if (l.age < 0 || l.was || waiting(l)) return true;
  const c = courses[l.rule];
  for (const group of [c.values, c.body]) for (const f in group) if (stillToCome(group[f], l.age) * l.sev > 0.03) return true;
  return false;
};

/* ---------- one day ---------- */
export function nextDay(state) {
  const s = copy(state); s.day += 1;
  if (isOver(state)) return s;
  moveQuantities(s); refillPores(s); ageCourses(s); dailyStarts(s); trim(s);
  s.once = []; s.prep = [];
  s.quietDays = !s.flags.emergency && movement(state, s) < STILL && !somethingScheduled(s) ? s.quietDays + 1 : 0;
  s.flags.stable = !s.flags.emergency && (s.quietDays >= STILL_DAYS || s.day - s.lastTreated >= LONGEST);
  return s;
}
function moveQuantities(s) {
  const before = { ...s, zones: { ...s.zones } };
  for (const z of ZONE_IDS) {
    const get = reader({ state: before, zone: z }), q = {};
    for (const name in quantities) {
      const rule = quantities[name], x = before.zones[z][name], goal = amount(rule.toward, get);
      q[name] = clamp(x + (goal - x) * amount(goal > x ? rule.up : rule.down, get));
    }
    s.zones[z] = q;
  }
}
function refillPores(s) {
  const speed = {};
  for (const id in s.pores) {
    const p = s.pores[id], clog = s.zones[p.zone].clog;
    speed[p.zone] ??= amount(poreRefill, reader({ state: s, zone: p.zone }));
    const full = p.full + (clog - p.full) * speed[p.zone], open = p.open * (1 - poreClosing);
    if (Math.abs(full - clog) < 0.02 && open < 0.03) delete s.pores[id]; else s.pores[id] = { ...p, full, open };
  }
}
function ageCourses(s) {
  const before = { ...s, lesions: s.lesions }, kept = [], born = [];
  for (const l of before.lesions) {
    const course = courses[l.rule], read = (lesion) => reader({ state: before, zone: l.home, at: l.zone === 'face' ? null : l, lesion });
    const get = read(l), held = l.age >= 0 && !!course.hold && holds(course.hold.when, get);
    let n = { ...l, held: held && l.age >= course.hold.at };
    if (n.held) { if (l.age > course.hold.at + 0.5) { n.was = lesionValues(l); n.since = 0; } n.age = course.hold.at; }
    else n.age = l.age + (l.age < 0 ? 1 : amount(course.speed ?? 1, get));
    if (course.drift) n.sev = clamp(l.sev + amount(course.drift, get));
    if (n.was) { n.since += 1; if (n.since >= (course.blend ?? 2)) n.was = null; }
    n = follow(s, n, read, born);
    if (!isGone(n)) kept.push(n);
  }
  s.lesions = kept;
  for (const b of born) begin(s, b.rule, b);
}
// What a course leaves behind or turns into once its time has come. Each line happens at most once.
function follow(s, l, read, born) {
  const get = read(l), list = courses[l.rule].next ?? [];
  for (let i = 0; i < list.length; i++) {
    const n = list[i], key = `${l.id}.${l.rule}.${i}`;
    if (l.done.includes(i) || l.age < 0 || !holds(n.when, get)) continue;
    l = { ...l, done: [...l.done, i] };
    if (!(roll(s.seed, key) < amount(n.chance ?? 1, get))) continue;
    if (n.emergency) { s.flags.emergency = n.emergency; if (n.detail) s.flags.detail = n.detail; return l; }
    const sev = amount(n.sev ?? l.sev, get);
    if (n.become) return turn(l, n.become, sev, n.r);
    const size = lesionValues(l).r, count = n.count ?? 1;
    for (let k = 0; k < count; k++) {
      const place = count === 1 ? l : scatter(s, l, size * (n.spread ?? 0), `${key}.${k}`, k);
      born.push({ rule: n.spawn, u: place.u, v: place.v, zone: zoneAt(place.u, place.v), sev: sev * (count > 1 ? 0.75 + 0.25 * roll(s.seed, `${key}.${k}.sev`) : 1), by: l.by, get, r: n.r ? size * n.r : undefined });
    }
  }
  return l;
}
function scatter(s, l, reach, key, k) {
  let centre = l;
  if (l.zone === 'face') { centre = zones[k % 2 ? 'cheekR' : 'cheekL']; reach = centre.r * 0.8; }
  const angle = roll(s.seed, `${key}.angle`) * Math.PI * 2, d = reach * Math.sqrt(0.15 + 0.85 * roll(s.seed, `${key}.distance`)) / 10;
  return { u: clamp(centre.u + Math.cos(angle) * d, 0.02, 0.98), v: clamp(centre.v + Math.sin(angle) * d, 0.02, 0.98) };
}
// Things that begin by themselves because of the state the skin has come to.
function dailyStarts(s) {
  if (s.flags.emergency) return;
  const before = { ...s };
  (startsOn.day ?? []).forEach(({ rule, start }, i) => {
    let best = null;
    for (const zone of ZONE_IDS) {
      const spot = start.at === 'spot' ? strongestSpot(before, zone) : null, get = reader({ state: before, zone, extra: spot && { 'spot.r': spot.r } }), key = `${s.day}.${zone}.${i}`;
      if (!holds(start.when, get) || !(roll(s.seed, key) < amount(start.chance ?? 1, get))) continue;
      const place = spot ?? (start.at === 'random' ? scatter(s, { zone, ...zones[zone] }, zones[zone].r * 0.9, key, 0) : zones[zone]);
      const one = { u: place.u, v: place.v, zone, sev: amount(start.sev ?? 1, get), by: start.by ? lastUsed(before, start.by) : null, get };
      if (start.per === 'face') { if (!best || one.sev > best.sev) best = one; } else begin(s, rule, one);
    }
    if (best) begin(s, rule, best);
  });
}
function strongestSpot(s, zone) {
  let best = { ...zones[zone], r: zones[zone].r * 0.8 }, most = 0;
  for (const e of [...s.regimen, ...s.once]) if (e.spots && productById[e.product].harsh) for (const p of e.spots) { const c = coverage(zone, p); if (c > most) { most = c; best = p; } }
  return best;
}
const lastUsed = (s, ids) => ids.reduce((a, b) => ((s.stopped[b] ?? -1) > (s.stopped[a] ?? -1) ? b : a));

/* ---------- has it settled? ---------- */
function movement(a, b) {
  let most = 0; const see = (x, y) => { most = Math.max(most, Math.abs(x - y)); };
  for (const z of ZONE_IDS) for (const q in b.zones[z]) see(a.zones[z][q], b.zones[z][q]);
  for (const id in b.pores) see(a.pores[id]?.full ?? 0, b.pores[id].full);
  if (most > STILL) return most;
  const va = look(a), vb = look(b), old = new Map(va.lesions.map((l) => [l.id, l]));
  for (const l of vb.lesions) { const o = old.get(l.id); for (const f of FIELDS) see(o?.[f] ?? 0, l[f]); }
  for (const f of BODY) see(va.body[f], vb.body[f]);
  return most;
}
const somethingScheduled = (s) => s.lesions.some(hasMoreToCome) || s.regimen.some((e) => s.day - e.since < (productById[e.product].onset ?? 1));

// Skips ahead day by day until the skin has settled or an ambulance is needed.
export function runToResult(state, { maxDays = 365 } = {}) {
  const out = []; let s = state;
  while (out.length < maxDays) { s = nextDay(s); out.push(s); if (s.flags.stable || isOver(s)) return out; }
  if (out.length) out[out.length - 1] = { ...s, flags: { ...s.flags, stable: true } };
  return out;
}
