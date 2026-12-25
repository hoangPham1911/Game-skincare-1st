// Clinic materials, all made in code. Reflections come from scene.environment, which the stage provides.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';

function grey(size, fn, repeat) {
  const d = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const k = (j * size + i) * 4; d[k] = d[k + 1] = d[k + 2] = Math.max(0, Math.min(255, fn(i, j) * 255)); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.repeat.set(...repeat); t.needsUpdate = true; return t;
}

export function createMaterials() {
  const r = makeRng(11), size = 128;
  const lines = Float32Array.from({ length: size }, () => r()), speck = Float32Array.from({ length: size * size }, () => r());
  const soft = (i, j) => { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += speck[((j + b + size) % size) * size + ((i + a + size) % size)]; return s / 9; };
  const brushed = grey(size, (i, j) => 0.62 + 0.3 * lines[j] + 0.08 * speck[j * size + i], [1, 5]);
  // Thin rubber stretched over a finger: a fine grain and a net of shallow creases that mostly run across it.
  const cloud = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, at = (a, b) => speck[(((b % n) + n) % n) * size + (((a % n) + n) % n)], u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  // Fine stippled grip over a slightly wavy nitrile film. A tiled height map keeps the
  // highlights continuous over the rounded tip, without an embossed seam.
  const skinOfGlove = grey(384, (i,j) => {
    const x=i/384, y=j/384;
    const grain=cloud(x*122,y*122,122);
    const ripple=cloud(x*42,y*42,42);
    return 0.62 + 0.26*(grain-0.5) + 0.11*(ripple-0.5) + 0.105*(r()-0.5)
        + 0.08*(cloud(x*8,y*8,8)-0.5);
  }, [1,1]);
  const cotton = grey(size, (i, j) => 0.35 + 0.65 * soft(i, j) * (0.7 + 0.3 * lines[(i + j) % size]), [4, 3]);
  // Terry cloth: short loops, no visible weave. A woven stripe runs along both ends.
  const loops = grey(size, (i, j) => 0.2 + 0.8 * soft(i * 3, j * 2), [4, 3]), stripe = grey(64, (i, j) => (Math.abs((j < 32 ? j : 63 - j) - 9) < 2.2 ? 0.72 : 1), [1, 1]);
  // Fine stainless woven filter mesh under the clear collector, plus organic wax grain.
  const gauze = grey(128, (i, j) => {
    const a = Math.abs(Math.sin((i + j) * Math.PI / 8)), b = Math.abs(Math.sin((i - j) * Math.PI / 8));
    const wire = Math.max(a ** 3, b ** 3);
    return 0.16 + 0.80 * wire;
  }, [5, 2]);
  const waxGrain = grey(128, (i, j) => {
    const x = i / 128, y = j / 128;
    return 0.5 + 0.34 * (cloud(x * 16, y * 16, 16) - 0.5) + 0.22 * (cloud(x * 48, y * 48, 48) - 0.5);
  }, [3, 2]);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const m = {
    steel: std({ color: 0xc6cacf, metalness: 1, roughness: 0.42, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.25 }),
    polished: std({ color: 0xd5d8dc, metalness: 1, roughness: 0.19 }),
    satin: std({ color: 0xbfc3c8, metalness: 1, roughness: 0.3 }),
    white: std({ color: 0xa4abab, metalness: 0, roughness: 0.38 }),
    grey: std({ color: 0x5d666c, metalness: 0, roughness: 0.6 }),
    collar: std({ color: 0x3f454a, metalness: 0.35, roughness: 0.44 }),
    rubber: std({ color: 0x1a1d1f, metalness: 0, roughness: 0.72 }),
    teal: std({ color: 0x4f9c98, metalness: 0, roughness: 0.4 }),
    glove: std({ color: 0x365f8b, vertexColors: true, metalness: 0, roughness: 0.70, roughnessMap: skinOfGlove, bumpMap: skinOfGlove, bumpScale: 0.52 }),
    cotton: std({ color: 0xc4c2ba, metalness: 0, roughness: 1, bumpMap: cotton, bumpScale: 3 }),
    paper: std({ color: 0xd3d0c6, metalness: 0, roughness: 0.75 }),
    cloth: std({ color: 0xa3b0b1, metalness: 0, roughness: 0.95, map: stripe, bumpMap: loops, bumpScale: 2.6, side: THREE.DoubleSide }),
    bristle: std({ color: 0xd9c9a8, metalness: 0, roughness: 0.55 }),
    // Clear plastic is only seen by what it reflects, so it is added on top of the picture.
    clear: std({ color: 0x050607, metalness: 0, roughness: 0.1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    glass: std({ color: 0xe6f0f2, metalness: 0.08, roughness: 0.09, transparent: true, opacity: 0.10, depthWrite: false }),
    tube: std({ color: 0xdde5e7, metalness: 0.05, roughness: 0.16, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
    filter: std({ color: 0xadb3b6, metalness: 0.48, roughness: 0.50, map: gauze, bumpMap: gauze, bumpScale: 0.018 }),
    wax: std({ color: 0xffffff, vertexColors: true, metalness: 0, roughness: 0.26, roughnessMap: waxGrain, bumpMap: waxGrain, bumpScale: 0.018 }),
    sediment: std({ color: 0xffffff, metalness: 0, roughness: 0.25, roughnessMap: waxGrain }),
    liquid: std({ color: 0xf2efe6, metalness: 0, roughness: 0.15, transparent: true, opacity: 0.62, depthWrite: false }),
    cream: std({ color: 0xe6e1d4, metalness: 0, roughness: 0.32 }),
  };
  const solid = Object.values(m).filter((x) => !x.transparent);
  // Solid instruments hide skin that then costs nothing to draw, so they are only see-through when they have to be.
  const seeThrough = (on) => { for (const x of solid) if (x.transparent !== on) { x.transparent = on; x.needsUpdate = true; } };
  return {
    ...m,
    // Instruments turn slightly see-through when the camera is close, so they never hide the pore.
    setFade(a) { seeThrough(a < 0.995); for (const x of solid) x.opacity = a; }, seeThrough,
    dispose() { for (const x of Object.values(m)) x.dispose(); for (const t of [brushed, skinOfGlove, cotton, loops, stripe, gauze, waxGrain]) t.dispose(); },
  };
}
