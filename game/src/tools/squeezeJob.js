// Finger, extractor, needle and suction: joins the force model to the dent, the threads, the blood and the sounds.
import { clamp, cmToUv, smooth } from '../core/space.js';
import { painOfPress } from './cries.js';
import { createStroke, createSqueeze, INSTRUMENTS, neighbourFlow, poreTraits, pusTraits, reachOf } from './squeeze.js';

const CLING = { extractor: [[0.2, 0.02, 0.045], [0.05, 0.15, 0.045], [0.1, -0.15, 0.045]], needle: [[0.12, 0, 0.02]] };

const round = (q) => Math.round(q * 1e4) / 1e4;

export function createSqueezeJob(x) {
  const { hand, skin, pores, threads, blood, sound, bus } = x, u = skin.uniforms;
  let run = null, pull = [0, 0];
  const recoil = { t: 9, depth: 0, dir: [0, 0] }, loosened = new Map();

  // How a pore is today: its own state, or the table times how full the pores around it are.
  const today = (i) => { const v = x.view(); return v.pores[i] ?? { plug: pores.plug[i] * (v.clog?.[pores.region[i]] ?? 1) }; };
  function nearest(at, reach) {
    const c = cmToUv(reach); let best = -1, score = 0;
    for (let i = 0; i < pores.count; i++) { const d = Math.hypot(pores.u[i] - at[0], pores.v[i] - at[1]); if (d > c) continue; const s = (1.15 - d / c) * (0.25 + today(i).plug); if (s > score) { score = s; best = i; } }
    return best;
  }
  const pusAt = (at) => x.view().lesions.find((l) => (l.pus ?? 0) > 0.2 && Math.hypot(l.u - at[0], l.v - at[1]) < cmToUv(Math.max(0.15, l.r)));

  // Starts a press. `at` is the uv under the instrument.
  function begin(tool, at) {
    const k = INSTRUMENTS[tool], boil = pusAt(at), poreId = boil ? -1 : nearest(at, k.reach);
    const pore = boil ? pusTraits(boil, 9000 + Math.round(boil.u * 999)) : poreId >= 0 ? poreTraits(pores, poreId, today(poreId)) : null;
    const spot = boil ? [boil.u, boil.v] : poreId >= 0 ? [pores.u[poreId], pores.v[poreId]] : [...at], soft = x.warmth(spot), key = boil ? `pus${boil.id}` : poreId;
    const near = []; const c = cmToUv(reachOf(tool));
    for (let i = 0; i < pores.count && near.length < 14; i++) { const d = Math.hypot(pores.u[i] - spot[0], pores.v[i] - spot[1]); if (i === poreId || d > c || pores.plug[i] < 0.2) continue; near.push({ id: i, d: d * 10, pore: poreTraits(pores, i, today(i)), out: 0 }); }
    const model = createSqueeze({ tool, pore, soft, loose: loosened.get(key) ?? 0 }), old = threads.standing(key);
    return { tool, k, spot, poreId, key, pore, model, near, old: old ? old.out : 0, thread: old, action: { u: round(spot[0]), v: round(spot[1]), poreId, plug: round(poreId >= 0 ? pores.plug[poreId] : 0) } };
  }
  // The stroke solver works in cm. Store only the changed pores on the action.
  function stroke(tool, spot) {
    const near = ([x0, y0], radius) => {
      const list = [];
      for (let i = 0; i < pores.count; i++) {
        const u = pores.u[i], v = pores.v[i];
        if ((10*u-x0)**2 + (10*v-y0)**2 > radius*radius) continue;
        const pore = poreTraits(pores, i, today(i));
        if (pore.kind === 'empty') continue;
        list.push({ key: i, at: [10*u, 10*v], pore, soft: x.warmth([u,v]), loose: loosened.get(i) ?? 0 });
      }
      return list;
    };
    return { tool, spot, k: INSTRUMENTS[tool], sweeping: true,
      model: createStroke({ tool, at: spot.map(v => v*10), near }) };
  }

  const react = (r) => x.hurts(r, painOfPress(r.model, r.k));

  function aspirate(source, id, uv, out, free, thin = 1) {
    const amount = out - (source.drawn ?? 0);
    if (amount <= 0) return;
    source.drawn = out;
    threads.suck(hand.model?.group, id, source, uv, amount, free, thin);
  }
  function collectLoose(r) {
    if (r.model.force > 0.25) threads.wipe(...r.spot, r.k.radius, hand.model?.group);
  }

  function sweep(r, dt, drag) {
    const m = r.model.step(dt, r.from.map((v,i) => (v + drag[i])*10), hand.tilt);
    react(r);
    r.spot = m.at.map(cmToUv);
    pull = m.pull.map(cmToUv);
    if (r.tool === 'suction') {
      sound.suction(m.force);
      collectLoose(r);
    } else sound.press(m.force * (m.sliding ? 1 : 0.35));
    // Several filaments can release on the same frame. Mix a single pop for the group.
    r.popDelay = Math.max(0, (r.popDelay ?? 0) - dt);
    for (const e of m.events) {
      if (e.type === 'bleed' && r.tool !== 'suction') blood.well(...e.at.map(cmToUv), m.harm);
      if (e.type === 'slip' && !r.popDelay) {
        sound.pop(r.tool === 'suction' ? 0.18 : 0.45, clamp(e.pore.pore.radiusMm / 0.3));
        r.popDelay = 0.06;
      }
      if (e.type === 'crackle') sound.crackle(e.pore.pore.hard);
      if (e.type === 'break') sound.snap();
    }
    for (const p of m.pores.values()) {
      if (!p.out || p.collected) continue;
      if (r.tool === 'suction') {
        if (p.out > (p.drawn ?? 0)) {
          x.heads?.lift(p.key, p.pore.plug * (1 - p.out));
          aspirate(p, p.key, p.at.map(cmToUv), p.out, p.slipped || p.broken);
        }
        p.collected = p.slipped || p.broken;
        continue;
      }
      if (!p.moving && !p.slipped) continue;
      x.heads?.lift(p.key,p.pore.plug*(1-p.out));
      const t = threads.standing(p.key) ?? threads.rise(p.key, p.pore, p.at.map(cmToUv), { share: 1 });
      if (t.plug.slot >= 0) threads.set(t, p.out);
      if (p.slipped) {
        if (hand.model && CLING[r.tool] && t.plug.slot >= 0) threads.cling(t, hand.model.group, CLING[r.tool]);
        else threads.discard(p.key);
        p.collected = true;
      }
    }
    return { target: r.spot, depth: Math.max(0, showDent(r)) * 0.92 };
  }

  function endSweep(r) {
    const { worked, worst, force, overshoot } = r.model.release();
    for (const p of worked) threads.discard(p.key);
    const [first, ...others] = worked.filter(p => p.extracted > 0).map(p => ({
      poreId: p.key, u: pores.u[p.key], v: pores.v[p.key], plug: pores.plug[p.key], extracted: p.extracted
    }));
    const at = overshoot > 0 ? worst.map(cmToUv) : r.spot;
    return { type: 'squeeze', tool: r.tool, force, overshoot, angle: worked[0]?.angle ?? 1,
      u: at[0], v: at[1], poreId: -1, extracted: 0, ...first, others,
      injury: overshoot > 0 ? { u: at[0], v: at[1] } : undefined };
  }

  function sounds(r) {
    for (const e of r.model.events) {
      if (e === 'crackle') sound.crackle(r.pore.hard); else if (e === 'break') sound.snap();
      else if (e === 'slip') sound.pop(r.pore.kind === 'blackhead' ? 0.45 : 0.9, clamp(r.pore.radiusMm / 0.3));
      else if (e === 'start' && r.pore.hard > 0.45) sound.crackle(0.2);
    }
  }
  // Moves the threads to match the force model. How far out: what was out before plus the rest of the plug.
  function rise(r, dt) {
    const m = r.model, vacuum = r.tool === 'suction';
    if (vacuum) collectLoose(r);
    if (r.pore && m.out > 0 && r.k.most === 1) {
      x.heads?.lift(r.key,r.pore.plug*(1-m.out));
      if (vacuum) aspirate(r, r.key, r.spot, m.out, m.slipped || m.broken);
      else {
        r.thread ??= threads.rise(r.key, r.pore, r.spot, { share: 1 });
        if (r.thread.plug.slot >= 0) threads.set(r.thread, clamp(r.old + (1 - r.old) * m.out, 0.02, 1));
      }
    }
    for (const n of r.near) {
      const want = neighbourFlow(n.pore, r.tool, m.force, n.d); if (want <= n.out) continue; n.out += (want - n.out) * Math.min(1, dt * 9); if (n.out < 0.04) continue;
      x.heads?.lift(n.id,n.pore.plug*(1-n.out));
      if (vacuum) {
        aspirate(n, n.id, [pores.u[n.id], pores.v[n.id]], n.out, false, 0.8);
        continue;
      }
      const t = threads.standing(n.id) ?? threads.rise(n.id, n.pore, [pores.u[n.id], pores.v[n.id]], { thin: 0.8 }); if (n.out > t.out) threads.set(t, n.out);
    }
  }
  function bleed(r) { if (r.model.blood > 0 && !(r.tool === 'suction')) { blood.well(r.spot[0], r.spot[1] - 0.0008, r.model.blood); } }

  function finish(r) {
    const result = r.model.release(), slipped = r.model.slipped, { broken } = r.model;
    if (r.model.loosened > 0.05) loosened.set(r.key, Math.max(loosened.get(r.key) ?? 0, r.model.loosened));
    if (r.tool !== 'suction' && r.thread && r.thread.plug.slot >= 0) {
      if (slipped && r.tool !== 'finger' && x.chance() < 0.45 && hand.model) threads.cling(r.thread, hand.model.group, CLING[r.tool]);
      else if (slipped || broken) threads.drop(r.thread); else threads.set(r.thread, clamp(r.old + (1 - r.old) * r.model.out, 0.02, 1));
    }
    const others = [];
    for (const n of r.near) {
      if (n.out < 0.04) continue;
      threads.discard(n.id);
      others.push({ poreId: n.id, u: pores.u[n.id], v: pores.v[n.id], plug: pores.plug[n.id], extracted: n.out });
    }
    bleed(r); return { ...result, ...r.action, others };
  }
  const showDent = (r) => {
    const m = r.model, give = m.slipped ? 1.12 : 1, depth = r.k.depth * (1 - (1 - m.force) ** 1.6) * give;
    u.uPress.value.set(r.spot[0] + pull[0] * 0.4, r.spot[1] + pull[1] * 0.4, cmToUv(r.k.radius), depth); u.uPressRing.value = r.k.ring;
    const need = r.pore?.lean ?? [0, 0], t = hand.tilt; u.uPressDir.value.set(cmToUv((t[0] - need[0] * 0.3) * 0.05 * m.force) + pull[0], cmToUv((t[1] - need[1] * 0.3) * 0.05 * m.force) + pull[1]);
    u.uFlush.value.set(r.spot[0], r.spot[1], cmToUv(Math.max(0.14, r.k.radius * 0.95)), -smooth(0.04, 0.6, m.force) * (r.tool === 'suction' ? -0.55 : r.tool === 'needle' ? 0.25 : 0.95)); return depth;
  };
  const flush = { v: 0, want: 0 };
  return {
    down(tool, at) { run = (tool === 'extractor' || tool === 'suction') && !pusAt(at) ? stroke(tool, at) : begin(tool, at); run.from = at; recoil.t = 9; pull = [0, 0]; sound.touch(tool === 'extractor' || tool === 'needle'); if (tool === 'needle') sound.prick(); return run; },
    // drag: how far the pointer has moved away from where the press began, in uv. The skin follows a little, then holds.
    update(dt, drag) {
      if (run) {
        if (run.sweeping) return sweep(run, dt, drag);
        const far = Math.hypot(drag[0], drag[1]) || 1, max = cmToUv(0.07), k = (max * (1 - Math.exp(-far / (max * 3)))) / far; pull[0] += (drag[0] * k - pull[0]) * Math.min(1, dt * 14); pull[1] += (drag[1] * k - pull[1]) * Math.min(1, dt * 14);
        run.model.step(dt, hand.tilt, Math.hypot(...drag)*10); react(run); const depth = showDent(run); sounds(run); rise(run, dt); if (run.model.overshoot > 0.35) bleed(run);
        if (run.tool === 'suction') { sound.suction(0.25 + 0.75 * run.model.force + 0.5 * (1 - run.model.angle)); if (run.model.angle < 0.3) sound.slide(0.3); } else sound.press(run.model.moving ? 0.9 : 0.35 * run.model.force);
        hand.model?.setPinch?.(smooth(0, 0.7, run.model.force));
        return { target: [run.spot[0] + pull[0], run.spot[1] + pull[1]], depth: Math.max(0, depth) * 0.92 };
      }
      if (recoil.t < 1.2) { // the skin springs back and trembles once
        recoil.t += dt; const e = Math.exp(-recoil.t * 11) * Math.cos(recoil.t * 26); u.uPress.value.w = recoil.t >= 1.2 ? 0 : recoil.depth * e; u.uPressDir.value.set(recoil.dir[0] * e, recoil.dir[1] * e);
      }
      if (Math.abs(flush.want) > 0.002 || Math.abs(flush.v) > 0.002) { flush.v += (flush.want - flush.v) * (1 - Math.exp(-dt * (flush.want > flush.v ? 4.5 : 1.2))); flush.want *= Math.exp(-dt / 7); u.uFlush.value.w = flush.v; }
      return null;
    },
    up() {
      if (!run) return null; const r = run; run = null; const action = r.sweeping ? endSweep(r) : finish(r); recoil.t = 0; recoil.depth = u.uPress.value.w; recoil.dir = u.uPressDir.value.toArray(); hand.model?.setPinch?.(0);
      flush.v = u.uFlush.value.w; flush.want = clamp(0.12 + 0.5 * action.force * (r.tool === 'needle' ? 0.5 : 1) + 0.5 * action.overshoot); sound.press(0); sound.suction(0); if (r.tool === 'suction') sound.unseal(action.force);
      bus.emit('action', action); return action;
    },
    // The same squeeze without waiting, for tests. hold: seconds, or 'slip' to let go just after the plug comes free.
    instant({ tool, at, hold = 'slip', tilt = [0, 0], ...rest }) {
      if ((tool === 'extractor' || tool === 'suction') && !pusAt(at)) {
        const r = stroke(tool, at);
        const duration = hold === 'slip' ? 1.35 : hold;
        for (let i = 0; i < Math.round(duration * 60); i++) {
          const slide = tool === 'extractor' && hold === 'slip' ? clamp((i / 60 - 0.5) * 1.4) * 0.42 : 0;
          r.model.step(1 / 60, [at[0] * 10 + slide, at[1] * 10], tilt);
        }
        const action = { ...endSweep(r), ...rest };
        bus.emit('action', action);
        return action;
      }
      const r = begin(tool, at), end = hold === 'slip' ? 2.4 : hold; let extra = 0;
      for (let t = 0; t < end && extra < 0.12; t += 1 / 60) { r.model.step(1 / 60, tilt); rise(r, 1 / 60); if (hold === 'slip' && r.model.slipped) extra += 1 / 60; }
      const action = { ...finish(r), ...rest }; bus.emit('action', action); return action;
    },
    settle() { run = null; recoil.t = 9; flush.v = flush.want = 0; u.uPress.value.w = 0; u.uPressDir.value.set(0, 0); u.uFlush.value.w = 0; hand.model?.setPinch?.(0); },
    // Skin that was pushed by another item keeps its own colour fade.
    flushAt(at, r, amount) { u.uFlush.value.set(at[0], at[1], cmToUv(r), u.uFlush.value.w); flush.v = u.uFlush.value.w; flush.want = amount; },
    get dentMoving() { return !!run || recoil.t < 0.6; },
    forget() { loosened.clear(); },
  };
}
