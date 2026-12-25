// One frame: refresh the light inside the skin if something moved, draw the scene once with 4x multisampling into a
// packed HDR buffer at the internal size, then tone map and scale up to the canvas.
import * as THREE from 'three';
import { createFullscreenPass, PACKED_HDR } from './shared.js';
import { bakeMicroDetail } from './microDetail.js';
import { createPacer } from './pacer.js';

const finishFragment = /* glsl */`
layout(location = 0) out vec4 oColor; in vec2 vUv;
uniform sampler2D uFrame; uniform vec2 uSize; uniform float uExposure;
vec3 squeeze(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 unsqueeze(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004); }
// Catmull-Rom in five bilinear reads: sharper than plain scaling, and exact when the sizes match.
vec3 sharpRead(vec2 uv) {
  vec2 p = uv * uSize, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f * f, f3 = f2 * f;
  vec2 w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w3 = 0.5 * f3 - 0.5 * f2, w2 = 1.0 - w0 - w1 - w3, w12 = w1 + w2;
  vec2 a = (c - 1.0) / uSize, b = (c + w2 / w12) / uSize, d = (c + 2.0) / uSize; float wc = w12.x * w12.y, wn = w12.x * w0.y, ws = w12.x * w3.y, ww = w0.x * w12.y, we = w3.x * w12.y;
  vec3 mid = squeeze(texture(uFrame, b).rgb), n = squeeze(texture(uFrame, vec2(b.x, a.y)).rgb), s = squeeze(texture(uFrame, vec2(b.x, d.y)).rgb), w = squeeze(texture(uFrame, vec2(a.x, b.y)).rgb), e = squeeze(texture(uFrame, vec2(d.x, b.y)).rgb);
  vec3 r = (mid * wc + n * wn + s * ws + w * ww + e * we) / (wc + wn + ws + ww + we);
  return unsqueeze(clamp(r, 0.0, 0.996));
}
vec3 curve(vec3 x) { return (x * (2.35 * x + 0.10)) / (x * (2.25 * x + 0.72) + 0.16); }
// Per-channel film curves turn bright skin yellow, curves on brightness alone make it look like paint. Half of each.
vec3 film(vec3 c) { float m = max(c.r, max(c.g, c.b)) + 1e-5; vec3 keep = c / m * curve(vec3(m)); keep = mix(keep, vec3(curve(vec3(m))), smoothstep(1.2, 9.0, m)); return clamp(mix(curve(c), keep, 0.5), 0.0, 1.0); }
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(0.41666)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 q = vUv - 0.5; vec3 c = sharpRead(vUv) * uExposure * (1.0 - 0.55 * smoothstep(0.12, 0.75, dot(q, q) * 1.6));
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  oColor = vec4(toSrgb(film(c)) + grain / 255.0, 1.0);
}`;

// Graphics time of single frames. Results arrive a few frames later, and only where the browser offers them.
function createTimer(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), open = []; let running = null;
  return {
    begin() { if (ext && open.length < 4) gl.beginQuery(ext.TIME_ELAPSED_EXT, running = gl.createQuery()); },
    end(report) {
      if (running) { gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(running); running = null; }
      while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) { const q = open.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) report(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
    },
  };
}

export function createPipeline(renderer, { quality = 'low' } = {}) {
  let cap = 0, width = 0, height = 0, frame = null, skin = null, lastFrame = -1;
  const info = { internalHeight: 0, internalWidth: 0, lightUpdates: 0, gpu: null, onGpu: null }, pacer = createPacer(), timer = createTimer(renderer.getContext());
  const measured = (ms) => { info.gpu = info.gpu == null ? ms : info.gpu + (ms - info.gpu) * 0.1; info.onGpu?.(ms); };
  const finish = createFullscreenPass({ uniforms: { uFrame: { value: null }, uSize: { value: new THREE.Vector2() }, uExposure: { value: 0.9 } }, fragmentShader: finishFragment });
  const micro = bakeMicroDetail(renderer);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.shadowMap.autoUpdate = false;

  function allocate() {
    if (!width || !height) return; const h = Math.round(Math.min(height, cap) * pacer.scale), w = Math.round(width * h / height); if (frame?.width === w && frame.height === h) return;
    frame?.dispose(); frame = new THREE.WebGLRenderTarget(w, h, { samples: 4, resolveDepthBuffer: false, storeMultisampledDepthBuffer: false, minFilter: THREE.LinearFilter, ...PACKED_HDR });
    finish.uniforms.uFrame.value = frame.texture; finish.uniforms.uSize.value.set(w, h); info.internalHeight = h; info.internalWidth = w;
  }
  function adopt(scene) { // meets the skin and the lamp the first time they appear in the scene
    scene.traverse((o) => { if (o.material?.userData?.skin) skin = { mesh: o, ...o.material.userData.skin }; }); if (!skin) return;
    skin.mesh.customDepthMaterial = skin.depthMaterial; skin.uniforms.uMicro.value = micro.texture; skin.mesh.frustumCulled = false; scene.add(skin.fuzz.mesh);
    const shadow = scene.userData.keyLight?.shadow, depth = skin.lightMap.depth; if (shadow) { shadow.map = depth.target; shadow.mapSize.set(depth.target.width, depth.target.height); shadow.matrix.copy(depth.matrix); }
  }
  const api = {
    info,
    setSize(w, h) { width = w; height = h; renderer.setSize(w, h, false); allocate(); },
    setQuality(q) { cap = q === 'high' ? 1080 : 720; pacer.reset(); allocate(); },
    // Called once per frame with the time since the last one.
    pace(gap) { if (pacer.feed(gap, info.gpu)) allocate(); },
    render(scene, camera) {
      if (!skin) adopt(scene);
      timer.begin();
      if (skin) {
        // Any drawing between two of our frames means the disease state was repainted.
        if (renderer.info.render.frame !== lastFrame) skin.lightMap.touch();
        const full = skin.mesh.geometry; skin.mesh.geometry = skin.meshes.fine;
        if (skin.lightMap.update(renderer, scene, skin.mesh)) { info.lightUpdates++; scene.userData.keyLight?.shadow.matrix.copy(skin.lightMap.depth.matrix); }
        skin.fuzz.prepare(camera, frame.height, skin.meshes.near(camera));
        skin.mesh.geometry = skin.meshes.view(camera, skin.uniforms.uPress.value); renderer.setRenderTarget(frame); renderer.render(scene, camera); skin.mesh.geometry = full;
      } else { renderer.setRenderTarget(frame); renderer.render(scene, camera); }
      finish.render(renderer, null); lastFrame = renderer.info.render.frame; timer.end(measured);
    },
    dispose() { frame?.dispose(); finish.dispose(); micro.dispose(); },
  };
  api.setQuality(quality); return api;
}
