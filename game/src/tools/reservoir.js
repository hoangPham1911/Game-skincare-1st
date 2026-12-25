// The collection cup travels with the arm of the wand. Its filter is wrapped
// by one fixed mesh and a capped pool of inner-wall flecks. Deposits merge on
// those surfaces so heavy extraction stays bounded and smooth. Local cm.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/space.js';

const TAU = 2 * Math.PI, ROWS = 48, SIDES = 84, MAX_FLIGHT = 72, MAX_WALL = 44;
const FRONT = 0.462, BACK = 1.055, RADIUS = 0.213, WALL_R = 0.424;
const frac = (x) => x - Math.floor(x);
const hash = (a, b) => frac(Math.sin(a * 128.91 + b * 78.35) * 43841.53);

function createLayer(arm, material) {
  const count = (ROWS + 1) * SIDES, geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(3 * count), 3);
  const colour = new THREE.BufferAttribute(new Float32Array(3 * count), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(2 * count), 2);
  const load = new Float32Array(count), stain = new Float32Array(count), amber = new Float32Array(count), noise = new Float32Array(count);
  const indices = [];
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES;
    noise[a] = hash(i, j);
    uv.setXY(a, j / SIDES, i / ROWS);
    if (i < ROWS) indices.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', colour.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', uv);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'filter deposits';
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 6;
  arm.add(mesh);
  let dirty = false, peakR = RADIUS;

  function add({ x, angle, weight, dark, phase, warm }) {
    // Gentle per-drop buildup so a single light pass leaves scattered smears while
    // several real passes build thick, layered waxy clumps without poking the glass.
    const size = Math.cbrt(Math.min(weight, 3.5));
    const width = 0.032 + 0.044 * size, reach = 0.038 + 0.052 * size;
    const row = (x - FRONT) / (BACK - FRONT) * ROWS, col = angle / TAU * SIDES;
    const rows = Math.ceil(2.6 * width * ROWS / (BACK - FRONT));
    const cols = Math.ceil(2.6 * reach * SIDES / (RADIUS * TAU));
    for (let i = Math.max(1, Math.floor(row - rows)); i <= Math.min(ROWS - 1, row + rows); i++) {
      const u = (i - row) * (BACK - FRONT) / (ROWS * width);
      for (let j = Math.floor(col - cols); j <= col + cols; j++) {
        const k = i * SIDES + (j + SIDES) % SIDES;
        const v = (j - col) * RADIUS * TAU / (SIDES * reach) + 0.24 * Math.sin(phase + 2.4 * u);
        const smear = u + 0.18 * Math.sin(3.4 * v + phase);
        const body = Math.exp(-1.15 * (smear * smear + v * v));
        const tail = Math.exp(-2.4 * ((u - 0.78) ** 2 + (v + 0.35) ** 2));
        const wax = (body + tail * 0.45) * (0.72 + noise[k] * 0.46) * 0.34 * size;
        load[k] = Math.min(8, load[k] + wax);
        amber[k] = clamp(amber[k] * 0.85 + (0.25 + 0.55 * warm) * body * 0.45);
        // An oxidised blackhead speck remains embedded near the landing spot.
        stain[k] = clamp(stain[k] * Math.exp(-wax * 0.9) + dark * Math.exp(-7.5 * (u * u + v * v)) * 0.92);
      }
    }
    dirty = true;
  }

  function refresh() {
    if (!dirty) return;
    peakR = RADIUS;
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j < SIDES; j++) {
      const k = i * SIDES + j, t = load[k], theta = TAU * j / SIDES;
      // Smoothly saturates at ~0.128 cm above the filter (max radius ~0.34 cm < 0.424 cm shell).
      const h = 1 - Math.exp(-t * 0.48);
      const r = RADIUS - 0.006 + 0.132 * h;
      if (t > 0.02) peakR = Math.max(peakR, r);
      position.setXYZ(k, lerp(FRONT, BACK, i / ROWS), Math.sin(theta) * r, Math.cos(theta) * r);
      const light = (0.84 + 0.20 * noise[k]) * (1 - 0.85 * clamp(stain[k]));
      const tone = clamp(amber[k] * 0.72 + (1 - h) * 0.30);
      // Blended ivory, pale yellow and warm amber wax, darkened where blackhead caps embedded.
      const cr = lerp(0.76, 0.44, tone) * (0.76 + 0.24 * h) * light;
      const cg = lerp(0.61, 0.26, tone) * (0.68 + 0.32 * h) * light;
      const cb = lerp(0.32, 0.09, tone) * (0.56 + 0.44 * h) * light;
      colour.setXYZ(k, cr, cg, cb);
    }
    position.needsUpdate = colour.needsUpdate = true;
    geometry.computeVertexNormals();
    mesh.visible = true; dirty = false;
  }

  return {
    add, refresh,
    get peakRadius() { return peakR; },
    reset() { load.fill(0); stain.fill(0); amber.fill(0); peakR = RADIUS; mesh.visible = false; dirty = false; },
  };
}

function makeWaxBlob() {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = 0.88 + 0.12 * Math.sin(x * 4.5 + z * 3.1) * Math.cos(y * 5.2 - x * 2.1);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  g.computeVertexNormals();
  return g;
}

export function createReservoir(arm, materials) {
  const layer = createLayer(arm, materials.wax);
  const grain = makeWaxBlob();
  const moving = new THREE.InstancedMesh(grain, materials.sediment, MAX_FLIGHT);
  moving.name = 'cup intake'; moving.frustumCulled = false;
  moving.count = 0; moving.visible = false; moving.renderOrder = 6;
  moving.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  arm.add(moving);

  // Subtle waxy smears clinging to the inside of the clear cylinder wall.
  const wall = new THREE.InstancedMesh(grain, materials.sediment, MAX_WALL);
  wall.name = 'wall deposits'; wall.frustumCulled = false;
  wall.count = 0; wall.visible = false; wall.renderOrder = 6;
  wall.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  arm.add(wall);

  const pose = new THREE.Object3D(), tint = new THREE.Color(), arrivals = [], wallSpots = [];
  let amount = 0, serial = 0, deposits = 0;

  function addWallSmear(p) {
    const idx = wallSpots.length < MAX_WALL ? wallSpots.length : (p.serial % MAX_WALL);
    const existing = wallSpots[idx];
    const scale = existing ? Math.min(existing.scale + 0.004, 0.036) : 0.013 + 0.012 * Math.cbrt(Math.min(p.weight, 3));
    const entry = existing ?? { x: lerp(0.46, 0.98, hash(p.seed, p.serial + 11)), angle: p.angle, dark: p.dark, warm: p.warm, scale };
    entry.scale = scale;
    entry.dark = Math.max(entry.dark, p.dark * 0.85);
    wallSpots[idx] = entry;
    // Rotate by -angle around X so local +Z aligns radially outward against the inner glass cylinder.
    const r = WALL_R - entry.scale * 0.22;
    pose.position.set(entry.x, r * Math.sin(entry.angle), r * Math.cos(entry.angle));
    pose.rotation.set(-entry.angle, 0, 0);
    pose.scale.set(entry.scale * 1.35, entry.scale * 0.92, entry.scale * 0.24);
    pose.updateMatrix();
    wall.setMatrixAt(idx, pose.matrix);
    const shade = 1 - 0.62 * entry.dark;
    wall.setColorAt(idx, tint.setRGB(lerp(0.76, 0.52, entry.warm) * shade, lerp(0.62, 0.34, entry.warm) * shade, lerp(0.34, 0.14, entry.warm) * shade));
    wall.count = wallSpots.length; wall.visible = wall.count > 0;
    wall.instanceMatrix.needsUpdate = true; wall.instanceColor.needsUpdate = true;
  }

  function deposit(p) {
    layer.add(p);
    if (p.onWall) addWallSmear(p);
    amount += p.weight;
    deposits++;
  }

  function receive(plug) {
    const thread = plug.thread, weight = thread.mass * clamp(plug.shown / Math.max(thread.length, 1e-4));
    if (!(weight > 0)) return;
    const n = serial++, k = thread.seed;
    // Golden-angle spread distributes early catches around the visible front/side of the mesh.
    const angle = TAU * frac(0.6180339 * n + 0.17 * hash(k, 3)), phase = TAU * hash(k, n);
    const x = lerp(FRONT + 0.05, BACK - 0.07, hash(k, n + 8) ** 1.35);
    const warm = hash(k, 13), onWall = hash(k, n + 19) < 0.34;
    if (arrivals.length >= MAX_FLIGHT) deposit(arrivals.shift());
    arrivals.push({
      x, angle, phase, weight, dark: thread.dark, warm, onWall, seed: k, serial: n,
      elapsed: 0, duration: 0.16 + 0.11 * hash(k, n + 6),
    });
  }

  function update(dt) {
    let count = 0;
    for (let i = arrivals.length - 1; i >= 0; i--) {
      const p = arrivals[i];
      p.elapsed += dt;
      const t = p.elapsed / p.duration;
      if (t >= 1) { deposit(p); arrivals.splice(i, 1); continue; }
      // Travels straight through the clear intake conduit (x=0.02..0.34), then flares around
      // the deflector cap onto either the cylindrical filter mesh or the inner glass wall.
      const x = lerp(0.02, p.x, t);
      const a = p.angle + 0.65 * (1 - t) * Math.sin(p.phase + 3.4 * t);
      const inConduit = 0.035 + 0.065 * smooth(0.04, 0.30, x);
      const targetR = p.onWall ? WALL_R - 0.015 : RADIUS + 0.022;
      const flare = smooth(0.32, 0.56, x);
      const r = lerp(inConduit, targetR + 0.045 * Math.sin(Math.PI * smooth(0.34, 1, t)), flare);
      const size = 0.024 * Math.cbrt(Math.min(p.weight, 3.2));
      pose.position.set(x, r * Math.sin(a), r * Math.cos(a));
      pose.rotation.set(a, 0.24 * Math.sin(p.phase + t * 5), 0.12);
      pose.scale.set(size * (1.75 - 0.65 * t), size * 0.92, size * 0.80);
      pose.updateMatrix();
      moving.setMatrixAt(count, pose.matrix);
      const shade = 1 - 0.55 * p.dark;
      moving.setColorAt(count, tint.setRGB(lerp(0.77, 0.54, p.warm) * shade, lerp(0.62, 0.36, p.warm) * shade, lerp(0.35, 0.15, p.warm) * shade));
      count++;
    }
    moving.count = count; moving.visible = count > 0;
    if (count) { moving.instanceMatrix.needsUpdate = true; moving.instanceColor.needsUpdate = true; }
    layer.refresh();
  }

  return {
    receive, update,
    get amount() { return amount; },
    get deposits() { return deposits; },
    get pending() { return arrivals.length; },
    get wallCount() { return wallSpots.length; },
    get maxRadius() { return layer.peakRadius; },
    settle() { for (const p of arrivals) deposit(p); arrivals.length = 0; update(0); },
    reset() {
      amount = serial = deposits = 0; arrivals.length = 0; wallSpots.length = 0;
      moving.count = 0; moving.visible = false;
      wall.count = 0; wall.visible = false;
      layer.reset();
    },
    dispose() { moving.dispose(); wall.dispose(); grain.dispose(); },
  };
}
