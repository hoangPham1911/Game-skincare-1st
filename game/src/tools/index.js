// Everything the player's hand does to the skin. main.js calls createTools once and update every frame.
import * as THREE from 'three';
import { cmToUv } from '../core/space.js';
import { onLang, t } from '../i18n/index.js';
import { createBlood, createSteam } from './drops.js';
import { INSTRUMENT_KEYS, kindOf } from './catalog.js';
import { createFilm } from './film.js';
import { createGlow } from './glow.js';
import { createHand, restingSkin } from './hand.js';
import { createInput } from './input.js';
import { createMaterials } from './materials.js';
import { createModels } from './models.js';
import { createInjectJob, createLightJobs } from './pointJobs.js';
import { createSound } from './sound.js';
import { createSpreadJobs, createWarmth } from './spreadJobs.js';
import { createSqueezeJob } from './squeezeJob.js';
import { createSurface } from './surface.js';
import { createThreads } from './threads.js';
import { createTowel } from './towel.js';
import { makeRng } from '../core/rng.js';

const SETTLED = 0.75; // seconds after which the skin has finished changing to another day

export function createTools({ scene, camera, dom, patch, pores, skin, heads, bus, game, rig }) {
  const surface = createSurface(patch.geometry), materials = createMaterials(), models = createModels(materials), sound = createSound();
  const hand = createHand({ scene, camera, skin, surface, materials }), threads = createThreads({ scene, skin, getReservoir: () => models.reservoir }), blood = createBlood({ scene, skin }), steam = createSteam({ scene });
  const film = createFilm({ scene, patch, surface, skin }), glow = createGlow({ scene, patch, surface, skin }), towel = createTowel({ scene, surface, material: materials.cloth }), warm = createWarmth();
  let shown = game.model(), chance = makeRng(shown.day + 1);
  // The patient cries out once for each step of pain. run: what the hand is doing now, it remembers how loud the patient has been.
  const hurts = (run, level) => { if (level <= (run.cried ?? 0)) return; run.cried = level; sound.ouch(shown.note.variant, level); bus.emit('pain', level); };
  const shared = { hurts, hand, skin, heads, pores, threads, blood, sound, bus, film, glow, steam, towel, warm, view: () => shown.view, warmth: (at) => warm.at(at), chance: () => chance() };
  const squeeze = createSqueezeJob(shared), spread = createSpreadJobs(shared), inject = createInjectJob({ ...shared, squeeze }), light = createLightJobs({ ...shared, squeeze });

  let tool = null, mode = 'once', kind = null, active = null, pointer = null, grab = null, towelLift = 1, held = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // Called on every pointer move and by the camera, so it must stay cheap. See surface.js.
  function hit(e) { const b = dom.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); ray.setFromCamera(ndc, camera); return surface.ray(ray.ray.origin, ray.ray.direction); }
  // Swellings move the skin under the pointer. The copy that rays meet follows them, a little per frame, once they have stopped changing.
  let still = 0, lifting = null;
  const riseAt = (u, v) => { const f = patch.frameAt(u, v); return restingSkin(skin, u, v).position.sub(f.position).dot(f.normal); };
  function followSkin(dt) {
    if (still > 0) { still -= dt; if (still <= 0) lifting = surface.lift(riseAt); }
    if (lifting && !active) for (const end = performance.now() + 2; performance.now() < end;) if (lifting.next().done) { lifting = null; break; }
  }
  // Skin of an earlier day, and a closed case, can be looked at but not touched.
  const locked = () => !shown.isLatest || shown.over || shown.finished;

  function select(id, nextMode = 'once') {
    const k = kindOf(id); mode = nextMode ?? 'once'; if (id != null && !k) return; if (id === tool) return;
    release(); if (id !== tool) threads.wipeTool(); tool = id ?? null; kind = k; hand.take(k ? models.get(k, id) : null); sound.touch(k === 'squeeze' && id !== 'finger');
    if (kind === 'towel') materials.cloth.color.set(id === 'coolTowel' ? 0x68b7dc : 0xa3b0b1);
    if (kind === 'cream' || kind === 'peel') hand.jump();
  }
  const jobOf = () => (kind === 'squeeze' ? squeeze : kind === 'inject' ? inject : kind === 'laser' || kind === 'led' ? light : kind ? spread : null);
  function down(e) {
    if (!kind || locked()) return; const h = hit(e); if (!h) return; const at = [h.uv.x, h.uv.y]; pointer = h; inject.settle(); active = jobOf(); grab = null;
    // The instrument may still be gliding: work happens where it is aimed.
    if (active === squeeze) { const r = squeeze.down(tool, at); grab = at; r.from = at; } else if (active === spread) { hand.uv = [...at]; hand.vel = [0, 0]; spread.down(kind, tool, mode, at); } else if (active === inject) inject.down(tool, at); else light.down(kind, tool, at);
  }
  function release() { if (!active) return null; const job = active; active = null; return job.up(pointer ? [pointer.uv.x, pointer.uv.y] : null); }

  let touring = false;
  const input = createInput({ dom, rig, onDown: down, onUp: release, onTilt: hand.tiltBy, onKey: (i) => !touring && bus.emit('tool:select', { id: INSTRUMENT_KEYS[i], mode: 'once' }), onGesture: sound.start });
  const caption = document.createElement('output');
  caption.style.cssText = 'position:fixed;bottom:16%;left:50%;transform:translateX(-50%);pointer-events:none;z-index:12;background:#152426dc;color:white;border-radius:1em;padding:.45em 1em;font:600 18px system-ui';
  caption.hidden = true;
  document.body.append(caption);
  let hideCaption, painKey;
  const offs = [
    bus.on('clinic',on => { touring=on; input.state.at=null; pointer=null; if (on) caption.hidden=true; }),
    bus.on('pain', level => {
      painKey = level === 2 ? 'tools.hurt' : 'tools.ouch';
      caption.textContent = t(painKey);
      caption.hidden = false;
      clearTimeout(hideCaption);
      hideCaption = setTimeout(() => { caption.hidden = true; }, 1400);
    }),
    onLang(() => { if (painKey) caption.textContent = t(painKey); }),
    bus.on('tool:select', (o) => select(o?.id, o?.mode)), bus.on('action', (a) => { if (a.type === 'led') light.shine(); if (a.product === 'coolTowel') squeeze.flushAt([a.u, a.v], 1.2, -0.32); }), bus.on('gore', ({ value }) => blood.setGore(value)), bus.on('volume', ({ value }) => sound.setVolume(value)),
    bus.on('model', (m) => { still = SETTLED; lifting = null; const other = m.why === 'start' || m.view.day !== shown.view.day; shown = m; if (!other) return; active = null; squeeze.settle(); inject.settle(); spread.settle(); light.settle(); threads.clear(); blood.clear(); film.clear(); warm.clear(); if (m.why === 'start') { squeeze.forget(); models.reservoir?.reset(); } chance = makeRng(m.view.day + 1); }),
    onLang(() => dom.setAttribute('aria-label', t('tools.skinArea'))),
  ];
  dom.setAttribute('role', 'application'); dom.setAttribute('aria-label', t('tools.skinArea'));

  // One instrument pose for every kind of work.
  function carry(dt, work) {
    const target = work?.target ?? (pointer ? [pointer.uv.x, pointer.uv.y] : null), down_ = !!work, heavy = kind === 'towel' ? 0.5 : kind === 'cream' || kind === 'swab' || kind === 'peel' ? 0.8 : 1;
    if (kind === 'towel') {
      if (target) { const k = 1 - Math.exp(-dt * 9); if (!towel.mesh.visible) hand.uv = [...target]; const before = [...hand.uv]; hand.uv = hand.uv.map((x, i) => x + (target[i] - x) * k); hand.speed = (Math.hypot(hand.uv[0] - before[0], hand.uv[1] - before[1]) * 10) / Math.max(dt, 1e-3); const f = hand.restAt(hand.uv[0], hand.uv[1]); hand.brisk = Math.min(1, hand.speed / 12) ** 0.6; hand.position.copy(f.position); const c = cmToUv(0.7); for (const [a, b] of [[c, 0], [-c, 0], [0, c], [0, -c]]) f.normal.add(hand.restAt(hand.uv[0] + a, hand.uv[1] + b).normal); hand.normal.lerp(f.normal.normalize(), 1 - Math.exp(-dt * 9)).normalize(); }
      towelLift += ((down_ ? 0 : 1) - towelLift) * (1 - Math.exp(-dt * 11)); towel.mesh.visible = !!target; if (target) towel.place(hand.position, hand.normal, towelLift); return;
    }
    towel.mesh.visible = false;
    hand.update(dt, { target: locked() ? null : target, depth: (work?.depth ?? 0) + (work?.insert ?? 0), height: kind === 'laser' ? 0.02 : kind === 'inject' ? 0.12 : 0.07, down: down_, stiffness: heavy });
    if (work?.insert && hand.model) { // the needle goes in along its own axis, not straight down
      const e = hand.model.elevation + hand.lift; hand.model.group.translateX(-work.insert * Math.cos(e)); hand.model.group.translateZ(work.insert * (1 - Math.sin(e)));
    }
  }

  // Shaders compile the first time a thing is drawn, which would freeze the first squeeze. So everything is drawn once,
  // too small to see, in the very first frame, while the game is still loading.
  let warmUp = 3; const swatch = new THREE.Group();
  function prime() {
    if (warmUp === 3) {
      const box = new THREE.BoxGeometry(1e-4, 1e-4, 1e-4), at = patch.frameAt(0.5, 0.5).position; swatch.position.copy(at); for (const m of Object.values(materials)) if (m.isMaterial) { const x = new THREE.Mesh(box, m); x.frustumCulled = false; swatch.add(x); } scene.add(swatch); materials.seeThrough(true);
      film.prime(); for (const m of [film.mesh, glow.mesh, blood.mesh, steam.mesh, ...threads.meshes]) m.visible = true;
    } else if (warmUp === 2) materials.seeThrough(false); // solid and see-through are two shaders
    else { scene.remove(swatch); swatch.children[0].geometry.dispose(); film.settle(); glow.settle(); for (const m of [blood.mesh, steam.mesh, ...threads.meshes]) m.visible = false; }
    warmUp--;
  }

  return {
    update(dt, time = 0) {
      if (warmUp) { prime(); if (warmUp) return; }
      followSkin(dt);
      if (rig.dragging()) pointer = active ? pointer : null; else if (input.state.at) pointer = hit(input.state.at) ?? (active ? pointer : null); else if (!active && !input.state.tilting) pointer = held;
      const drag = active === squeeze && pointer && grab ? [pointer.uv.x - grab[0], pointer.uv.y - grab[1]] : [0, 0];
      const a = squeeze.update(dt, drag), b = spread.update(dt), c = inject.update(dt), d = light.update(dt, locked() ? null : kind);
      carry(dt, a ?? b ?? c ?? d); if (!active) sound.slide(0); else if (active === spread && kind === 'cream') sound.slide(0.5 * hand.brisk);
      const moving = squeeze.dentMoving || inject.rising; if (moving) threads.ride(); warm.update(dt); threads.update(dt); blood.update(dt, moving); steam.update(dt, time); dom.style.cursor = hand.on || towel.mesh.visible ? 'none' : '';
    },
    busy: () => !!active, current: () => tool, hit,
    // Tests: place(uv) parks the instrument without a mouse, press() squeezes at once and returns the action.
    place(u, v) { held = u == null ? null : { uv: { x: u, y: v } }; pointer = held; hand.jump(); },
    press({ tool: id = kind === 'squeeze' ? tool : 'extractor', u = 0.5, v = 0.45, poreId, ...rest } = {}) { const at = poreId >= 0 ? [pores.u[poreId], pores.v[poreId]] : [u, v]; return squeeze.instant({ tool: id, at, ...rest }); },
    parts: { hand, threads, blood, film, squeeze, sound, surface, warm, models },
    dispose() { clearTimeout(hideCaption); caption.remove(); release(); input.dispose(); for (const f of offs) f(); hand.take(null); for (const x of [threads, blood, steam, film, glow, towel, models, materials, sound]) x.dispose(); dom.style.cursor = ''; },
  };
}
