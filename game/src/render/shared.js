// Values that the skin, the drape and the lighting passes all read. One set per page.
import * as THREE from 'three';

export const LAMP_TARGET = new THREE.Vector3(0, -0.3, 1.2); // about the middle of the nose, in cm
export const LAMP_DISTANCE = 30;
export const lampUniforms = {
  uLampPos: { value: new THREE.Vector3() },
  uLampDir: { value: new THREE.Vector3(0, 0, 1) },   // from the skin towards the lamp
  uLampColor: { value: new THREE.Vector3(4.3, 4.12, 3.84) }, // light arriving at LAMP_TARGET
  uRingRadius: { value: 0.19 },                      // angular radius of the ring seen from the skin
  uShadowMap: { value: null },
  uShadowMatrix: { value: new THREE.Matrix4() },
  uShadowRange: { value: 1 },                        // cm covered by depth 0..1
  uShadowWidth: { value: 1 },                        // cm covered by the shadow map
};

// Draws one triangle over a whole render target.
const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export function createFullscreenPass({ uniforms, fragmentShader, defines = {}, blending = THREE.NoBlending }) {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, defines, blending, depthTest: false, depthWrite: false,
    vertexShader: 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader,
  });
  const mesh = new THREE.Mesh(triangle, material); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  return {
    material, uniforms,
    render(renderer, target) { renderer.setRenderTarget(target); renderer.render(scene, flatCamera); },
    dispose() { material.dispose(); },
  };
}
// R11F_G11F_B10F: half the memory traffic of half-float RGBA on the integrated GPU.
export const PACKED_HDR = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type };
