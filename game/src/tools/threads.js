// The life of a thread: it rises from the pore, slips free, falls over and stays where it lands until something wipes it away.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { cmToUv, clamp } from '../core/space.js';
import { pressAt } from '../render/press.js';
import { restingSkin } from './hand.js';
import { createPlugMaterial, createPlugs, ringAt } from './plugs.js';
import { createIntake } from './nozzle.js';
import { makeThread } from './plugShape.js';

const FALL = 0.34; // seconds

export function createThreads({ scene, skin, getReservoir }) {
  const material = createPlugMaterial(skin), onSkin = createPlugs(scene, material, { shade: true }), rng = makeRng(77);
  const standing = new Map(), falling = [], lean = new THREE.Vector3(), side = new THREE.Vector3();
  let onTool = null, stuck = [], intake;
  const pump = group => intake ??= createIntake(group, material, skin, getReservoir?.());
  const baseOf = (t) => skin.surfaceAt(t.plug.uv[0], t.plug.uv[1]);
  const directionOf = (t, base) => { side.set(0, 1, 0).cross(base.normal).normalize(); lean.copy(base.normal).addScaledVector(side, Math.tan(t.lean[0])).addScaledVector(side.cross(base.normal).negate(), Math.tan(t.lean[1])); return lean.normalize(); };

  // Curve on the skin with the thread's own curl, as if gravity had laid it flat.
  function resting(plug, u, v) {
    const [xs, ys] = flat(plug, plug.heading, onSkin.RINGS), points = [], normals = []; const mid = (a) => a.reduce((s, q) => s + q, 0) / a.length, cx = mid(xs), cy = mid(ys);
    for (let k = 0; k < xs.length; k++) { const f = restingSkin(skin, clamp(u + cmToUv(xs[k] - cx)), clamp(v + cmToUv(ys[k] - cy))); normals.push(f.normal); points.push(f.position.addScaledVector(f.normal, plug.thread.widthAt(plug.shown * (1 - ringAt(k))) * 0.82 + 0.002)); }
    return { points, normals };
  }
  // The wax relaxes once the pore releases it. Preserve its colour and surface
  // profile, but contract its centre line as it lands or sticks to the loop.
  function flat(plug, heading, n) {
    const xs = [], ys = []; let a = heading, x = 0, y = 0, before = 0;
    const relaxed = plug.thread.kind === 'filament' ? 0.68 : 0.78;
    for (let k = 0; k < n; k++) { const s = plug.shown * ringAt(k), ds = s - before; before = s; a += plug.thread.curl(plug.shown - s)[0] * ds; x += Math.cos(a) * ds * relaxed; y += Math.sin(a) * ds * relaxed; xs.push(x); ys.push(y); }
    return [xs, ys];
  }
  const api = {
    meshes: onSkin.meshes,
    // Finds the thread already standing in a pore, or starts one.
    rise(poreId, pore, uv, options) {
      let t = standing.get(poreId); if (t) return t;
      const thread = makeThread(pore, options); t = { poreId, plug: onSkin.add(thread, uv), lean: pore.lean, out: 0 }; standing.set(poreId, t); return t;
    },
    standing: (poreId) => standing.get(poreId),
    // out: share of the whole thread that is above the skin
    set(t, out) { t.out = out; const base = baseOf(t); onSkin.grow(t.plug, base, directionOf(t, base), Math.max(1e-4, out * t.plug.thread.length)); },
    // The skin under them is moving: threads near the instrument ride along with it.
    ride() {
      const { x, y, z } = skin.uniforms.uPress.value, near = (uv) => Math.hypot(uv[0] - x, uv[1] - y) < z * 3.2;
      for (const t of standing.values()) if (near(t.plug.uv)) api.set(t, t.out);
      for (const p of onSkin.list()) if (p.bed && near(p.uv)) { const lift = pressAt(skin.uniforms, p.uv[0], p.uv[1]).height; p.points.forEach((q, k) => q.copy(p.bed.points[k]).addScaledVector(p.bed.normals[k], lift)); onSkin.pose(p, { normals: p.bed.normals }); }
    },
    // Slips free: hops out and falls beside the pore.
    drop(t) {
      standing.delete(t.poreId); const { plug } = t; if (plug.slot < 0) return; plug.heading = rng() * 6.28;
      const away = -Math.PI / 2 + (rng() - 0.5) * 2.4, far = cmToUv(0.05 + plug.thread.radius * 2 + 0.05 * rng());
      const u = clamp(plug.uv[0] + Math.cos(away) * far), v = clamp(plug.uv[1] + Math.sin(away) * far);
      falling.push({ plug, t: 0, from: plug.points.map((p) => p.clone()), to: resting(plug, u, v), normal: baseOf(t).normal }); plug.uv = [u, v];
    },
    // Comes away on the instrument. group: the tool, spots: places in its own frame where a thread can cling.
    cling(t, group, spots) {
      standing.delete(t.poreId); const old = t.plug; if (onTool?.mesh.parent !== group) { onTool?.dispose(); onTool = createPlugs(group, material); stuck = []; }
      while (stuck.length >= 5) onTool.remove(stuck.shift());
      const plug = onTool.add(old.thread, old.uv); plug.shown = old.shown; const spot = spots[Math.floor(rng() * spots.length)], [xs, ys] = flat(plug, rng() * 6.28, onTool.RINGS), w = plug.thread.radius;
      const cx = xs.reduce((s, q) => s + q, 0) / xs.length, cy = ys.reduce((s, q) => s + q, 0) / ys.length;
      plug.points.forEach((p, k) => p.set(spot[0] + xs[k] - cx, spot[1] + ys[k] - cy, spot[2] + w * 0.85 + 0.015 * Math.sin(ringAt(k) * Math.PI)));
      onTool.pose(plug); stuck.push(plug); onSkin.remove(old);
    },
    // Vacuumed material never goes through grow/drop/cling. Its points are in
    // the clear tip's own frame and advance towards the pump after release.
    suck(group, id, source, uv, amount, free, thin = 1) {
      api.discard(id);
      if (group?.name === 'suction') pump(group).feed(source, uv, amount, free, thin);
    },
    discard(id) {
      const t = standing.get(id);
      if (t) { if (t.plug.slot >= 0) onSkin.remove(t.plug); standing.delete(id); }
    },
    // With a nozzle, collect material left on the skin by previous tools, including
    // threads still falling. Towels and swabs simply wipe it away.
    wipe(u, v, r, nozzle = null) {
      const q = cmToUv(r) ** 2; let n = 0;
      for (const p of onSkin.list()) {
        if ((p.uv[0] - u) ** 2 + (p.uv[1] - v) ** 2 >= q) continue;
        if (nozzle?.name === 'suction' && p.shown > 0) pump(nozzle).collect(p);
        onSkin.remove(p); n++;
        for (const [id, t] of standing) if (t.plug === p) standing.delete(id);
      }
      return n;
    },
    wipeTool() { onTool?.clear(); stuck = []; intake?.clear(); },
    clear() { onSkin.clear(); standing.clear(); falling.length = 0; api.wipeTool(); },
    update(dt) {
      intake?.update(dt);
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i]; f.t = Math.min(1, f.t + dt / FALL); if (f.plug.slot < 0) { falling.splice(i, 1); continue; }
        const e = f.t * f.t * (3 - 2 * f.t), hop = 0.05 * Math.sin(Math.PI * Math.sqrt(f.t));
        f.plug.points.forEach((p, k) => p.lerpVectors(f.from[k], f.to.points[k], e).addScaledVector(f.normal, hop)); onSkin.pose(f.plug, { lying: f.t > 0.7, normals: f.to.normals, strength: e ** 3 }); if (f.t >= 1) { f.plug.bed = f.to; falling.splice(i, 1); }
      }
    },
    count: () => onSkin.list().length,
    dispose() { onSkin.dispose(); onTool?.dispose(); intake?.dispose(); material.dispose(); },
  };
  return api;
}
