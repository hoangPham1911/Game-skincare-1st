// Turns the state into what can be seen and felt. Reads only, never changes anything.
import { clamp, lerp } from '../core/space.js';
import { LESION_FIELDS } from '../core/view.js';
import { amount, curve } from './amount.js';
import { reader } from './facts.js';
import { coverage, ZONE_IDS } from './skinMap.js';
import { courses } from './rules/index.js';
import { bodyLook, hiddenBySteroid, itchWithAntihistamine, zoneLook } from './rules/skin.js';

export const FIELDS = LESION_FIELDS.filter((f) => f !== 'r' && f !== 'shape');
export const BODY = ['itch', 'burn', 'pain', 'fever', 'allergy'];
const SHOWN = 0.004; // weaker than this cannot be seen
const blendDays = (course) => course.blend ?? 2;

// Values of one course today. After a change of course the old look fades over into the new one.
export function lesionValues(l) {
  const course = courses[l.rule], out = {}, mix = l.was ? clamp(l.since / blendDays(course)) : 1;
  for (const f of FIELDS) {
    const x = curve(course.values[f], l.age) * l.sev;
    out[f] = clamp(mix < 1 ? lerp(l.was[f], x, mix) : x, f === 'scar' ? -1 : 0);
  }
  const size = l.r * (course.size ? curve(course.size, l.age) : 1) * (course.swells ? 0.5 + 0.5 * l.sev : 1);
  out.r = mix < 1 ? lerp(l.was.r, size, mix) : size;
  return out;
}
const hide = (field, calm) => 1 - (1 - (hiddenBySteroid[field] ?? 1)) * calm;

export function look(state) {
  const lesions = [], zones = {}, clog = {}, body = Object.fromEntries(BODY.map((b) => [b, 0]));
  const spill = Object.fromEntries(ZONE_IDS.map((z) => [z, { redness: 0, swelling: 0, scale: 0 }]));
  let calm = 0, thinner = 0;
  for (const l of state.lesions) {
    const course = courses[l.rule], v = lesionValues(l), face = l.zone === 'face', home = state.zones[face ? l.home : l.zone];
    for (const f in course.body) body[f] = Math.max(body[f], curve(course.body[f], l.age) * l.sev * (hiddenBySteroid[f] ? hide(f, home.calm) : 1));
    const parts = face ? { redness: 1, swelling: 1, scale: 1 } : course.spill;
    for (const f in parts) {
      const x = (f === 'scale' ? curve(course.values.scale, l.age) * l.sev : v[f]) * parts[f];
      if (x > 0) for (const z of ZONE_IDS) spill[z][f] = Math.max(spill[z][f], x * (face ? course.zones[z] : coverage(z, { u: l.u, v: l.v, r: v.r })));
    }
    if (face) continue;
    v.redness *= hide('redness', home.calm); v.swelling *= hide('swelling', home.calm);
    if (!FIELDS.some((f) => Math.abs(v[f]) > SHOWN)) continue;
    const kind = course.kindIf && v[course.kindIf[0]] > course.kindIf[1] ? course.kindIf[2] : course.kind;
    lesions.push({ id: l.id, kind, u: l.u, v: l.v, shape: course.shape, ...v });
  }
  for (const z of ZONE_IDS) {
    const get = reader({ state, zone: z }), q = state.zones[z], rest = state.patient.rest[z], own = {};
    for (const f in zoneLook) own[f] = amount(zoneLook[f], get);
    for (const f in bodyLook) body[f] = Math.max(body[f], amount(bodyLook[f], get) * hide(f, q.calm));
    zones[z] = {
      oil: own.oil,
      redness: clamp(rest.redness * hide('redness', q.calm) + Math.max(own.redness, spill[z].redness) * hide('redness', q.calm)),
      scale: Math.max(own.scale, spill[z].scale) * hide('scale', q.calm),
      swelling: Math.max(own.swelling, spill[z].swelling) * hide('swelling', q.calm),
      thin: own.thin,
    };
    clog[z] = q.clog; calm = Math.max(calm, q.calm); thinner = Math.max(thinner, q.thin - rest.thin);
  }
  if (state.regimen.some((e) => e.product === 'antihistamine')) body.itch *= itchWithAntihistamine;
  return { lesions, zones, clog, body, calm, thinner };
}

// How full the pores of the nose still are, 0 clean .. 1 as in the pore table. Emptied pores count up to the number the case asks for.
export function poreLoad(state, targets) {
  const clog = state.zones.nose.clog;
  const emptied = Object.values(state.pores).filter((p) => p.zone === 'nose' && p.full < clog).sort((a, b) => a.full - b.full);
  let left = targets, sum = 0;
  for (const p of emptied) { const w = Math.min(left, 1, p.plug / 0.6); sum += w * p.full; left -= w; if (left <= 0) break; }
  return (sum + Math.max(0, left) * clog) / targets;
}
