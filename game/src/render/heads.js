// The oxidised end over each filled follicle, sharing its position and load with the baked pore.
import * as THREE from 'three';
import { BLACKHEAD } from '../skin/pores.js';
import { skinVertexGLSL, skinReliefGLSL } from './skin.glsl.js';
import { lampUniforms } from './shared.js';

const vertexShader = /* glsl */`
in vec3 root, axis, across;
in vec4 mouth, shape;
in float fill;
out vec3 vN, vPoint;
out vec2 vSpot, vLocal;
out vec3 vColour;
${skinVertexGLSL}
${skinReliefGLSL}
void main() {
  vec2 st = mouth.xy;
  float seed = shape.x, angle = position.x;
  float r = position.y, width = mouth.z, aspect = mouth.w;
  vec4 t = vec4(across, 1.0);
  vec3 base = displaceSkin(root, axis, t, st);
  vec3 n = tiltNormal(axis, t, slopeOf(textureLod(uStateD, st, 0.0).rg) - pressShape(st).yz);
  vec3 b = normalize(cross(n, across)), a = cross(b, n);
  float spin = angle + shape.z;
  vec2 ring = vec2(cos(spin), sin(spin)), d = vec2(cos(angle), sin(angle)) * vec2(aspect, 1.0/aspect);
  float edge = 1.0 + 0.11 * sin(2.0 * angle + seed) + 0.075 * sin(3.0 * angle + seed * 2.3) + 0.045 * sin(5.0 * angle + seed * 4.1);
  float size = smoothstep(0.10, 0.55, fill);
  vec2 xy = mat2(cos(shape.z),sin(shape.z),-sin(shape.z),cos(shape.z)) * d * edge;
  float bump = 0.30 + 0.125 * cos(seed * 2.6);
  float grit = 0.05 * sin(7.0 * angle + seed) * sin(12.0 * r) * r;
  float z = bump * (1.0 - 0.47*r*r - 0.86*pow(r,6.0)) + grit - 0.42 * (1.0-size);
  vPoint = base + width * (size * 0.75 * r * (a * xy.x + b * xy.y) + z * n);
  vN = n + (a * ring.x + b * ring.y) * bump * (0.94*r + 5.16*pow(r,5.0));
  vLocal = r * d;
  vSpot = st;
  vColour = vec3(seed, shape.y, r);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0);
  if (size < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const fragmentShader = /* glsl */`
in vec3 vN, vPoint, vColour;
in vec2 vSpot, vLocal;
uniform vec3 uLampPos, uLampColor;
uniform sampler2D uMicro, uLightMask, uGlow, uStateA, uStateB, uStateC;
layout(location=0) out vec4 oColor;
void main() {
  vec4 damage = texture(uStateB, vSpot);
  if (max(max(damage.r, damage.g), max(texture(uStateA, vSpot).a, texture(uStateC, vSpot).g)) > 0.12) discard;
  vec4 grain = texture(uMicro, vLocal * 0.19 + vColour.x);
  vec3 n = normalize(vN + (grain.rgb - 0.5) * vec3(2.5,2.5,0.32));
  vec3 l = normalize(uLampPos - vPoint), v = normalize(cameraPosition - vPoint);
  float nl = max(dot(n,l),0.0), nh = max(dot(n,normalize(l+v)),0.0);
  float rough = grain.a * 0.5 + grain.b * 0.5;
  float amber = smoothstep(0.42, 1.1, vColour.z + rough * 0.22);
  vec3 dark = mix(vec3(0.16,0.076,0.035),vec3(0.026,0.014,0.009),vColour.y);
  vec3 wax = mix(dark, vec3(0.31,0.145,0.060), 0.23 * amber) * (0.50 + 0.92*rough);
  float lit = texture(uLightMask,vSpot).r;
  vec3 diffuse = wax * (0.17 * texture(uGlow,vSpot).rgb + uLampColor * lit * nl * 0.21);
  vec3 spec = uLampColor * lit * nl * (0.009 * pow(nh,22.0) + 0.029 * pow(nh,98.0)) * (0.45 + rough);
  oColor = vec4((diffuse + spec) * (1.0 - 0.44 * smoothstep(0.76,1.0,vColour.z)),1.0);
}`;

export function createHeads(patch, pores, skin) {
  const ids = [];
  for (let i = 0; i < pores.count; i++) if (pores.kind[i] === BLACKHEAD) ids.push(i);
  const g = new THREE.InstancedBufferGeometry(), vertices = [], indices = [], sides = 22;
  for (let j=0; j<=6; j++) for (let k=0; k<sides; k++) {
    vertices.push(k * Math.PI * 2 / sides, j / 6, 0);
    const a = j*sides+k, b = j*sides+(k+1)%sides;
    if (j < 6) indices.push(a,a+sides,b+sides, a,b+sides,b);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  g.instanceCount = ids.length;
  const frames = ids.map(i => patch.frameAt(pores.u[i],pores.v[i]));
  for (const [name, key] of [['root','position'],['axis','normal'],['across','tangentU']]) {
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(frames.flatMap(f => f[key].toArray())), 3));
  }
  const attribute = (name, fn) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(ids.flatMap(fn)),4));
  attribute('mouth', i => [pores.u[i],pores.v[i],pores.radiusMm[i]/10, Math.sqrt(pores.stretch[i])]);
  attribute('shape', i => [(i * 0.6180339 % 1) * 97, pores.oxid[i], pores.angle[i], 0]);
  const slot = new Map(ids.map((id,k) => [id,k]));
  const fill = new THREE.InstancedBufferAttribute(new Float32Array(ids.length),1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('fill',fill);
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader,
    uniforms: { ...lampUniforms, ...skin.material.uniforms } });
  const mesh = new THREE.Mesh(g,material);
  mesh.frustumCulled = false;
  mesh.name = 'follicle caps';
  mesh.raycast = () => {};
  return { mesh,
    // During a stroke the model is only committed on release. Let the rising thread
    // replace the static cap immediately, even if the player keeps the button down.
    lift(id, remaining) {
      const k=slot.get(id);
      if (k===undefined) return;
      fill.setX(k,remaining);
      fill.needsUpdate=true;
    },
    update(view) {
      ids.forEach((id,k) => fill.setX(k, view.pores[id]?.plug ?? pores.plug[id] * (view.clog?.[pores.region[id]] ?? 1)));
      fill.needsUpdate = true;
    },
    dispose() { g.dispose(); material.dispose(); }
  };
}
