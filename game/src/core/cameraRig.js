// Orbits a focus point on the skin. Middle drag (or Alt + left drag) turns the face, wheel zooms towards the pointer.
import * as THREE from 'three';
import { clamp } from './space.js';

export const PRESETS = {
  whole: { u: 0.5, v: 0.455, yaw: 0, pitch: 0, dist: 19 },
  nose: { u: 0.5, v: 0.45, yaw: 0.25, pitch: 0.05, dist: 11 },
  close: { u: 0.47, v: 0.44, yaw: -0.3, pitch: 0.08, dist: 6 },
  macro: { u: 0.46, v: 0.42, yaw: -0.4, pitch: 0.05, dist: 3.4 },
  side: { u: 0.62, v: 0.45, yaw: 0.95, pitch: 0.05, dist: 12 },
  cheek: { u: 0.83, v: 0.45, yaw: 0.45, pitch: 0, dist: 8 },
  below: { u: 0.5, v: 0.36, yaw: 0.2, pitch: -0.65, dist: 8 },
};
export function createCameraRig({ camera, dom, patch, pick }) {
  const want = { ...PRESETS.whole }, now = { ...want };
  const focus = new THREE.Vector3(), dir = new THREE.Vector3();
  let drag = null, lens = 1, pointer = null;
  const place = () => {
    focus.copy(patch.frameAt(now.u, now.v).position);
    dir.set(Math.sin(now.yaw) * Math.cos(now.pitch), Math.sin(now.pitch), Math.cos(now.yaw) * Math.cos(now.pitch));
    camera.position.copy(focus).addScaledVector(dir, now.dist); camera.lookAt(focus); camera.updateMatrixWorld();
  };
  const limit = () => { want.yaw = clamp(want.yaw, -1.15, 1.15); want.pitch = clamp(want.pitch, -0.75, 0.75); want.dist = clamp(want.dist, 2.6, 26); want.u = clamp(want.u, 0.08, 0.92); want.v = clamp(want.v, 0.22, 0.72); };
  const down = (e) => { if (e.button === 1 || (e.button === 0 && e.altKey)) { drag = { x: e.clientX, y: e.clientY, id: e.pointerId, pan: e.shiftKey }; dom.setPointerCapture(e.pointerId); e.preventDefault(); e.stopImmediatePropagation(); } };
  const move = (e) => {
    pointer = { clientX: e.clientX, clientY: e.clientY };
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan || lens > 1 && !e.ctrlKey) { want.u -= dx * now.dist * 0.00009 / camera.zoom; want.v += dy * now.dist * 0.00009 / camera.zoom; } else { want.yaw -= dx * 0.006; want.pitch += dy * 0.005; } limit();
  };
  const up = (e) => { if (drag?.id === e.pointerId) drag = null; };
  const wheel = (e) => {
    e.preventDefault(); const k = Math.exp(clamp(e.deltaY, -240, 240) * 0.0012), before = want.dist; want.dist *= k; limit();
    if (want.dist < before) { const h = pick?.(e); if (h) { const s = 1 - want.dist / before; want.u += (h.uv.x - want.u) * s; want.v += (h.uv.y - want.v) * s; limit(); } }
  };
  dom.addEventListener('pointerleave', () => { if (!drag) pointer = null; });
  dom.addEventListener('pointerdown', down, { capture: true }); dom.addEventListener('pointermove', move); dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up); dom.addEventListener('wheel', wheel, { passive: false });
  place();
  return {
    set(p, instant = true) { Object.assign(want, typeof p === 'string' ? PRESETS[p] : p); limit(); if (instant) { Object.assign(now, want); place(); } },
    // Optical zoom changes the projection for rendering and picking together.
    // Keep the lens fixed during a stroke. The keyboard shortcut centres it on the hovered pore.
    loupe(value, aim = false, instant = false) {
      if (value > lens && aim && pointer) {
        const h = pick?.(pointer);
        if (h) { want.u=h.uv.x; want.v=h.uv.y; limit(); }
      }
      lens=value;
      if (instant) { camera.zoom=lens; camera.updateProjectionMatrix(); Object.assign(now,want); place(); }
    },
    nudge(d) { for (const k in d) want[k] += d[k]; limit(); },
    get: () => ({ ...now }), dragging: () => !!drag,
    update(dt) {
      if (camera.zoom !== lens) {
        const gap = lens - camera.zoom;
        camera.zoom = Math.abs(gap) < 0.001 ? lens : lens - gap * Math.exp(-dt * 18);
        camera.updateProjectionMatrix();
      }
      const k = 1 - Math.exp(-dt * 12); let moving = false; for (const f in want) { const d = want[f] - now[f]; if (Math.abs(d) > 1e-5) moving = true; now[f] += d * k; } if (moving) place(); return moving; },
  };
}
