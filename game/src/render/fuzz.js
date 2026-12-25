// Vellus hair: the short, nearly colourless hairs of the face. Hardly seen from the front, they light up at the outline
// of the nose and where the lamp grazes the skin, and they are one of the first things missing from a picture of fake skin.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { lampUniforms } from './shared.js';
import { skinVertexGLSL } from './skin.glsl.js';

const HAIRS = 3400, SEGMENTS = 4;
const vertexShader = /* glsl */`
in vec3 root; in vec4 normalLen; in vec4 tangent; in vec4 spot; // spot: uv, two random numbers
out vec3 vPos; out vec3 vAlong; out vec2 vUv; out float vAlpha; out float vTip;
uniform sampler2D uStateA, uStateB; uniform float uPixel;
${skinVertexGLSL}
void main() {
  float t = position.y, len = normalLen.w; vec3 n = normalize(normalLen.xyz), b = cross(n, tangent.xyz);
  vec2 uv0 = spot.xy; vec3 foot = displaceSkin(root, n, tangent, uv0);
  // Hairs lie down along the skin: towards the chin and a little outwards, each with its own mind.
  float turn = -1.571 + (uv0.x - 0.5) * 2.2 + (spot.z - 0.5) * 1.5; vec3 lie = cos(turn) * tangent.xyz + sin(turn) * b;
  float lift = mix(0.35, 0.95, spot.w), curl = (spot.z * 7.31 - floor(spot.z * 7.31) - 0.5) * 0.5; vec3 across = cross(n, lie);
  vec3 p = foot + len * (n * (lift * t - 0.42 * lift * t * t + 0.02) + lie * (0.45 * t + 0.45 * t * t) + across * curl * t * t);
  vAlong = normalize(n * (lift - 0.84 * lift * t) + lie * (0.45 + 0.9 * t) + across * curl * 2.0 * t);
  vec4 a = textureLod(uStateA, uv0, 1.0), s = textureLod(uStateB, uv0, 1.0);
  vec3 toEye = cameraPosition - p; float dist = length(toEye), real = 0.00075 * (1.0 - 0.75 * t), drawn = max(real, dist * uPixel * 0.55);
  p += normalize(cross(vAlong, toEye)) * position.x * drawn;
  vAlpha = min(real / drawn, 1.0) * (1.0 - smoothstep(0.05, 0.3, max(max(a.a, s.r), max(s.g, s.b)))) * smoothstep(9.5, 7.0, dist * 3.73205 / projectionMatrix[1][1]);
  vPos = p; vUv = uv0; vTip = t; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const fragmentShader = /* glsl */`
layout(location = 0) out vec4 oColor;
in vec3 vPos; in vec3 vAlong; in vec2 vUv; in float vAlpha; in float vTip;
uniform vec3 uLampPos, uLampColor; uniform sampler2D uLightMask, uGlow; uniform float uSkinTone;
void main() {
  vec3 t = normalize(vAlong), v = normalize(cameraPosition - vPos), l = normalize(uLampPos - vPos);
  float tl = dot(t, l), tv = dot(t, v), sl = sqrt(max(1.0 - tl * tl, 0.0)), sv = sqrt(max(1.0 - tv * tv, 0.0));
  float cone = max(sl * sv - tl * tv, 0.0), through = pow(max(-dot(l, v) * 0.5 + 0.5, 0.0), 2.0); vec2 mask = texture(uLightMask, vUv).rg;
  vec3 hair = mix(vec3(0.72, 0.56, 0.40), vec3(0.16, 0.10, 0.07), smoothstep(0.2, 0.9, uSkinTone));
  vec3 c = uLampColor * mix(mask.r, 1.0, vTip * 0.6) * (hair * sl * (0.16 + 0.3 * through) + 0.10 * pow(cone, 40.0) + hair * 0.16 * pow(cone, 9.0)) + texture(uGlow, vUv).rgb * hair * 0.16;
  oColor = vec4(c, vAlpha * (1.0 - 0.5 * vTip) * smoothstep(0.0, 0.25, vTip) * 0.58);
}`;

export function createFuzz({ patch, uniforms, visible }) {
  const strip = new THREE.InstancedBufferGeometry(), corners = [], index = [], r = makeRng(77);
  for (let i = 0; i <= SEGMENTS; i++) { corners.push(-1, i / SEGMENTS, 0, 1, i / SEGMENTS, 0); if (i < SEGMENTS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const root = new Float32Array(HAIRS * 3), normalLen = new Float32Array(HAIRS * 4), tangent = new Float32Array(HAIRS * 4), spot = new Float32Array(HAIRS * 4);
  for (let k = 0; k < HAIRS; k++) {
    const u = visible.min.x + r() * (visible.max.x - visible.min.x), v = visible.min.y + r() * (visible.max.y - visible.min.y), f = patch.frameAt(u, v);
    f.position.toArray(root, k * 3); f.normal.toArray(normalLen, k * 4); f.tangentU.toArray(tangent, k * 4); tangent[k * 4 + 3] = 1;
    normalLen[k * 4 + 3] = 0.032 + 0.14 * r() * r(); spot.set([u, v, r(), r()], k * 4);
  }
  strip.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); strip.setIndex(index); strip.instanceCount = HAIRS;
  for (const [name, a, n] of [['root', root, 3], ['normalLen', normalLen, 4], ['tangent', tangent, 4], ['spot', spot, 4]]) strip.setAttribute(name, new THREE.InstancedBufferAttribute(a, n));
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { ...uniforms, ...lampUniforms, uPixel: { value: 0.001 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(strip, material); mesh.name = 'fuzz'; mesh.frustumCulled = false; mesh.renderOrder = 0; mesh.raycast = () => {};
  return {
    mesh,
    prepare(camera, height, near) { mesh.visible = near; material.uniforms.uPixel.value = 2 / (camera.projectionMatrix.elements[5] * height); },
    dispose() { strip.dispose(); material.dispose(); },
  };
}
