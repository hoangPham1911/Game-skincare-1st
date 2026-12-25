// The finest skin relief: the flat dead cells and hair-thin creases of the surface, 4 mm repeating tile.
// It is far below the pore map in size and exists only to break highlights into glints. Mip levels fade it out with distance.
import * as THREE from 'three';
import { createFullscreenPass } from './shared.js';

export const MICRO_TILES = 25; // tiles across the 10 cm patch
export function bakeMicroDetail(renderer, size = 512) {
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4,
  });
  const pass = createFullscreenPass({
    uniforms: { uSize: { value: size } },
    fragmentShader: /* glsl */`
      layout(location = 0) out vec4 oColor; in vec2 vUv; uniform float uSize;
      vec2 rnd(vec2 p) { p = fract(p * vec2(0.1031, 0.1030) + 0.13); p += dot(p, p.yx + 33.33); return fract((p.xx + p.yx) * p.yx); }
      vec4 cells(vec2 p, float n) { // distance to border, two random values, distance to centre
        vec2 g = floor(p), f = p - g, best = vec2(0.0), id = vec2(0.0); float d = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(i, j), c = mod(g + o, n), r = o + rnd(c + n) - f; float q = dot(r, r); if (q < d) { d = q; best = r; id = c; } }
        float e = 9.0;
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 o = vec2(i, j), c = mod(g + o, n), r = o + rnd(c + n) - f; vec2 k = r - best; if (dot(k, k) > 1e-5) e = min(e, dot(0.5 * (r + best), normalize(k))); }
        return vec4(e, rnd(id + 7.7), sqrt(d));
      }
      float height(vec2 uv) {
        vec4 big = cells(uv * vec2(17.0, 17.0), 17.0), small = cells(uv * 72.0, 72.0);
        float crease = -exp(-big.x * 8.0) * smoothstep(0.16, 0.8, big.y), plate = small.y * 0.5 - 0.6 * exp(-small.x * 9.0);
        return crease * 0.0052 + plate * 0.0023 * (0.4 + big.z);
      }
      void main() {
        float e = 1.0 / uSize, mm = 4.0 * e * 2.0;
        vec2 slope = vec2(height(vUv + vec2(e, 0.0)) - height(vUv - vec2(e, 0.0)), height(vUv + vec2(0.0, e)) - height(vUv - vec2(0.0, e))) / mm;
        vec4 big = cells(vUv * 17.0, 17.0), small = cells(vUv * 72.0, 72.0);
        vec2 n = -slope / sqrt(1.0 + dot(slope, slope));
        oColor = vec4(n * 0.5 + 0.5, 0.35 * big.z + 0.65 * small.z, mix(smoothstep(0.0, 0.16, big.x), small.y, 0.44));
      }`,
  });
  const before = renderer.getRenderTarget(); pass.render(renderer, target); renderer.setRenderTarget(before); pass.dispose();
  return target;
}
