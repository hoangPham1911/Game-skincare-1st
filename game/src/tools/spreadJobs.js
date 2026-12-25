// Items that are drawn across the skin: creams, peels, the swab and the warm towel.
import { clamp, cmToUv } from '../core/space.js';
import { FILMS } from './catalog.js';
import { painOfPeel } from './cries.js';

const STEP = 0.0016; // uv between two stamps

// Collects a stroke and reduces it to a centre and a radius in cm that covers it.
function createTrail(brush) {
  let last = null, travel = 0; const pts = [];
  return {
    get travel() { return travel; },
    // Calls fn(from, to, travelled) for each new piece.
    to(p, fn) { if (!last) { last = [...p]; pts.push(last); fn(last, last, 0); return; } const d = Math.hypot(p[0] - last[0], p[1] - last[1]); if (d < STEP) return; fn(last, p, travel); travel += d; last = [...p]; pts.push(last); },
    area() {
      if (!pts.length) return null; let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (const [a, b] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      const u = (x0 + x1) / 2, v = (y0 + y1) / 2; let far = 0; for (const [a, b] of pts) far = Math.max(far, Math.hypot(a - u, b - v));
      return { u: round(u), v: round(v), r: Math.round((far * 10 + brush) * 100) / 100 };
    },
  };
}
const round = (x) => Math.round(x * 1e4) / 1e4;

export function createSpreadJobs({ film, threads, blood, sound, bus, hand, towel, steam, warm, hurts }) {
  let run = null, count = 0;
  const kinds = {
    cream: {
      brush: 0.32, depth: 0.012,
      begin(r) { r.look = FILMS[r.id]; film.setLook(r.look); film.lay(r.at, r.at, 0.26, [r.look.load, 0, 0], { blob: 0.9, seed: r.seed }); },
      piece(r, a, b, travel) { const load = r.look.load * Math.max(0.12, 1 - travel * 2.6); film.wipe(a, b, 0.3, [0.42, 0.3, 0]); film.lay(a, b, 0.32, [load, 0, 0], { streak: 1, travel, seed: r.seed }); },
      sound: (s) => sound.cream(s), end: (r, area) => ({ type: 'topical', product: r.id, ...area, mode: r.mode ?? 'once' }),
    },
    peel: {
      brush: 0.34, depth: 0.01,
      begin(r) { film.setLook({ color: 0xffffff, cover: 0.5, rough: 0.1 }); },
      piece(r, a, b, travel) { film.lay(a, b, 0.34, [0, 0.8, r.id === 'peelDeep' ? 1 : 0.55], { streak: 0.6, travel, seed: r.seed }); },
      sound: (s) => sound.swab(s * 0.6), end: (r, area) => ({ type: 'peel', product: r.id, ...area }),
    },
    swab: {
      brush: 0.24, depth: 0.03,
      begin() {},
      piece(r, a, b, travel) { film.wipe(a, b, 0.24, [0.75, 0, 0.8]); film.lay(a, b, 0.27, [0, 1, 0], { streak: 0.25, travel, seed: r.seed }); threads.wipe(b[0], b[1], 0.22); blood.wipe(b[0], b[1], 0.2); },
      sound: (s) => sound.swab(s), end: (r, area) => ({ type: 'clean', product: r.id, ...area }),
    },
    towel: {
      brush: 1.2, depth: 0,
      begin() {},
      piece(r, a, b) { film.wipe(a, b, 1.05, [0.9, 0, 0.9]); threads.wipe(b[0], b[1], 1.0); blood.wipe(b[0], b[1], 1.0); },
      sound: (s) => sound.swab(s * 0.5), end: (r, area) => ({ type: 'clean', product: r.id, ...area }),
    },
  };
  return {
    handles: (kind) => kind in kinds,
    down(kind, id, mode, at) { run = { kind, id, mode, at: [...at], k: kinds[kind], trail: createTrail(kinds[kind].brush), seed: (++count * 7.31) % 50, held: 0 }; run.k.begin(run); sound.touch(false); },
    update(dt) {
      if (!run) return null; run.held += dt; run.trail.to(hand.uv, (a, b, t) => run.k.piece(run, a, b, t)); run.k.sound(hand.brisk);
      if (run.kind === 'peel') hurts(run, painOfPeel(run.id, run.held));
      if (run.id === 'coolTowel') warm.cool(hand.uv, dt);
      else if (run.kind === 'towel') { warm.add(hand.uv, dt); steam.set(hand.position, hand.normal, 1); sound.steam(1); }
      return { depth: run.k.depth };
    },
    // The hand lags behind the pointer, so the stroke is finished up to where the player let go.
    up(end) {
      if (!run) return null; const r = run; run = null; r.trail.to(end ?? hand.uv, (a, b, t) => r.k.piece(r, a, b, t)); for (const k of ['cream', 'swab', 'steam']) sound[k](0);
      if (r.kind === 'towel') { steam.stop(); film.lay(hand.uv, hand.uv, 1.05, [0, 0.42, 0]); }
      const area = r.trail.area(); if (!area) return null; const action = r.k.end(r, area); bus.emit('action', action); return action;
    },
    settle() { run = null; steam.stop(); },
  };
}

// Where the skin is warm, and for how long the pores stay soft.
export function createWarmth() {
  const LASTS = 90, REACH = cmToUv(1.4), spots = [];
  return {
    cool([u,v], dt) { for (const s of spots) if (Math.hypot(s.u-u, s.v-v) < REACH) s.heat = Math.max(0, s.heat - dt); },
    add(at, dt) { let s = spots.find((q) => Math.hypot(q.u - at[0], q.v - at[1]) < REACH * 0.35); if (!s) { s = { u: at[0], v: at[1], heat: 0, left: LASTS }; spots.push(s); } s.heat = Math.min(1, s.heat + dt / 2.2); s.left = LASTS; },
    at([u, v]) { let best = 0; for (const s of spots) best = Math.max(best, s.heat * clamp(1.35 - Math.hypot(s.u - u, s.v - v) / REACH) * clamp(s.left / 25)); return best; },
    update(dt) { for (let i = spots.length - 1; i >= 0; i--) if ((spots[i].left -= dt) <= 0) spots.splice(i, 1); },
    clear() { spots.length = 0; },
  };
}
