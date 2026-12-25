// Turns mouse, pen and touch into four signals: where, pressing, tilting, and which number key.
// The camera owns the middle button, Alt + left and the wheel (see cameraRig.js), so those never reach the tools.
const TILT_PER_PIXEL = 0.0042;

export function createInput({ dom, rig, onDown, onUp, onTilt, onKey, onGesture }) {
  let main = null, second = null, pressing = false, tilting = false, moved = 0; const offs = [];
  const on = (target, name, fn, o) => { target.addEventListener(name, fn, o); offs.push(() => target.removeEventListener(name, fn, o)); };
  const state = { at: null, get pressing() { return pressing; }, get tilting() { return tilting; } };
  const point = (e) => ({ clientX: e.clientX, clientY: e.clientY });
  const press = (e) => { if (pressing || rig.dragging()) return; pressing = true; state.at = point(e); onDown(e); };
  const letGo = () => { if (!pressing) return; pressing = false; onUp(); };
  // A second button on the same mouse arrives as a move, so buttons are read on every event. `button` says which one changed.
  const sync = (e, isDown) => {
    if (e.button === 0 && e.buttons & 1 && !e.altKey && (isDown || main === e.pointerId)) press(e); else if (!(e.buttons & 1)) letGo();
    if (e.button === 2 && e.buttons & 2 && !tilting && (isDown || main === e.pointerId)) { tilting = true; moved = 0; }
    else if (tilting && !(e.buttons & 2)) { tilting = false; if (moved < 4) onTilt(0, 0, true); } // a plain right click straightens the instrument
  };
  on(dom, 'pointerdown', (e) => {
    onGesture(); dom.focus?.({ preventScroll: true });
    if (e.pointerType === 'touch') {
      if (main === null) { main = e.pointerId; dom.setPointerCapture(e.pointerId); press(e); } else if (second === null && e.pointerId !== main) { second = { id: e.pointerId, x: e.clientX, y: e.clientY }; dom.setPointerCapture(e.pointerId); tilting = true; }
      return;
    }
    if (e.button !== 0 && e.button !== 2) return; main = e.pointerId; dom.setPointerCapture(e.pointerId); sync(e, true);
  });
  let lastX = 0, lastY = 0;
  on(dom, 'pointermove', (e) => {
    if (second && e.pointerId === second.id) { onTilt((e.clientX - second.x) * TILT_PER_PIXEL, -(e.clientY - second.y) * TILT_PER_PIXEL); second.x = e.clientX; second.y = e.clientY; return; }
    if (e.pointerType === 'touch') { if (e.pointerId === main) state.at = point(e); return; }
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; if (rig.dragging()) return;
    if (main === e.pointerId) sync(e, false);
    if (tilting) { moved += Math.abs(dx) + Math.abs(dy); onTilt(dx * TILT_PER_PIXEL, -dy * TILT_PER_PIXEL); } else state.at = point(e);
  });
  const end = (e) => {
    if (second && e.pointerId === second.id) { second = null; tilting = false; return; }
    if (e.pointerType === 'touch') { if (e.pointerId === main) { main = null; letGo(); if (second) { second = null; tilting = false; } state.at = null; } return; }
    if (e.pointerId !== main) return; sync({ button: e.button, buttons: e.type === 'pointerup' ? e.buttons : 0, pointerId: e.pointerId, altKey: false }, false); if (!pressing && !tilting) main = null;
  };
  on(dom, 'pointerup', end); on(dom, 'pointercancel', end); on(dom, 'lostpointercapture', (e) => { if (e.pointerId === main && pressing) end({ type: 'pointercancel', pointerId: main, pointerType: e.pointerType, button: -1, buttons: 0 }); });
  on(dom, 'pointerleave', (e) => { if (!pressing && !tilting && e.pointerType !== 'touch') state.at = null; });
  on(dom, 'contextmenu', (e) => e.preventDefault());
  on(window, 'blur', () => { letGo(); tilting = false; main = second = null; });
  on(window, 'keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    const n = /^(?:Digit|Numpad)([1-7])$/.exec(e.code); if (n) { onGesture(); onKey(Number(n[1]) - 1); }
  });
  return { state, dispose() { for (const f of offs) f(); } };
}
