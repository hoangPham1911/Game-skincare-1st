import * as THREE from 'three';
import { createBus } from './core/bus.js';
import { createGame } from './core/game.js';
import { createCameraRig, PRESETS } from './core/cameraRig.js';
import { swellRoom } from './core/opening.js';
import { lerpView } from './core/view.js';
import { loadPatch } from './face/patch.js';
import { makePores } from './skin/pores.js';
import { bakeSkinMaps } from './skin/bake.js';
import { createStatePainter } from './skin/statePainter.js';
import { createSkinMaterial } from './render/skinMaterial.js';
import { createPipeline } from './render/pipeline.js';
import { createHeads } from './render/heads.js';
import { createClinic } from './render/clinic.js';
import { createStage } from './render/stage.js';
import { createTools } from './tools/index.js';
import { createUI } from './ui/index.js';
import { recall } from './ui/storage.js';
import { initLang, setLang, t } from './i18n/index.js';
import * as sim from './sim/index.js';

// Address options: seed and case choose the patient. The rest is for the automatic tests:
// ?lang=en&cam=macro&ui=0&intro=0 (no first sheets)&quality=low&still=1 (stopped clock)
const q = new URLSearchParams(location.search);
const seed = Number(q.get('seed') ?? 1), caseId = q.get('case') ?? sim.cases[0].id, still = q.get('still') === '1', quality = q.get('quality') ?? recall('quality', 'low');
initLang(q.get('lang') ?? undefined);
const boot = document.getElementById('boot'), canvas = document.getElementById('view'), uiRoot = document.getElementById('ui');

async function begin() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 80), bus = createBus();
  const bake = (level) => bakeSkinMaps(renderer, pores, { size: level === 'high' ? 4096 : 2048, patch });

  const patch = await loadPatch(sim.patientNote(caseId, { seed }).variant), pores = makePores({ seed, patch });
  let maps = bake(quality);
  const painter = createStatePainter(renderer, { size: 1024, patch }), at = new THREE.Vector3();
  const heightAt = (u, v) => { const h = painter.heightAt(u, v); if (h <= 0) return h; at.copy(patch.frameAt(u, v).position); return h * swellRoom(at.x, at.y); };
  const skin = createSkinMaterial({ maps, state: painter.textures, quality, patch, heightAt });
  const skinMesh = new THREE.Mesh(patch.geometry, skin.material); skinMesh.castShadow = skinMesh.receiveShadow = true; scene.add(skinMesh);
  const heads = createHeads(patch, pores, skin); scene.add(heads.mesh);
  const stage = createStage({ scene, renderer, patch, quality }), pipeline = createPipeline(renderer, { quality });
  const game = createGame({ sim, bus, caseId, seed });
  let tools;
  const rig = createCameraRig({ camera, dom: canvas, patch, pick: (e) => tools?.hit(e) });
  tools = createTools({ scene, camera, dom: canvas, patch, pores, skin, heads, bus, game, rig });
  let clinic, touring=false, lampOn=false;
  bus.on('clinic',on => {
    touring=on;
    if (on) {
      clinic ??= createClinic(renderer,scene.environment,bus);
      clinic.visit(lampOn);
    }
  });
  bus.on('room-input',event => { if (touring) clinic.input(event); });
  bus.on('lamp',on => {
    lampOn=on;
    stage.inspect(on);
    skin.uniforms.uPolarised.value = on ? 1 : 0;
    if (touring) clinic.visit(on);
  });
  if (q.get('ui') !== '0') createUI(uiRoot, { bus, game, sim, rig, tools });

  const MORPH = 0.7; // seconds for the skin to change from one shown day to the next
  let from = null, to = game.model().view, blend = 1;
  const paint = (v) => { painter.paint(v); heads.update(v); maps.updatePores(v.pores, v.clog); skin.uniforms.uSkinTone.value = v.skinTone ?? 0.35; };
  paint(to);
  bus.on('model', (m) => {
    // Another patient has another face and other pores. Opening the page again also gives the graphics memory back.
    if (m.seed !== seed || m.caseId !== caseId) { boot.hidden = false; q.set('seed', m.seed); q.set('case', m.caseId); q.set('intro', '0'); location.search = q; return; }
    const quick = still || m.why === 'start' || m.why === 'action';
    from = quick ? null : lerpView(from, to, blend); to = m.view; blend = quick ? 1 : 0; if (quick) paint(to);
  });
  bus.on('gore', ({ value }) => { skin.uniforms.uGore.value = value; });
  let level = quality;
  bus.on('quality', ({ value }) => {
    if (value === level) return; level = value; skin.setQuality(value); pipeline.setQuality(value); resize();
    const old = maps; maps = bake(value); skin.uniforms.uSurface.value = maps.surface; skin.uniforms.uTone.value = maps.tone; maps.updatePores(to.pores, to.clog); old.dispose();
  });

  function resize() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); pipeline.setSize(w, h); }
  addEventListener('resize', resize); resize();

  let last = performance.now(), time = 0;
  function step(dt) {
    if (touring) { clinic.render(); return; }
    time += dt; skin.uniforms.uTime.value = time;
    if (blend < 1) { blend = Math.min(1, blend + dt / MORPH); paint(lerpView(from, to, blend * blend * (3 - 2 * blend))); }
    rig.update(dt); tools.update(dt, time); stage.update(dt, time);
    pipeline.render(scene, camera);
  }
  const paced = q.get('pace') !== '0';
  function loop(now) { const gap = now - last, dt = Math.min(0.1, gap / 1000); last = now; if (!window.__game.paused) { if (paced && !touring) pipeline.pace(gap); step(dt); } requestAnimationFrame(loop); }

  window.__game = {
    ready: false, paused: still, THREE, renderer, scene, camera, bus, game, sim, rig, tools, skin, pipeline, painter, pores, patch, stage, PRESETS, setLang, get maps() { return maps; },
    show(view) { from = null; to = view; blend = 1; paint(view); },
    // Draws exact frames for the tests, independent of the clock.
    frames(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); renderer.getContext().finish(); },
  };
  if (q.get('cam')) rig.set(q.get('cam'));
  for (let i = 0; i < 4; i++) step(1 / 60); // the first frames compile every shader
  renderer.getContext().finish(); boot.hidden = true; window.__game.ready = true; requestAnimationFrame(loop);
}
begin().catch((e) => { boot.hidden = false; boot.dataset.failed = ''; boot.textContent = t('ui.failed'); console.error(e); });
