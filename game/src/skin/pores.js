// One row per pore. Every pore on screen comes from this table and can be squeezed.
import { makeRng } from '../core/rng.js';
import { clamp, lerp, smooth, PATCH_CM } from '../core/space.js';
import { stretchGrid } from '../face/stretch.js';

export const EMPTY = 0, FILAMENT = 1, BLACKHEAD = 2;
const BLACKHEADS = 76, MAX = 9000, CELLS = 128; // lookup cells per side of the patch

export function makePores({ seed = 1, patch }) {
  const rnd = makeRng(seed * 7919 + 17), normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());
  const N = 128, skin = stretchGrid(patch, N).data, mark = Object.fromEntries(Object.entries(patch.landmarks).map(([k, [u, v]]) => [k, patch.frameAt(u, v).position]));
  const at = (u, v) => Math.min(N - 1, v * N | 0) * N + Math.min(N - 1, u * N | 0);
  // Distance on the skin in mm between two close points of the sheet.
  const apart = (u, v, du, dv) => { const k = at(u, v) * 4; return Math.hypot(skin[k] * du + skin[k + 1] * dv, skin[k + 2] * dv) * PATCH_CM * 10; };

  // What kind of skin is where: on the nose or not, how close to the wings and the tip, how far from the nose, how high up the bridge.
  // `gap` is the typical distance between neighbours in mm.
  const places = Array.from({ length: N * N }, (_, k) => {
    const u = (k % N + 0.5) / N, v = (Math.floor(k / N) + 0.5) / N, { position: p, normal } = patch.frameAt(u, v), near = (m, r) => Math.exp(-((p.distanceTo(m) / r) ** 2));
    const nose = patch.regionAt(u, v) === 'nose', wing = Math.max(near(mark.wingL, 0.95), near(mark.wingR, 0.95)), tip = near(mark.tip, 0.95), big = Math.max(wing, tip);
    const away = Math.min(p.distanceTo(mark.wingL), p.distanceTo(mark.wingR)), up = clamp((p.y - mark.tip.y) / (mark.bridge.y - mark.tip.y));
    const lip = !nose && p.y - mark.tip.y < -0.75 && Math.abs(p.x - mark.tip.x) < 1.7;
    const low = p.y - mark.tip.y, under = nose ? Math.max(smooth(-0.45, -0.85, normal.y), smooth(-0.6, -0.85, low)) : 0; // the underside and the bridge between the nostrils are nearly smooth
    const gap = 0.8 * under + (nose ? lerp(1.0, 1.35, up) - 0.24 * big : lip ? 1.9 : lerp(0.95, 1.85, smooth(0.3, 3.4, away)));
    return { nose, under, wing, tip, big, away, up, lip, gap, sky: skin[k * 4 + 3] };
  });

  const f32 = () => new Float32Array(MAX), t = {
    count: 0,
    u: f32(), v: f32(),        // centre on the sheet
    radiusMm: f32(),           // half width of the opening, measured on the skin
    depthMm: f32(),            // how far the plug reaches down
    plug: f32(),               // how full it is, 0..1
    oxid: f32(),               // how dark the top of the plug has turned, 0..1
    kind: new Uint8Array(MAX), // 0 empty, 1 sebaceous filament, 2 blackhead
    stretch: f32(),            // long side divided by short side of the opening
    angle: f32(),              // direction of the long side in radians, 0 = +u, counter-clockwise on the skin
    region: [],                // 'nose', 'cheekL' or 'cheekR'
  };
  const cells = Array.from({ length: CELLS * CELLS }, () => []), room = f32();
  const cellOf = (x) => Math.min(CELLS - 1, Math.max(0, (x * CELLS) | 0));
  // Dart throwing with a different distance for every pore: even cover, but no rows, rings or clumps.
  const free = (u, v, own) => {
    const reach = 4, ci = cellOf(u), cj = cellOf(v);
    for (let j = Math.max(0, cj - reach); j <= Math.min(CELLS - 1, cj + reach); j++) for (let i = Math.max(0, ci - reach); i <= Math.min(CELLS - 1, ci + reach); i++)
      for (const k of cells[j * CELLS + i]) if (apart(u, v, t.u[k] - u, t.v[k] - v) < (own + room[k]) * 0.5) return false;
    return true;
  };
  const add = (u, v, q, kind, own) => {
    const i = t.count++; t.u[i] = u; t.v[i] = v; room[i] = own; cells[cellOf(v) * CELLS + cellOf(u)].push(i);
    t.region.push(patch.regionAt(u, v)); t.kind[i] = kind;
    const size = Math.exp(0.28 * clamp(normal(), -2, 2));
    // Cheek pores are pulled out along the lines of skin tension, which run down and outwards from the nose.
    const pulled = q.nose ? 0.12 * rnd() : 0.15 + 0.45 * rnd(), side = u < 0.5 ? -1 : 1;
    t.stretch[i] = 1 + pulled; t.angle[i] = q.nose ? rnd() * Math.PI : side * -1.05 + 0.3 * normal();
    if (kind === BLACKHEAD) {
      t.radiusMm[i] = clamp(0.225 * size, 0.15, 0.4); t.depthMm[i] = lerp(1, 2, rnd()); t.plug[i] = lerp(0.72, 1, rnd()); t.oxid[i] = lerp(0.55, 1, Math.sqrt(rnd())); return;
    }
    t.radiusMm[i] = q.nose ? clamp((0.125 + 0.05 * q.big) * (1 - 0.45 * q.under) * size, 0.06, 0.27) : clamp(lerp(0.105, 0.062, smooth(0.3, 2.6, q.away)) * size, 0.04, 0.16);
    t.depthMm[i] = q.nose ? lerp(0.7, 1.9, rnd()) : lerp(0.4, 1, rnd()); t.plug[i] = kind === FILAMENT ? lerp(0.35, 0.95, rnd()) : 0.07 * rnd();
    t.oxid[i] = kind === FILAMENT ? 0.02 + 0.22 * rnd() ** 1.6 + 0.04 * q.big : 0;
  };
  const throwDart = () => { const u = lerp(0.01, 0.99, rnd()), v = lerp(0.01, 0.99, rnd()), q = places[at(u, v)]; return q.sky > 0.36 ? { u, v, q } : null; };

  // Blackheads first, so that the finer pores leave them room.
  for (let i = 0; i < 60000 && t.count < BLACKHEADS; i++) {
    const d = throwDart(); if (!d) continue; const { u, v, q } = d;
    const chance = q.nose ? 0.18 * (1 - q.up) + 0.8 * q.wing ** 2 + 0.6 * q.tip : q.lip ? 0 : 0.09 * smooth(1.3, 0.3, q.away);
    if (rnd() < chance * (1 - q.under) && free(u, v, 1.75)) add(u, v, q, BLACKHEAD, 1.75);
  }
  for (let i = 0; i < 160000 && t.count < MAX; i++) {
    const d = throwDart(); if (!d) continue; const { u, v, q } = d, own = q.gap * lerp(0.7, 1.3, rnd());
    if (!free(u, v, own)) continue;
    const filled = q.nose ? lerp(0.8, 0.35, q.up) * (1 - 0.7 * q.under) : q.lip ? 0.05 : 0.3 * smooth(2.2, 0.3, q.away);
    add(u, v, q, rnd() < filled ? FILAMENT : EMPTY, own);
  }
  for (const k in t) if (ArrayBuffer.isView(t[k])) t[k] = t[k].slice(0, t.count);
  t.cells = packCells(cells); // lookup used by nearestPore
  return t;
}
function packCells(cells) {
  const start = new Uint32Array(cells.length + 1); cells.forEach((c, i) => { start[i + 1] = start[i] + c.length; });
  return { start, list: Uint16Array.from(cells.flat()) };
}

// Index of the pore whose centre is closest to (u, v) on the sheet, or -1 when none lies within maxCm.
export function nearestPore(pores, u, v, maxCm = 0.15) {
  const { start, list } = pores.cells, r = maxCm / PATCH_CM, cell = (x) => Math.min(CELLS - 1, Math.max(0, Math.floor(x * CELLS)));
  let best = -1, d = r * r;
  for (let j = cell(v - r); j <= cell(v + r); j++) for (let c = j * CELLS + cell(u - r), end = j * CELLS + cell(u + r); c <= end; c++) for (let k = start[c]; k < start[c + 1]; k++) {
    const i = list[k], q = (pores.u[i] - u) ** 2 + (pores.v[i] - v) ** 2; if (q < d) { d = q; best = i; }
  }
  return best;
}
