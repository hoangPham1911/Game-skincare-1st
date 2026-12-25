// How a pore answers to pressure. Pure numbers, no Three.js, so Node can test it.
// A held button settles at a working force that harms nobody, however long a normal press takes. Only leaning on one spot for
// many seconds goes further. Past a threshold the plug starts to flow, then slips free.
import { clamp, smooth } from '../core/space.js';

const RISE = 1.2; // seconds from first touch to full force, if the hand would go that far
export const SAFE_HOLD = 6;
const LEAN = 0.105; // force per second that is added while a hand keeps leaning on the same spot
const DRAG = 0.42; // force that a hard pull adds, whatever is in the hand
const HARM = 0.15; // seconds of too much force before the skin shows most of it, so a twitch of the mouse is forgiven
export const BLEEDS = 0.35; // overshoot at which a vessel gives way

// extra: force added to every threshold. work: force a steady hand settles at. safe: force the skin takes without harm.
// flow: how fast a plug moves. most: the largest share of a plug this instrument can bring out. tolerance: radians of tilt error
// before it works badly. radius, depth: shape of the dent in cm (suction lifts the skin, so its depth is negative). ring: see uPressRing.
export const INSTRUMENTS = {
  finger: { extra: 0.1, work: 0.64, safe: 0.8, flow: 34, most: 1, tolerance: 0.75, radius: 0.39, ring: -1, depth: 0.12, reach: 0.2 },
  // The loop is drawn over the skin, see createStroke. flow counts per cm of travel, still per second without any.
  extractor: { extra: -0.06, work: 0.58, safe: 0.84, rise: 0.6, lean: 0.105, flow: 35, still: 6, most: 1, tolerance: 0.42, radius: 0.17, ring: 1, depth: 0.07, reach: 0.15 },
  needle: { extra: -0.12, work: 0.5, rise: 0.94, lean: 0.76, safe: 0.52, flow: 10, most: 0.3, tolerance: 0.5, radius: 0.05, ring: 0, depth: 0.045, reach: 0.1 },
  suction: { extra: 0.04, work: 0.66, safe: 0.74, flow: 32, most: 1, tolerance: 0.34, radius: 0.24, ring: 0, depth: -0.075, reach: 0.2 },
};

const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };

// Everything about one pore that decides how it behaves. `now` is the simulated state of the pore, when it differs from the table.
export function poreTraits(pores, i, now) {
  const plug = clamp(now?.plug ?? pores.plug[i]), oxid = pores.oxid[i];
  const kind = plug < 0.08 ? 'empty' : plug * oxid > 0.28 ? 'blackhead' : 'filament';
  const hard = kind === 'blackhead' ? clamp(0.2 + 0.5 * plug * oxid + 0.5 * (hash(i, 1) - 0.35)) : 0.08 + 0.14 * hash(i, 1);
  // Follicles rarely stand straight. A few lean so far that the instrument has to follow them.
  const size = 0.02 + 0.13 * hash(i, 2) + (hash(i, 3) > 0.9 ? 0.26 : 0), way = hash(i, 4) * Math.PI * 2;
  return { kind, plug, oxid, hard, radiusMm: pores.radiusMm[i], depthMm: pores.depthMm[i], lean: [Math.cos(way) * size, Math.sin(way) * size], seed: i };
}
export const pusTraits = (lesion, seed) => ({ kind: 'pus', plug: clamp(lesion.pus), oxid: 0, hard: 0.05, radiusMm: 0.45, depthMm: 1.2, lean: [0, 0], seed });

export const tiltQuality = (tilt, lean, tolerance) => { const d = Math.hypot(tilt[0] - lean[0], tilt[1] - lean[1]) / tolerance; return Math.exp(-d * d); };

export function thresholdOf(pore, tool, { soft = 0, loose = 0, angle = 1 } = {}) {
  const k = INSTRUMENTS[tool], hard = hardness(pore, soft, loose);
  const suctionPenalty = tool === 'suction' ? 0.32 * hard : 0;
  return 0.28 + 0.36 * hard + 0.08 * clamp((pore.depthMm - 0.7) / 1.2) - 0.1 * clamp((pore.radiusMm - 0.1) / 0.25)
    + k.extra + suctionPenalty + 0.3 * (1 - angle);
}
const hardness = (pore, soft, loose) => pore.hard * (1 - 0.65 * soft) * (1 - 0.5 * loose);

// The push of the hand: up to the working force, then very slowly beyond it.
function createPush({ work, rise = RISE, lean: creep = LEAN }) {
  let aim = work; const h = { force: 0,
    step(dt, { slow = 1, limit = 1, lean = true } = {}) {
      h.force = h.force < aim ? Math.min(aim, h.force + (dt / rise) * slow) : aim + (h.force - aim) * Math.exp(-dt / 0.2);
      if (lean && h.force > aim - 0.01) aim += creep * dt; else if (!lean && aim > work) aim = Math.max(work, aim - 0.5 * dt);
      aim = Math.min(aim, limit); h.force = Math.min(h.force, limit); return h.force;
    },
    // The resistance is gone, or the patient pulled away: the hand is left with less than it had.
    ease(to) { aim = Math.min(aim, to); } };
  return h;
}
export const bloodOf = (overshoot) => clamp((overshoot - BLEEDS) / (1 - BLEEDS));
// How far a force is past what the skin takes, 0..1. A tilted edge digs in, so the skin is hurt sooner.
const tooMuch = (k, force, angle) => { const safe = k.safe - 0.14 * (1 - angle); return clamp((force - safe) / (1 - safe)); };

// pore: traits or null for bare skin. soft: warmed 0..1. loose: opened with a needle 0..1.
export function createSqueeze({ tool, pore = null, soft = 0, loose = 0 }) {
  const k = INSTRUMENTS[tool], push = createPush(k);
  const s = {
    tool, force: 0, peak: 0, angle: 1, out: 0, over: 0, overshoot: 0, blood: 0, loosened: 0,
    moving: false, slipped: false, broken: false, held: 0, events: [],
  };
  const full = pore && pore.kind !== 'empty', hard = full ? hardness(pore, soft, loose) : 0;
  const breakAt = full ? 0.3 + 0.18 * hash(pore.seed, 5) : 1;
  let angleSum = 0, strain = 0, nextCrackle = 0.12, excess = 0;

  // Small fixed steps, so a slow computer squeezes exactly like a fast one.
  // drag: cm the pointer has been pulled away from the spot. A hand that pulls also presses harder.
  s.step = (dt, tilt = [0, 0], drag = 0) => { s.events.length = 0; const n = Math.max(1, Math.round(dt * 240)); for (let i = 0; i < n; i++) small(dt / n, tilt, drag); return s; };
  const small = (dt, tilt, drag) => {
    s.held += dt;
    s.angle = tiltQuality(tilt, full ? pore.lean : [0, 0], k.tolerance); angleSum += s.angle * dt;
    const wasMoving = s.moving, limit = tool === 'suction' ? smooth(0, 0.6, s.angle) : 1; // a tilted cup leaks
    // A plug that moves well gives way, so the hand has no reason to push harder.
    s.force = Math.min(limit, push.step(dt, { limit, slow: wasMoving && k.most === 1 ? 0.5 : 1, lean: tool === 'needle' || s.held > SAFE_HOLD }) + DRAG * smooth(0.3, 1.5, drag));
    s.peak = Math.max(s.peak, s.force);

    excess = s.force - (full ? thresholdOf(pore, tool, { soft, loose, angle: s.angle }) : 9);
    s.moving = excess > 0 && !s.slipped && !s.broken && s.out < k.most;
    if (s.moving) {
      if (!wasMoving) s.events.push('start');
      s.out = Math.min(k.most, s.out + k.flow * excess * (1 - 0.55 * hard) * (0.3 + 0.7 * s.angle) * dt);
      if (hard > 0.45 && s.out > nextCrackle) { nextCrackle = s.out + 0.1 + 0.12 * hash(pore.seed, Math.round(s.out * 20)); s.events.push('crackle'); }
      if (s.angle < 0.5 && s.out > breakAt) { s.broken = true; s.moving = false; s.events.push('break'); }
      else if (s.out >= 1) { s.slipped = true; s.moving = false; push.ease(0.5); s.events.push('slip'); }
    }
    if (tool === 'needle') s.loosened = Math.max(s.loosened, smooth(0.12, 0.45, s.force) * s.angle);

    // Staying too deep keeps adding harm.
    s.over = tooMuch(k, s.force, tool === 'needle' ? s.angle : tiltQuality(tilt, [0, 0], k.tolerance)); strain += s.over * dt * 0.35; const before = s.overshoot;
    s.overshoot = before + Math.max(0, clamp(s.over * 0.92 + strain) - before) * (1 - Math.exp(-dt / HARM));
    if (before <= BLEEDS && s.overshoot > BLEEDS) s.events.push('bleed');
    s.blood = tool === 'suction' ? 0 : bloodOf(s.overshoot);
  };
  s.ease = () => push.ease(s.force - 0.15);

  // Lets go. A thread that is mostly out comes away with the instrument, a shorter one sinks back a little.
  s.release = () => {
    const angle = s.held > 0 ? angleSum / s.held : s.angle;
    if (!s.slipped && !s.broken && k.most === 1 && s.out > 0.72) s.slipped = true;
    else if (!s.slipped && !s.broken) s.out *= 0.75;
    s.moving = false;
    return {
      type: 'squeeze', tool, force: round(s.peak), overshoot: round(s.overshoot), angle: round(angle),
      extracted: round(s.slipped ? 1 : s.out),
    };
  };
  return s;
}

// The wire loop: pressed down and drawn across the skin. Its rim rolls over one pore after another and presses each of them out.
// Pressing alone brings a plug only to the surface. The loop hangs behind the pointer, and the further behind, the harder it drags:
// a calm pull does the work, a jerk tears. Places are cm on the sheet.
const STICK = 0.07, LAG = 0.14, FASTEST = 6; // cm of pull before the loop starts to slide, seconds it trails behind, cm per second
const PULLED = 0.12; // cm the skin is carried along at most
const TO_SURFACE = 0.3; // share of a plug that comes up without any sliding

// near(at, reach): the pores around a place, as [{ key, at, pore, soft, loose }]. The same key always means the same pore.
export function createStroke({ tool, at, near }) {
  const k = INSTRUMENTS[tool], push = createPush(k),
    REACH = k.radius + 0.06;
  const s = { tool, at: [...at], pull: [0, 0], tension: 0, speed: 0, travel: 0, sliding: false, held: 0, force: 0, peak: 0, over: 0, harm: 0, overshoot: 0, worst: [...at], pores: new Map(), events: [] };
  const vacuum = tool === 'suction';
  let resting = 0, close = [], looked = null, strain = 0, bled = null;
  function look() {
    looked = [...s.at];
    close = near(s.at, REACH + 0.05).map((n) => {
      let p = s.pores.get(n.key); if (p) return p; const full = n.pore.kind !== 'empty';
      p = { ...n, full, hard: full ? hardness(n.pore, n.soft, n.loose) : 0, breakAt: 0.3 + 0.18 * hash(n.pore.seed, 5), out: 0, travel: 0, peak: 0, overshoot: 0, angle: 1, angleSum: 0, time: 0, moving: false, slipped: false, broken: false, nextCrackle: 0.12 };
      s.pores.set(n.key, p); return p;
    });
  }
  // zoom: how much larger than usual the skin is seen. Close up, the same jerk of the hand covers fewer cm.
  s.step = (dt, target, tilt = [0, 0], zoom = 1) => { s.events.length = 0; const n = Math.max(1, Math.round(dt * 240)); for (let i = 0; i < n; i++) small(dt / n, target, tilt, zoom); return s; };
  const small = (dt, target, tilt, zoom) => {
    s.held += dt; const dx = target[0] - s.at[0], dy = target[1] - s.at[1], far = Math.hypot(dx, dy) || 1e-9;
    if (far > STICK) s.sliding = true; else if (far < STICK * 0.3) s.sliding = false;
    const go = s.sliding ? Math.min(FASTEST, far / LAG) : 0, ds = go * dt; s.at[0] += (dx / far) * ds; s.at[1] += (dy / far) * ds;
    s.tension = far; s.speed += (go - s.speed) * (1 - Math.exp(-dt / 0.04)); s.travel += ds;
    const carried = (PULLED * (1 - Math.exp(-far / 0.3))) / far, ease = 1 - Math.exp(-dt * 14); s.pull[0] += (dx * carried - s.pull[0]) * ease; s.pull[1] += (dy * carried - s.pull[1]) * ease;
    if (!looked || Math.hypot(s.at[0] - looked[0], s.at[1] - looked[1]) > 0.04) look();

    resting = s.sliding ? 0 : resting + dt;
    const seal = vacuum ? smooth(0, 0.6, tiltQuality(tilt, [0, 0], k.tolerance)) : 1;
    s.force = Math.min(seal, push.step(dt, { lean: resting > SAFE_HOLD }) + (vacuum ? 0 : DRAG * smooth(0.15, 1.05, far * zoom))); s.peak = Math.max(s.peak, s.force);
    s.over = tooMuch(k, s.force, Math.exp(-0.5 * (Math.hypot(tilt[0], tilt[1]) / k.tolerance) ** 2)); // a loop on its edge cuts
    strain = Math.max(0, strain + (s.sliding ? -0.5 : s.over * 0.35) * dt);
    s.harm += (clamp(s.over * 0.92 + strain) - s.harm) * (1 - Math.exp(-dt / HARM));
    if (s.harm > s.overshoot) { s.overshoot = s.harm; s.worst = [...s.at]; }
    if (s.harm > BLEEDS && (!bled || Math.hypot(s.at[0] - bled[0], s.at[1] - bled[1]) > 0.35)) { bled = [...s.at]; s.events.push({ type: 'bleed', at: bled }); }

    for (const p of close) {
      const grip = 1 - smooth(k.radius, REACH, Math.hypot(p.at[0] - s.at[0], p.at[1] - s.at[1])), was = p.moving; p.moving = false; if (grip < 0.05) continue;
      p.angle = tiltQuality(tilt, p.full ? p.pore.lean : [0, 0], k.tolerance); p.angleSum += p.angle * dt; p.time += dt; p.peak = Math.max(p.peak, s.force * grip); p.overshoot = Math.max(p.overshoot, s.harm);
      if (!p.full || p.slipped || p.broken) continue;
      const excess = s.force * grip - thresholdOf(p.pore, tool, { soft: p.soft, loose: p.loose, angle: p.angle }), moved = vacuum ? k.flow * dt : k.flow * ds + (p.out < TO_SURFACE ? k.still * dt : 0);
      if (excess <= 0 || moved <= 0) continue;
      p.travel += ds; p.moving = true; if (!was && p.out === 0) s.events.push({ type: 'start', pore: p });
      p.out = Math.min(1, p.out + moved * excess * (1 - 0.55 * p.hard) * (0.3 + 0.7 * p.angle));
      if (p.hard > 0.45 && p.out > p.nextCrackle) { p.nextCrackle = p.out + 0.14 + 0.12 * hash(p.pore.seed, Math.round(p.out * 20)); s.events.push({ type: 'crackle', pore: p }); }
      if (p.angle < 0.5 && p.out > p.breakAt) { p.broken = true; s.events.push({ type: 'break', pore: p }); } else if (p.out >= 1) { p.slipped = true; s.events.push({ type: 'slip', pore: p }); }
    }
  };
  s.ease = () => push.ease(s.force - 0.15);
  // Lets go. Returns the pores that gave something, the fullest first, and where the skin was hurt most.
  s.release = () => {
    const worked = [...s.pores.values()].filter((p) => p.out > 0 || p.overshoot > 0.02).map((p) => {
      if (!p.slipped && !p.broken && p.out > 0.72) p.slipped = true; else if (!p.slipped && !p.broken) p.out *= 0.75;
      const angle = p.time > 0 ? p.angleSum / p.time : 1;
      return { ...p, force: round(p.peak), overshoot: round(p.overshoot), angle: round(angle), extracted: round(p.slipped ? 1 : !vacuum && !p.broken && p.travel < STICK && p.out <= TO_SURFACE ? 0 : p.out) };
    });
    return { worked: worked.sort((a, b) => b.extracted - a.extracted), force: round(s.peak), overshoot: round(s.overshoot), worst: s.worst };
  };
  return s;
}
const round = (x) => Math.round(x * 1000) / 1000;

// How far a neighbouring filament is pressed out along with the plug, 0..0.5. distance in cm.
export const reachOf = (tool) => INSTRUMENTS[tool].radius + 0.1;
export const neighbourFlow = (pore, tool, force, distance) => {
  const reach = reachOf(tool); if (pore.kind !== 'filament' || tool === 'needle' || distance > reach) return 0;
  return 0.5 * smooth(0, 0.3, force * (1 - 0.3 * distance / reach) - thresholdOf(pore, tool) - 0.02);
};
