// The room around the skin: ring lamp, reflections, drape, and a dark clinic far behind.
import * as THREE from 'three';
import { lampUniforms, LAMP_DISTANCE, LAMP_TARGET } from './shared.js';
import { createToolEnvironment } from './environment.js';
import { createDrape } from './drape.js';

function createBackdrop() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Everything is out of focus: lights are discs, furniture is soft blocks. p is the direction in radians.
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      float block(vec2 p, vec2 centre, vec2 size, float soft) { vec2 e = smoothstep(size + soft, size - soft, abs(p - centre)); return e.x * e.y; }
      float disc(vec2 p, vec2 centre, float r) { float d = length(p - centre) / r; return smoothstep(1.0, 0.80, d) * (0.72 + 0.28 * smoothstep(0.4, 0.95, d)); }
      void main() {
        vec3 d = normalize(vDir); vec2 p = vec2(atan(d.x, -d.z), asin(d.y));
        vec3 c = mix(vec3(0.007, 0.009, 0.010), vec3(0.026, 0.036, 0.039), smoothstep(-0.7, 0.8, p.y));
        c += vec3(0.020, 0.030, 0.034) * block(p, vec2(-1.45, 0.05), vec2(0.42, 0.55), 0.16);                       // cupboard
        c += vec3(0.055, 0.075, 0.085) * block(p, vec2(-1.45, 0.20), vec2(0.30, 0.10), 0.09);                       // its glass
        c += vec3(0.055, 0.072, 0.082) * block(p, vec2(1.30, 0.28), vec2(0.26, 0.34), 0.13);                          // frosted window
        c += vec3(0.05, 0.034, 0.018) * block(p, vec2(2.1, -0.1), vec2(0.5, 0.25), 0.25);                           // warm corridor
        c += vec3(0.16, 0.19, 0.20) * (disc(p, vec2(-0.98, 0.52), 0.075) + 0.7 * disc(p, vec2(-0.72, 0.47), 0.065) + 0.5 * disc(p, vec2(0.86, 0.55), 0.07));
        c += vec3(0.18, 0.09, 0.02) * disc(p, vec2(-1.80, -0.16), 0.04) + vec3(0.16, 0.10, 0.05) * disc(p, vec2(1.02, -0.12), 0.045);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(45, 32, 20), material); mesh.name = 'backdrop'; mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.raycast = () => {};
  return mesh;
}

export function createStage({ scene, renderer, patch }) {
  scene.background = new THREE.Color(0x06090a);
  // Standard materials (tools) are lit by this light and by scene.environment. The skin and the drape use lampUniforms.
  const key = new THREE.DirectionalLight(0xffffff, 1), lamp = lampUniforms; key.color.setRGB(...lamp.uLampColor.value.toArray(), THREE.LinearSRGBColorSpace);
  key.castShadow = true; key.shadow.autoUpdate = false; key.shadow.bias = -0.0008; key.target.position.copy(LAMP_TARGET); scene.add(key, key.target);
  const drape = createDrape({ patch }), backdrop = createBackdrop(); scene.add(drape.mesh, backdrop);

  // yaw: radians to the viewer's right, pitch: radians upwards.
  function setLampAngle(yaw, pitch = 0.62) {
    const d = lamp.uLampDir.value.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    key.position.copy(LAMP_TARGET).addScaledVector(d, LAMP_DISTANCE); lamp.uLampPos.value.copy(key.position);
  }
  setLampAngle(-0.62);
  function inspect(on) {
    setLampAngle(on ? 0.23 : -0.62, on ? 0.29 : 0.62);
    lamp.uLampColor.value.set(...(on ? [4.25,4.33,4.45] : [4.3,4.12,3.84]));
    key.color.setRGB(...lamp.uLampColor.value.toArray(), THREE.LinearSRGBColorSpace);
    lamp.uRingRadius.value = on ? 0.26 : 0.19;
  }
  const environment = createToolEnvironment(renderer, lamp.uLampDir.value); scene.environment = environment.texture;
  scene.userData.keyLight = key; // the pipeline hands it the shadow map
  return { key, drape: drape.mesh, setLampAngle, inspect, update() {}, dispose() { environment.dispose(); drape.dispose(); backdrop.geometry.dispose(); backdrop.material.dispose(); scene.remove(drape.mesh, backdrop, key, key.target); } };
}
