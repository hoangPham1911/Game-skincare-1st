// The clinic room as pure maths: what light arrives from each direction. Used blurred for rough reflections, for the
// ambient light bake, and (as a prefiltered map) by the metal and glass of the tools.
import * as THREE from 'three';

export const clinicGLSL = /* glsl */`
float softPanel(vec3 d, vec3 centre, vec3 right, vec3 up, vec2 size, float blur) {
  float z = dot(d, centre);
  vec2 p = abs(vec2(dot(d, right), dot(d, up)) / max(z, 0.05));
  vec2 e = smoothstep(size + blur, size - blur, p);
  return z > 0.0 ? e.x * e.y : 0.0;
}
// blur is about the half-angle of the reflection lobe. Panels keep their total energy when blurred.
vec3 clinicLight(vec3 d, float blur) {
  vec3 room = mix(vec3(0.20, 0.155, 0.125), vec3(0.40, 0.42, 0.43), smoothstep(-0.7 - blur, 0.8 + blur, d.y));
  float win = softPanel(d, vec3(0.822, 0.264, 0.505), vec3(0.523, 0.0, -0.852), vec3(-0.225, 0.964, -0.138), vec2(0.42, 0.55), blur + 0.06);
  float ceil1 = softPanel(d, vec3(-0.12, 0.845, 0.52), vec3(0.993, 0.12, 0.0), vec3(0.062, -0.516, 0.854), vec2(0.62, 0.2), blur + 0.04);
  room += win * vec3(2.0, 2.25, 2.5) + ceil1 * vec3(2.5, 2.45, 2.3);
  // A warm bounce from the patient's gown and the floor below.
  return room + vec3(0.10, 0.065, 0.045) * smoothstep(0.2 + blur, -0.9 - blur, d.y);
}
`;

// Prefiltered reflections for standard materials. The ring lamp is added faintly so that steel shows it.
export function createToolEnvironment(renderer, lampDirection) {
  const generator = new THREE.PMREMGenerator(renderer);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uLamp: { value: lampDirection.clone() } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uLamp; ${clinicGLSL}
      void main() {
        vec3 d = normalize(vDir); float a = acos(clamp(dot(d, uLamp), -1.0, 1.0));
        float ring = smoothstep(0.05, 0.02, abs(a - 0.19));
        vec3 c = clinicLight(d, 0.02); c *= mix(0.3, 1.0, smoothstep(0.7, 1.6, c.g)); // darker walls: steel needs contrast
        gl_FragColor = vec4(c + ring * vec3(14.0, 13.5, 12.6), 1.0);
      }`,
  });
  const scene = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), material); scene.add(dome);
  const target = generator.fromScene(scene, 0, 0.1, 20);
  generator.dispose(); material.dispose(); dome.geometry.dispose();
  return target;
}
