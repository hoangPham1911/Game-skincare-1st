// Instruments built from lathes and tubes, in centimetres.
// Local frame: the origin is the point that touches the skin, +z points away from the skin, the handle leaves towards +x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createReservoir } from './reservoir.js';
import { BORE, boreX } from './nozzle.js';
import { createFingers } from './gloves.js';
import { clamp, lerp } from '../core/space.js';
import { makeRng } from '../core/rng.js';

const deg = Math.PI / 180;
// A turned part along +x. profile: [distance along the axis, radius] pairs.
const turned = (profile, sides = 28) => new THREE.LatheGeometry(profile.map(([s, r]) => new THREE.Vector2(Math.max(r, 1e-4), s)), sides).rotateZ(-Math.PI / 2);
// The same, with a smooth curve through the points.
const rounded = (profile, sides = 32) => turned(new THREE.SplineCurve(profile.map((p) => new THREE.Vector2(...p))).getPoints(profile.length * 5).map((p) => [p.x, p.y]), sides);
const wire = (points, radius, steps = 24, sides = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, radius, sides);
const plain = (g) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k); return x; };
const merged = (...list) => mergeGeometries(list.map(plain));
const part = (geometry, material, shadow = true, order = material.depthWrite ? 5 : 7) => { const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; m.renderOrder = order; return m; };

// The handle can be lifted around its neck to stay clear of the nose without moving the working tip.
function build(name, { elevation, pivot = [0, 0, 0], tip = [], handle = [] }) {
  const group = new THREE.Group(), arm = new THREE.Group(); group.name = name; group.add(...tip, arm); arm.position.set(...pivot); if (handle.length) arm.add(...handle);
  return { group, arm, elevation: elevation * deg, slim: name === 'extractor' || name === 'needle', setLift(extra) { arm.rotation.y = -(elevation * deg + extra); } };
}

function steelHandle(from) {
  const p = [[from, 0.034], [from + 0.25, 0.05], [from + 0.75, 0.105], [from + 1.0, 0.14], [from + 1.12, 0.15]];
  for (let s = from + 1.3; s < from + 4; s += 0.075) p.push([s, 0.155], [s + 0.03, 0.155], [s + 0.045, 0.142], [s + 0.06, 0.142]);
  p.push([from + 4.05, 0.15], [from + 6.5, 0.125], [from + 9, 0.11], [from + 9.25, 0.09], [from + 9.35, 0]);
  return turned(p, 30);
}

const extractor = (m) => {
  const ring = new THREE.TorusGeometry(0.165, 0.028, 12, 48).scale(1.14, 1, 0.85).translate(0, 0, 0.024);
  const neck = wire([[0.18, 0, 0.026], [0.27, 0, 0.034], [0.4, 0, 0.075], [0.52, 0, 0.15]], 0.03);
  const shaft = wire([[-0.03, 0, 0], [0.3, 0, 0], [0.75, 0, 0]], 0.03, 6);
  return build('extractor', { elevation: 33, pivot: [0.52, 0, 0.15], tip: [part(merged(ring, neck), m.polished)], handle: [part(shaft, m.polished), part(steelHandle(0.7), m.steel)] });
};
const needle = (m) => build('needle', {
  elevation: 40,
  handle: [part(turned([[0, 0.0005], [0.1, 0.007], [0.35, 0.014], [1.1, 0.02], [1.35, 0.034]], 14), m.polished), part(steelHandle(1.3), m.steel)],
});
// The clear nozzle leans over like the rest of the handpiece, but its mouth is cut level with the skin, so the pore shows through it.
const suction = (m) => {
  const upright = (profile) => turned(profile, 44).rotateY(-Math.PI / 2), lean = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + boreX(p.getZ(i))); g.computeVertexNormals(); return g; };
  const nozzle = lean(upright([[0, BORE], [0.004, 0.25], [0.03, 0.262], [0.06, 0.25], [0.3, 0.252], [0.7, 0.262], [1.2, 0.28], [1.2, 0.262], [0.7, 0.244], [0.3, 0.234], [0.06, 0.23], [0, BORE]]));
  // A clear collection cartridge sits right behind the tip with front/rear rubber O-rings,
  // an internal intake conduit guiding sebum past the deflector cap, and a fine woven metal filter.
  const collar = turned([[-0.02, 0.215], [-0.02, 0.284], [0.025, 0.312], [0.075, 0.365], [0.115, 0.418], [0.132, 0.434], [0.132, 0.215], [-0.02, 0.215]], 48);
  const spigot = turned([[0.05, 0.168], [0.11, 0.172], [0.33, 0.148], [0.345, 0.162], [0.345, 0.132], [0.11, 0.152], [0.05, 0.152]], 40);
  const seat = turned([[0.105, 0.17], [0.105, 0.228], [0.145, 0.228], [0.145, 0.17]], 40);
  const shell = turned([[0.125, 0.424], [0.155, 0.442], [1.045, 0.442], [1.088, 0.425]], 64);
  const seals = merged(
    turned([[0.120, 0.418], [0.134, 0.448], [0.156, 0.448], [0.166, 0.426]], 48),
    turned([[1.028, 0.425], [1.042, 0.452], [1.074, 0.452], [1.086, 0.432]], 48),
  );
  const cap = turned([[0.382, 0], [0.388, 0.115], [0.408, 0.188], [0.438, 0.216], [0.466, 0.224], [0.472, 0.212]], 48);
  const filter = turned([[0.462, 0.212], [1.058, 0.212]], 72);
  const filterBase = turned([[1.038, 0.212], [1.048, 0.258], [1.085, 0.258], [1.085, 0.212]], 48);
  const trim = merged(
    turned([[0.032, 0.314], [0.044, 0.332], [0.064, 0.356], [0.076, 0.368]], 48),
    turned([[1.078, 0.436], [1.094, 0.458], [1.132, 0.458], [1.142, 0.446]], 56),
    turned([[1.318, 0.396], [1.336, 0.408], [1.352, 0.396]], 48),
  );
  const housing = turned([[1.075, 0], [1.075, 0.432], [1.14, 0.448], [1.22, 0.446], [1.32, 0.398], [1.47, 0.366],
    [1.84, 0.362], [3.95, 0.405], [7.45, 0.378], [10.15, 0.318], [10.45, 0.198], [10.5, 0]], 48);
  const band = turned([[1.172, 0.447], [1.19, 0.455], [1.248, 0.440], [1.27, 0.418]], 48);
  const grip = turned([[1.84, 0.358], [1.88, 0.372], [3.95, 0.412], [3.99, 0.398]], 36);
  const model = build('suction', {
    elevation: 40, pivot: [boreX(1.1), 0, 1.1],
    tip: [part(nozzle, m.clear, false, 7)],
    handle: [
      part(collar, m.collar), part(seat, m.steel), part(spigot, m.tube, false, 6),
      part(seals, m.rubber), part(cap, m.steel), part(filter, m.filter), part(filterBase, m.steel),
      part(trim, m.polished), part(housing, m.white), part(band, m.teal), part(grip, m.grey),
      part(shell, m.glass, false, 7), part(shell, m.clear, false, 7),
    ],
  });
  model.reservoir = createReservoir(model.arm, m);
  return model;
};
const swab = (m) => {
  const bud = rounded([[0, 0], [0.02, 0.08], [0.08, 0.15], [0.25, 0.215], [0.55, 0.235], [0.9, 0.205], [1.15, 0.14], [1.32, 0.066]]);
  return build('swab', { elevation: 40, handle: [part(bud, m.cotton), part(turned([[1.2, 0.058], [13, 0.058], [13.01, 0]], 14), m.paper)] });
};
const spatula = (m) => {
  const outline = new THREE.Shape(); outline.moveTo(0.28, -0.28); outline.absarc(0.28, 0, 0.28, -Math.PI / 2, Math.PI / 2, true); outline.lineTo(1.5, 0.25); outline.quadraticCurveTo(2.2, 0.22, 2.7, 0.08); outline.lineTo(2.7, -0.08); outline.quadraticCurveTo(2.2, -0.22, 1.5, -0.25); outline.closePath();
  const blade = new THREE.ExtrudeGeometry(outline, { depth: 0.012, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24 });
  const p = blade.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.05 * Math.max(0, p.getX(i) - 0.5) ** 1.6 + 0.01); blade.computeVertexNormals();
  // A blade is never quite flat: a slight crown bends the reflections across it.
  const q0 = blade.attributes.normal; for (let i = 0; i < p.count; i++) if (q0.getZ(i) > 0.9) { const y = p.getY(i) * 0.9, x = (p.getX(i) - 1.2) * 0.22, l = Math.hypot(1, x, y); q0.setXYZ(i, x / l, y / l, 1 / l); }
  const load = new THREE.SphereGeometry(1, 28, 18).scale(0.17, 0.21, 0.085), q = load.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); q.setXYZ(i, x + 0.24 + 0.03 * Math.sin(y * 19), y, Math.max(-0.01, q.getZ(i)) * (1 + 0.25 * Math.sin(x * 21 + y * 9)) + 0.035); } load.computeVertexNormals();
  const model = build('spatula', { elevation: 27, handle: [part(blade, m.satin), part(steelHandle(2.4).translate(0, 0, 0.13), m.steel), part(load, m.cream)] });
  return model;
};
const brush = (m) => {
  const r = makeRng(4), hairs = [];
  for (let i = 0; i < 90; i++) {
    const side = (i / 89 - 0.5) * 2, y0 = side * 0.2, y1 = side * 0.34 + (r() - 0.5) * 0.03, z = (r() - 0.5) * 0.09, reach = 0.02 + 0.09 * side * side + 0.06 * r();
    hairs.push(wire([[1.1, y0, z * 0.7], [0.6, lerp(y0, y1, 0.45), z], [reach, y1, z * 0.6]], 0.013, 5, 4));
  }
  const ferrule = turned([[1.0, 0.23], [1.04, 0.245], [1.7, 0.2], [2.0, 0.15]], 28).scale(1, 1, 0.5), grip = turned([[1.95, 0.12], [2.3, 0.14], [3.5, 0.2], [6, 0.14], [11, 0.09], [11.1, 0]], 24);
  return build('brush', { elevation: 42, handle: [part(merged(...hairs), m.bristle), part(ferrule, m.polished), part(grip, m.white)] });
};
const syringe = (m) => {
  const tubeEnd = 6.3, parts = {
    needle: part(turned([[0, 0.0005], [0.05, 0.012], [0.12, 0.018], [1.35, 0.018]], 12), m.polished),
    hub: part(turned([[1.3, 0.03], [1.33, 0.085], [1.65, 0.1], [1.68, 0.15], [1.82, 0.15], [1.86, 0.11]], 24), m.teal),
    barrel: part(turned([[1.84, 0.09], [1.96, 0.12], [2.02, 0.3], [2.08, 0.32], [tubeEnd, 0.32], [tubeEnd, 0.29], [2.1, 0.29]], 36), m.clear, false),
    flange: part(turned([[tubeEnd, 0.3], [tubeEnd, 0.6], [tubeEnd + 0.09, 0.6], [tubeEnd + 0.09, 0.3]], 32).scale(1, 1, 0.62), m.white),
  };
  const ticks = Array.from({ length: 21 }, (_, i) => new THREE.TorusGeometry(0.323, 0.006, 4, 10, i % 5 ? 0.55 : 1.0).rotateX(-0.2).rotateY(Math.PI / 2).translate(2.3 + i * 0.185, 0, 0));
  parts.ticks = part(merged(...ticks), m.rubber, false);
  const plunger = new THREE.Group(), cross = [0, Math.PI / 2].map((a) => new THREE.BoxGeometry(4.1, 0.4, 0.05).rotateX(a).translate(2.3, 0, 0));
  plunger.add(part(turned([[0, 0.04], [0.06, 0.2], [0.12, 0.286], [0.2, 0.286], [0.24, 0.27], [0.3, 0.286], [0.36, 0.286], [0.38, 0]], 28), m.rubber), part(merged(...cross, turned([[4.3, 0], [4.3, 0.42], [4.4, 0.42], [4.4, 0]], 32)), m.white));
  const liquid = part(turned([[0, 0.285], [1, 0.285]], 24), m.liquid, false); liquid.position.x = 2.08;
  const start = 3.7, end = 2.12, model = build('syringe', { elevation: 33, handle: [...Object.values(parts), plunger, liquid] });
  model.setPlunger = (t) => { plunger.position.x = lerp(start, end, clamp(t)); liquid.scale.x = Math.max(0.01, plunger.position.x - 2.08); }; model.setPlunger(0);
  return model;
};
const laser = (m) => {
  const nose = turned([[1.7, 0.12], [1.72, 0.15], [1.8, 0.17], [2.6, 0.22], [2.9, 0.28], [2.95, 0.31]], 32), gauge = wire([[1.8, 0, -0.155], [1.2, 0, -0.13], [0.4, 0, -0.08], [0.02, 0, -0.03]], 0.016, 16, 8);
  const body = turned([[2.9, 0.32], [3.0, 0.36], [3.4, 0.39], [5, 0.43], [9, 0.47], [12, 0.42], [12.4, 0.3], [12.5, 0]], 36), grip = turned([[4.1, 0.415], [4.14, 0.432], [7.2, 0.475], [7.24, 0.455]], 36), ring = turned([[3.42, 0.4], [3.44, 0.412], [3.58, 0.418], [3.6, 0.405]], 36);
  return build('laser', { elevation: 44, handle: [part(merged(nose, gauge), m.polished), part(body, m.white), part(grip, m.grey), part(ring, m.teal)] });
};

const fingers = (m) => createFingers(m.glove);

export function createModels(materials) {
  const make = { finger: fingers, extractor, needle, suction, swab, spatula, brush, syringe, laser }, made = new Map();
  const nameOf = { squeeze: null, swab: 'swab', cream: 'spatula', inject: 'syringe', peel: 'brush', laser: 'laser' };
  return {
    // Built on first use, so opening the game stays quick.
    get(kind, id) { const name = nameOf[kind] ?? (kind === 'squeeze' ? id : null); if (!name) return null; if (!made.has(name)) { const model = make[name](materials); model.setLift(0); made.set(name, model); } return made.get(name); },
    get reservoir() { return made.get('suction')?.reservoir; },
    dispose() { this.reservoir?.dispose(); for (const { group } of made.values()) group.traverse((o) => o.geometry?.dispose()); },
  };
}
