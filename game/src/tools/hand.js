// Carries the instrument: glides over the skin with a little weight, lines up with the surface, leans when told to,
// and keeps its handle out of the nose.
import * as THREE from 'three';
import { clamp, cmToUv } from '../core/space.js';

const v3 = () => new THREE.Vector3();
const MAX_TILT = 0.75;

// The skin as it is without the dent of the instrument.
export function restingSkin(skin, u, v) {
  const press = skin.uniforms.uPress.value, pull = skin.uniforms.uPressDir.value, { w } = press, { x, y } = pull; press.w = 0; pull.set(0, 0);
  const f = skin.surfaceAt(u, v); press.w = w; pull.set(x, y); return f;
}

export function createHand({ scene, camera, skin, surface, materials }) {
  const right = v3(), up = v3(), N = v3(), X = v3(), Y = v3(), P = v3(), probe = v3(), axis = v3(), basis = new THREE.Matrix4(), turn = new THREE.Quaternion();
  const U = v3(), V = v3(), eye = v3(), home = v3();
  const h = { uv: [0.5, 0.45], vel: [0, 0], tilt: [0, 0], lean: [0, 0], press: 0, hover: 1, lift: 0, side: 0, on: false, normal: v3().set(0, 0, 1), position: v3(), speed: 0, brisk: 0, model: null };
  const LIFTS = [0, 0.25, 0.5, 0.8], SIDES = [0, -0.4, 0.4, -0.8, 0.8];
  let fresh = true, way = [0, 0], count = 0;

  h.restAt = (u, v) => restingSkin(skin, u, v);
  h.take = (model) => { skin.uniforms.uGlove.value.set(-2,-2,-2,-2); if (h.model) scene.remove(h.model.group); h.model = model; h.lean = [0, 0]; h.tilt = [0, 0]; h.lift = h.side = 0; if (model) { scene.add(model.group); model.group.visible = false; } };
  h.tiltBy = (x, y, reset) => { if (reset) h.lean = [0, 0]; else { h.lean[0] = clamp(h.lean[0] + x, -MAX_TILT, MAX_TILT); h.lean[1] = clamp(h.lean[1] + y, -MAX_TILT, MAX_TILT); } };
  h.jump = () => { fresh = true; };

  // Looks for a direction in which the first centimetres of the handle miss the face, as close as possible to the lower right.
  function clearWay(elevation) {
    let best = [0, 0.5], least = 1e9;
    for (const lift of LIFTS) for (const side of SIDES) {
      X.copy(home).applyAxisAngle(N, side); probe.copy(X).multiplyScalar(Math.cos(elevation + lift)).addScaledVector(N, Math.sin(elevation + lift));
      const sx = probe.dot(right), sy = probe.dot(up), cost = 1.4 * (1 - (sx * 0.74 - sy * 0.67) / Math.max(Math.hypot(sx, sy), 0.3)) + 0.5 * lift + 0.15 * Math.abs(side); if (cost >= least) continue;
      axis.copy(probe); if ([1.3, 2.4, 4].every((far) => { probe.copy(P).addScaledVector(axis, far); return surface.heightAt(probe.x, probe.y) < probe.z - 0.25; })) { least = cost; best = [side, lift]; }
    }
    return best;
  }

  // target: uv or null when the pointer is off the skin. depth: cm the tip is pushed in. height: cm it hovers when idle. loose: how freely it follows.
  h.update = (dt, { target, depth = 0, height = 0.07, down = false, stiffness = 1, reach = 0.12 }) => {
    skin.uniforms.uGlove.value.set(-2,-2,-2,-2);
    const { model } = h; h.on = !!(target && model); if (!model) return; model.group.visible = h.on; if (!target) { fresh = true; h.speed = 0; return; }
    // A slightly under-damped spring reads as weight.
    const w = 26 * stiffness, damp = 2 * 0.86 * w, steps = Math.max(1, Math.ceil(dt / 0.008)), s = dt / steps;
    if (fresh) { h.uv = [...target]; h.vel = [0, 0]; } fresh = false;
    for (let k = 0; k < steps; k++) for (let i = 0; i < 2; i++) { h.vel[i] += ((target[i] - h.uv[i]) * w * w - h.vel[i] * damp) * s; h.uv[i] = clamp(h.uv[i] + h.vel[i] * s, 0.005, 0.995); }
    h.speed = Math.hypot(h.vel[0], h.vel[1]) * 10; // cm per second
    const ease = 1 - Math.exp(-dt * 16), quick = 1 - Math.exp(-dt * 30);
    for (let i = 0; i < 2; i++) h.tilt[i] += (h.lean[i] - h.tilt[i]) * ease;
    h.hover += ((down ? 0 : 1) - h.hover) * quick; h.press += (depth - h.press) * Math.min(1, quick * 1.6);

    const f = h.restAt(h.uv[0], h.uv[1]); N.copy(f.normal);
    const c = cmToUv(reach); for (const [a, b] of [[c, 0], [-c, 0], [0, c], [0, -c]]) N.add(h.restAt(clamp(h.uv[0] + a), clamp(h.uv[1] + b)).normal); N.normalize();
    h.normal.lerp(N, 1 - Math.exp(-dt * 22)).normalize(); N.copy(h.normal);
    P.copy(f.position).addScaledVector(N, h.hover * height - h.press); h.position.copy(P);

    if (model.placePads) {
      model.placePads(dt, h, skin);
      materials.setFade(1);
      h.brisk = clamp(h.speed / (camera.position.distanceTo(P) * 1.6)) ** 0.6;
      return;
    }

    // The handle leaves towards the lower right of the screen.
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    // Lifting the handle off the skin also moves it across the screen, so that part is taken away beforehand.
    const swing = Math.tan(Math.min(model.elevation, 0.8)); home.copy(right).multiplyScalar(0.74 - swing * N.dot(right)).addScaledVector(up, -0.67 - swing * N.dot(up)); home.addScaledVector(N, -home.dot(N)).normalize();
    if (!model.elevation) way = [0, 0]; else if (count++ % 6 === 0) way = clearWay(model.elevation);
    const slow = 1 - Math.exp(-dt * 6); h.side += (way[0] - h.side) * slow; h.lift += (way[1] - h.lift) * slow; model.setLift(h.lift);
    X.copy(home).applyAxisAngle(N, h.side); Y.crossVectors(N, X); basis.makeBasis(X, Y, N); model.group.quaternion.setFromRotationMatrix(basis); model.group.position.copy(P);
    U.set(0, 1, 0).cross(N).normalize(); V.crossVectors(N, U);
    // Dragging through the air makes it trail a little behind the hand.
    const tx = clamp(h.tilt[0] - h.vel[0] * 0.12, -0.9, 0.9), ty = clamp(h.tilt[1] - h.vel[1] * 0.12, -0.9, 0.9);
    axis.copy(N).addScaledVector(U, Math.tan(tx)).addScaledVector(V, Math.tan(ty)).normalize(); turn.setFromUnitVectors(N, axis); model.group.quaternion.premultiply(turn);

    // How brisk the movement looks on screen, 0..1. Sounds follow this, so a small stroke seen up close is heard as well.
    const near = eye.copy(camera.position).distanceTo(P); h.brisk = clamp(h.speed / (near * 1.6)) ** 0.6; materials.setFade(model.slim ? 1 : clamp(0.76 + (near - 2.6) * 0.27, 0.76, 1));
  };
  return h;
}
