// Bakes the pore table and the fine skin relief into two textures on the GPU. Layout: docs/modules.md
// The sheet is divided into 64 x 64 blocks. When pores change, only their blocks are drawn again, mipmaps included.
import * as THREE from 'three';
import { PATCH_CM } from '../core/space.js';
import { stretchGrid } from '../face/stretch.js';
import { sheetVS, reliefFS, toneFS, blockVS, copyFS, bareFS, poreVS, poreHeightFS, poreDarkFS, surfaceFS, halveFS, putFS } from './bakeShaders.glsl.js';

const BLOCKS = 64, TILE = 1024, MARGIN = 4; // the height is worked out in tiles of 1024 texels to save memory
const REACH = 2.6;                          // how far the mark of a pore extends, in radii
const POPPED = 1.28;                        // an emptied pore is this much wider at most (same number as in poreVS)
const STRIDE = 10, SMALLEST_CHANGE = 1 / 64, NOTICEABLE = 0.03; // smaller steps cannot be seen, and slow drugs would redraw every pore every day

export function bakeSkinMaps(renderer, pores, { size = 2048, patch } = {}) {
  const target = (type, format, side, extra) => new THREE.WebGLRenderTarget(side, side, { type, format, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, ...extra });
  const finished = () => {
    const rt = target(THREE.UnsignedByteType, THREE.RGBAFormat, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
    rt.texture.mipmapsAutoUpdate = false; return rt;
  };
  const surface = finished(), tone = finished(), relief = target(THREE.HalfFloatType, THREE.RedFormat, size), height = target(THREE.HalfFloatType, THREE.RGFormat, TILE + 2 * MARGIN), half = target(THREE.UnsignedByteType, THREE.RGBAFormat, size / 2);
  const skin = skinTexture(patch), camera = new THREE.Camera();

  const defines = { REACH: REACH.toFixed(2), SHEET_MM: (PATCH_CM * 10).toFixed(1) };
  const material = (vertexShader, fragmentShader, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, side: THREE.DoubleSide, ...extra });
  const uWindow = { value: new THREE.Vector4() }, uSize = { value: size }, uSkin = { value: skin }, uBlocks = { value: BLOCKS }, uFiner = { value: null }, uLevel = { value: 0 }, uTile = { value: new THREE.Vector2() };
  const square = { uWindow, uSize, uBlocks, uGrow: { value: 0 } };
  const alphaOnly = (src, dst, equation) => ({ blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: src, blendDstAlpha: dst, blendEquationAlpha: equation });

  const quad = new THREE.PlaneGeometry(2, 2);
  const instanced = (fields) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); fields(g); return g; };
  const blockData = new THREE.InstancedBufferAttribute(new Float32Array(BLOCKS * BLOCKS * 2), 2).setUsage(THREE.DynamicDrawUsage);
  const poreData = new THREE.InstancedInterleavedBuffer(new Float32Array(pores.count * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
  const blockShape = instanced((g) => g.setAttribute('block', blockData));
  const poreMarks = instanced((g) => { g.setAttribute('poreA', new THREE.InterleavedBufferAttribute(poreData, 4, 0)); g.setAttribute('poreB', new THREE.InterleavedBufferAttribute(poreData, 4, 4)); g.setAttribute('poreC', new THREE.InterleavedBufferAttribute(poreData, 2, 8)); });
  const mesh = (geometry, m) => Object.assign(new THREE.Mesh(geometry, m), { frustumCulled: false });

  const passes = {
    copy: mesh(blockShape, material(blockVS, copyFS, { ...square, uGrow: { value: MARGIN - 1 }, uBase: { value: relief.texture } })),
    marks: mesh(poreMarks, material(poreVS, poreHeightFS, { uWindow, uSize, uSkin }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })),
    surface: mesh(blockShape, material(blockVS, surfaceFS, { ...square, uSkin, uTile, uHeight: { value: height.texture } })),
    bare: mesh(blockShape, material(blockVS, bareFS, { ...square, uSkin }, alphaOnly(THREE.OneFactor, THREE.ZeroFactor, THREE.AddEquation))),
    dark: mesh(poreMarks, material(poreVS, poreDarkFS, { uWindow, uSize, uSkin }, alphaOnly(THREE.OneFactor, THREE.OneFactor, THREE.MaxEquation))),
    halve: mesh(blockShape, material(blockVS, halveFS, { ...square, uGrow: { value: 0 }, uFiner, uLevel })),
    put: mesh(blockShape, material(blockVS, putFS, { ...square, uGrow: { value: 0 }, uHalf: { value: half.texture } })),
  };

  // Runs drawing commands without disturbing whatever the game was rendering.
  function borrow(work) {
    const before = renderer.getRenderTarget(), autoClear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; work();
    renderer.autoClear = autoClear; renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(before);
  }
  const draw = (rt, m, window, view = [0, 0, rt.width, rt.height], level = 0) => {
    uWindow.value.set(...window); rt.viewport.set(...view); renderer.setRenderTarget(rt, 0, level); renderer.render(m, camera);
  };

  // Patterns that never change: drawn once through the skin mesh itself. In pieces, because Windows resets a GPU that is
  // busy with a single drawing command for two seconds.
  function drawSkin() {
    const place = (name) => ({ value: patch.frameAt(...patch.landmarks[name]).position });
    const uniforms = { uTip: place('tip'), uWingL: place('wingL'), uWingR: place('wingR'), uTexelMm: { value: PATCH_CM * 10 / size } }, sheet = mesh(patch.geometry, null), all = [0, 0, size, size];
    for (const [rt, shader] of [[relief, reliefFS], [tone, toneFS]]) {
      sheet.material = material(sheetVS, shader, uniforms); rt.scissorTest = true;
      for (let y = 0; y < size; y += TILE) for (let x = 0; x < size; x += TILE) { rt.scissor.set(x, y, TILE, TILE); draw(rt, sheet, all); renderer.getContext().flush(); }
      rt.scissorTest = false; sheet.material.dispose();
    }
  }

  const plug = pores.plug.slice(), open = new Float32Array(pores.count), near = blocksAround(pores, skin), dirty = new Uint8Array(BLOCKS * BLOCKS);
  function redraw() {
    let blocks = 0, marks = 0; const tiles = new Set(), side = size / BLOCKS;
    for (let k = 0; k < dirty.length; k++) if (dirty[k]) { const i = k % BLOCKS, j = (k - i) / BLOCKS; blockData.array[blocks * 2] = i; blockData.array[blocks * 2 + 1] = j; blocks++; tiles.add(Math.floor(j * side / TILE) * 64 + Math.floor(i * side / TILE)); }
    const a = poreData.array;
    for (let i = 0; i < pores.count; i++) if (touches(near, i, dirty)) a.set([pores.u[i], pores.v[i], pores.radiusMm[i], pores.stretch[i], pores.angle[i], pores.oxid[i], plug[i], open[i], pores.kind[i], (i * 0.6180339) % 1], marks++ * STRIDE);
    blockShape.instanceCount = blocks; poreMarks.instanceCount = marks; blockData.needsUpdate = poreData.needsUpdate = true;
    borrow(() => {
      const all = [0, 0, size, size];
      for (const t of tiles) {
        const x = (t % 64) * TILE, y = Math.floor(t / 64) * TILE, wide = [x - MARGIN, y - MARGIN, height.width, height.width], exact = [x, y, TILE, TILE];
        draw(height, passes.copy, wide); draw(height, passes.marks, wide);
        surface.scissorTest = true; surface.scissor.set(...exact);
        uTile.value.set(x - MARGIN, y - MARGIN); draw(surface, passes.surface, all); surface.scissorTest = false;
      }
      draw(tone, passes.bare, all); draw(tone, passes.dark, all);
      for (const rt of [surface, tone]) shrink(rt);
    });
    dirty.fill(0);
  }

  // Rebuilds the smaller copies of the changed blocks only. A level cannot be read while it is written, hence the detour.
  // Below 64 texels a block is smaller than a texel and simply covers the one it falls in.
  function shrink(rt) {
    uFiner.value = rt.texture;
    for (let level = 1, side = size / 2; side >= 1; level++, side /= 2) {
      const all = [0, 0, size, size], view = [0, 0, side, side], grow = side < BLOCKS ? size / side : 0;
      uLevel.value = level - 1; passes.halve.material.uniforms.uGrow.value = passes.put.material.uniforms.uGrow.value = grow;
      draw(half, passes.halve, all, view); draw(rt, passes.put, all, view, level);
    }
    rt.viewport.set(0, 0, size, size);
  }

  // view: pores that differ from the table. clog: how full all other pores of a region are, compared with the table.
  const fullness = {}; let changed = new Set();
  function updatePores(view = {}, clog = {}) {
    const next = new Set(); let any = false;
    const usual = (i) => pores.plug[i] * (fullness[pores.region[i]] ?? 1), all = Object.keys(clog).some((r) => Math.abs(clog[r] - (fullness[r] ?? 1)) > NOTICEABLE);
    if (all) Object.assign(fullness, clog);
    const set = (i, p, o) => {
      if (Math.abs(plug[i] - p) < SMALLEST_CHANGE && Math.abs(open[i] - o) < SMALLEST_CHANGE) return;
      plug[i] = p; open[i] = o; mark(near, i, dirty); any = true;
    };
    for (const id in view) { const i = Number(id), s = view[id]; if (!(i < pores.count)) continue; next.add(i); set(i, s.plug ?? usual(i), s.open ?? 0); }
    if (all) { for (let i = 0; i < pores.count; i++) if (!next.has(i)) set(i, usual(i), 0); } else for (const i of changed) if (!next.has(i)) set(i, usual(i), 0);
    changed = next; if (any) redraw();
  }

  borrow(drawSkin); dirty.fill(1); redraw();
  return {
    size, surface: surface.texture, tone: tone.texture, updatePores,
    dispose() { for (const rt of [surface, tone, relief, height, half]) rt.dispose(); for (const k in passes) passes[k].material.dispose(); skin.dispose(); quad.dispose(); },
  };
}

function skinTexture(patch) {
  const { n, data } = stretchGrid(patch, 128), t = new THREE.DataTexture(Uint16Array.from(data, THREE.DataUtils.toHalfFloat), n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData.stretch = data; return t;
}
// First and last block column and row that the mark of each pore can reach.
function blocksAround(pores, skin) {
  const out = new Uint8Array(pores.count * 4), { width: n } = skin.image, s = skin.userData.stretch, cell = (x) => Math.min(BLOCKS - 1, Math.max(0, Math.floor(x * BLOCKS))), spare = 0.0012;
  for (let i = 0; i < pores.count; i++) {
    const u = pores.u[i], v = pores.v[i], k = (Math.min(n - 1, Math.floor(v * n)) * n + Math.min(n - 1, Math.floor(u * n))) * 4;
    const mm = pores.radiusMm[i] * POPPED * REACH * Math.sqrt(pores.stretch[i]) * 1.1, dv = mm / s[k + 2] / (PATCH_CM * 10) + spare, du = (mm + Math.abs(s[k + 1] / s[k + 2]) * mm) / s[k] / (PATCH_CM * 10) + spare;
    out.set([cell(u - du), cell(u + du), cell(v - dv), cell(v + dv)], i * 4);
  }
  return out;
}
function mark(near, i, dirty) { for (let y = near[i * 4 + 2]; y <= near[i * 4 + 3]; y++) for (let x = near[i * 4]; x <= near[i * 4 + 1]; x++) dirty[y * BLOCKS + x] = 1; }
function touches(near, i, dirty) { for (let y = near[i * 4 + 2]; y <= near[i * 4 + 3]; y++) for (let x = near[i * 4]; x <= near[i * 4 + 1]; x++) if (dirty[y * BLOCKS + x]) return true; return false; }
