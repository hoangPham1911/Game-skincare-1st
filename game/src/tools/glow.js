// Coloured light on the skin: the aiming dot and flash of the laser, the wash of an LED panel.
import * as THREE from 'three';
import { skinReliefGLSL, skinVertexGLSL } from '../render/skin.glsl.js';
import { createSkinLayer } from './skinLayer.js';
import { cmToUv } from '../core/space.js';

export function createGlow({ scene, patch, surface, skin }) {
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); flat.needsUpdate = black.needsUpdate = true;
  const u = skin.uniforms, uniforms = { uPress: u.uPress, uPressRing: u.uPressRing, uPressDir: u.uPressDir, uStateD: u.uStateD ?? { value: black }, uSurface: u.uSurface ?? { value: flat }, uSpot: { value: new THREE.Vector4() }, uCore: { value: new THREE.Color() }, uHalo: { value: new THREE.Color() }, uFrom: { value: new THREE.Vector3() } };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
    vertexShader: `in vec4 tangent; out vec2 vUv; out vec3 vPos, vNormal; out vec4 vTangent; ${skinVertexGLSL}
      void main() { vec3 n = normalize(normal); vUv = uv; vNormal = normal; vTangent = tangent; vPos = displaceSkin(position, n, tangent, uv) + n * 0.003; gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0); }`,
    // The spot itself, and the light that spreads under the skin around it.
    fragmentShader: `layout(location = 0) out vec4 oColor; in vec2 vUv; in vec3 vPos, vNormal; in vec4 vTangent; uniform sampler2D uSurface; uniform vec4 uSpot; uniform vec3 uCore, uHalo, uFrom; ${skinReliefGLSL}
      void main() {
        float d = length(vUv - uSpot.xy) / uSpot.z; vec4 s = texture(uSurface, vUv); vec3 n = tiltNormal(normalize(vNormal), vTangent, slopeOf(s.rg * 2.0 - 1.0)), l = normalize(uFrom - vPos);
        float facing = clamp(dot(n, l) * 0.8 + 0.2, 0.0, 1.0), core = exp(-pow(d, 4.0)), halo = exp(-d * d * 0.12) * 0.55 + exp(-d * d * 0.6) * 0.45;
        oColor = vec4((uCore * core * facing + uHalo * halo * mix(1.0, facing, 0.5)) * mix(0.5, 1.0, s.a) * uSpot.w, 0.0);
      }`,
  });
  const layer = createSkinLayer({ parent: scene, patch, surface, material, order: 3 }); let last = [9, 9, 0];
  return {
    mesh: layer.mesh, settle: layer.settle,
    // r: radius of the bright spot in cm. reach: how far the halo is drawn, in cm.
    show(at, r, strength, core, halo, reach, from) {
      if (strength <= 0.001) { layer.mesh.visible = false; return; }
      uniforms.uSpot.value.set(at[0], at[1], cmToUv(r), strength); uniforms.uCore.value.set(core[0], core[1], core[2]); uniforms.uHalo.value.set(halo[0], halo[1], halo[2]); uniforms.uFrom.value.copy(from);
      if (Math.hypot(at[0] - last[0], at[1] - last[1]) > 0.002 || reach !== last[2]) { layer.only(at[0], at[1], cmToUv(reach) + 0.002); last = [at[0], at[1], reach]; }
      layer.mesh.visible = true;
    },
    hide() { layer.mesh.visible = false; },
    dispose() { layer.dispose(); material.dispose(); },
  };
}
