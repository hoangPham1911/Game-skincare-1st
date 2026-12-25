// Items that work on one point: syringe, laser, LED panel.
import * as THREE from 'three';
import { clamp, cmToUv, smooth } from '../core/space.js';
import { painOfInjection, painOfLaser } from './cries.js';

const round = (x) => Math.round(x * 1000) / 1000, up4 = (at) => ({ u: Math.round(at[0] * 1e4) / 1e4, v: Math.round(at[1] * 1e4) / 1e4 });

export function createInjectJob({ hand, skin, sound, bus, squeeze, hurts }) {
  const u = skin.uniforms; let run = null, wheal = null;
  const FULL = 2.2, ENTER = 0.28; // seconds to empty the syringe, seconds for the needle to go in
  return {
    down(id, at) { run = { id, at: [...at], t: 0, dose: 0, pricked: false }; wheal = null; u.uPressRing.value = 0; u.uPressDir.value.set(0, 0); },
    update(dt) {
      if (run) {
        run.t += dt; const enter = smooth(0, ENTER, run.t); if (enter > 0.35 && !run.pricked) { run.pricked = true; sound.prick(); }
        if (run.t > ENTER + 0.1) run.dose = Math.min(1, run.dose + dt / FULL); sound.syringe(run.t > ENTER + 0.1 && run.dose < 1 ? 0.8 : 0); hand.model.setPlunger?.(run.dose);
        hurts(run, painOfInjection(run.pricked, run.dose));
        // First the skin dips under the point, then it lifts into a pale dome as fluid goes in.
        const dip = 0.028 * Math.sin(Math.PI * clamp(run.t / (ENTER * 1.4))), dome = 0.1 * Math.sqrt(run.dose);
        u.uPress.value.set(run.at[0], run.at[1], cmToUv(run.dose > 0 ? 0.17 + 0.16 * Math.sqrt(run.dose) : 0.07), dip - dome); u.uFlush.value.set(run.at[0], run.at[1], cmToUv(0.16 + 0.17 * Math.sqrt(run.dose)), -0.8 * smooth(0, 0.35, run.dose));
        return { target: run.at, depth: -dome * 0.35, insert: 0.3 * enter };
      }
      if (wheal) { // spreads out and sinks over several seconds
        wheal.t += dt; const left = Math.exp(-wheal.t / 5.5); u.uPress.value.w = wheal.depth * left; u.uPress.value.z = wheal.r * (1 + 0.25 * (1 - left)); if (wheal.t > 24) { u.uPress.value.w = 0; wheal = null; }
      }
      hand.model?.setPlunger?.(0); return null;
    },
    up() {
      if (!run) return null; const r = run; run = null; sound.syringe(0); wheal = { t: 0, depth: u.uPress.value.w, r: u.uPress.value.z }; squeeze.flushAt(r.at, 0.25, 0.3);
      if (r.dose < 0.02) return null; const action = { type: 'inject', product: r.id, ...up4(r.at), dose: round(r.dose) }; bus.emit('action', action); return action;
    },
    get rising() { return !!run || !!wheal; },
    settle() { run = null; wheal = null; },
  };
}

export function createLightJobs({ hand, glow, sound, bus, squeeze, skin, hurts }) {
  let run = null, flash = 0, flashAt = [0.5, 0.5], flashPower = 0, led = 0, session = 0; const from = new THREE.Vector3();
  return {
    down(kind, id, at) { run = { kind, id, at: [...at], t: 0 }; },
    update(dt, kind) {
      if (run) run.t += dt; flash = Math.max(0, flash - dt / 0.22); const { uv, normal, position, on } = hand; from.copy(position).addScaledVector(normal, 3);
      session = Math.max(0, session - dt); led += ((session > 0 || run?.kind === 'led' ? 1 : 0) - led) * (1 - Math.exp(-dt * 3.5)); sound.led(led > 0.02 ? led : 0);
      if (flash > 0) { const f = flash * flash * (0.5 + 0.7 * flashPower); glow.show(flashAt, 0.12, f, [3.4, 3.1, 2.5], [2.2, 0.75, 0.30], 1.0, from); }
      else if (led > 0.01) glow.show([0.5, 0.5], 4.2, led, [0.16, 0.012, 0.010], [0.62, 0.075, 0.06], 7, from.set(0, 1, 14));
      else if (kind === 'laser' && on) { const charge = run ? clamp(run.t / 1.1) : 0; glow.show(uv, 0.05, 1 + 0.8 * charge + 0.12 * Math.sin(run ? run.t * 40 : 0), [2.6, 0.10, 0.05], [0.42, 0.012, 0.006], 0.35, from); }
      else glow.hide();
      if (run?.kind === 'laser') return { target: run.at, depth: 0 }; return run ? { depth: 0 } : null;
    },
    // The panel hangs outside the picture, so all that is seen is its light.
    shine() { session = 2.6; },
    up() {
      if (!run) return null; const r = run; run = null; let action;
      if (r.kind === 'laser') { const energy = clamp(0.12 + r.t / 1.3); flash = 1; flashPower = energy; flashAt = r.at; sound.zap(energy); hurts(r, painOfLaser(energy)); skin.uniforms.uPress.value.w = 0; squeeze.flushAt(r.at, 0.2, 0.25 + 0.55 * energy); action = { type: 'laser', ...up4(r.at), r: 0.17, energy: round(energy) }; }
      else { if (r.t < 0.4) return null; action = { type: 'led' }; }
      bus.emit('action', action); return action;
    },
    settle() { run = null; flash = session = 0; },
  };
}
