// The visible skin. Diffuse light comes from the light map (already spread through the skin); this shader adds the
// colour, the fine relief and everything that reflects at the surface.
import * as THREE from 'three';
import { woundsGLSL } from '../skin/wounds.glsl.js';
import { lampUniforms } from './shared.js';
import { clinicGLSL } from './environment.js';
import { pressAt, pressGLSL } from './press.js';
import { pigmentGLSL, skinReliefGLSL, skinVertexGLSL } from './skin.glsl.js';
import { createLightMap } from './lightMap.js';
import { createSkinMesh } from './skinMesh.js';
import { createFuzz } from './fuzz.js';
import { MICRO_TILES } from './microDetail.js';

const vertexShader = /* glsl */`
in vec4 tangent;
out vec2 vUv; out vec3 vPos; out vec3 vNormal; out vec4 vTangent; out vec3 vRoom;
${skinVertexGLSL}
${skinReliefGLSL}
${clinicGLSL}
void main() {
  vUv = uv; vNormal = normal; vTangent = tangent; vPos = displaceSkin(position, normalize(normal), tangent, uv);
  // The room mirrored in a surface this rough has no detail, so once per vertex is enough.
  vRoom = clinicLight(reflect(normalize(vPos - cameraPosition), tiltNormal(normalize(normal), tangent, -pressShape(uv).yz)), 0.6);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
}`;

const fragmentShader = /* glsl */`
layout(location = 0) out vec4 oColor;
in vec2 vUv; in vec3 vPos; in vec3 vNormal; in vec4 vTangent; in vec3 vRoom;
uniform sampler2D uSurface, uTone, uMicro, uStateA, uStateB, uStateC, uStateD, uLight, uGlow, uLightMask;
uniform vec3 uLampPos, uLampDir, uLampColor; uniform float uRingRadius, uGore, uTime, uSkinTone; uniform vec4 uFlush, uGlove; uniform float uPolarised;
${pressGLSL}
${skinReliefGLSL}
${pigmentGLSL}
${clinicGLSL}
// albedo: colour under white light. roughness: of the broad lobe. specular: reflectance at right angles.
// wet: 0 dry .. 1 covered by a smooth liquid film. scatter: 1 living skin .. 0 opaque.
struct SkinSurface { vec3 albedo; float roughness; float specular; float wet; float scatter; };
${woundsGLSL}

float ggx(float a2, float noh) { float q = (noh * a2 - noh) * noh + 1.0; return a2 / (3.1416 * q * q); }
float smithV(float a, float nov, float nol) { return 0.5 / max(mix(2.0 * nol * nov, nol + nov, a), 1e-3); }
float fresnel(float f0, float c) { float k = 1.0 - c, k2 = k * k; return f0 + (1.0 - f0) * k2 * k2 * k; }
float roomReflectance(float f0, float rough, float nov) {
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * nov)) * r.x + r.y; vec2 ab = vec2(-1.04, 1.04) * a + r.zw; return f0 * ab.x + ab.y;
}

void main() {
  vec4 mask = texture(uLightMask, vUv), a = texture(uStateA, vUv), b = vec4(0.0), c = vec4(0.0, 0.0, mask.a, 0.0), d = vec4(0.0, 0.0, 0.0, 1.0);
  vec2 ux = dFdx(vUv), uy = dFdy(vUv); bool ill = mask.b > 0.0;
  if (ill) { // reading textures inside a branch needs the mip level worked out by hand
    float lod = max(0.5 * log2(max(dot(ux, ux), dot(uy, uy))) + STATE_LOD, 0.0);
    b = textureLod(uStateB, vUv, lod); c = textureLod(uStateC, vUv, lod); d = textureLod(uStateD, vUv, lod);
  }
  vec4 pores = texture(uSurface, vUv), wide = texture(uSurface, vUv, 2.3), tone = texture(uTone, vUv), micro = texture(uMicro, vUv * ${MICRO_TILES}.0 + 0.055 * tone.rg);
  // Resolve the last tenths of a millimetre when the camera or the loupe is close.
  float macro = 1.0 - smoothstep(0.052, 0.18, 100.0 * max(length(ux), length(uy)));
  float furrow = (micro.a - 0.62) * macro;
  vec4 ridge = texture(uMicro, mat2(0.65,-0.76,0.76,0.65) * vUv * 9.0 + 0.09 * tone.gb);
  float flakes = (ridge.a - 0.62) * macro;
  // Scars, scabs and dead skin have no pores left.
  if (ill) { float left = poresLeft(a, b, c); vec4 plain = vec4(0.5, 0.5, 0.5, 1.0); pores = mix(plain, pores, left); wide = mix(plain, wide, left); tone.a *= left; }
  vec3 ng = normalize(vNormal), v = normalize(cameraPosition - vPos), dent = pressShape(vUv);

  // Colour from melanin and blood.
  vec2 fq = (vUv - uFlush.xy) / max(uFlush.z, 1e-4); float ft = dot(fq, fq), core = exp(-ft * 1.1), rim = exp(-pow((sqrt(ft) - 1.6) / 0.55, 2.0));
  // A cushion of pale skin under each pad with a little displaced blood at the sides.
  float contact = uPressRing < 0.0 ? smoothstep(0.0,0.106,-dent.x) : 0.0;
  if (uPressRing < 0.0 && uFlush.w < 0.0) { core = 0.43*core + 0.57*contact; rim *= 0.5; }
  float blood = exp((tone.g - 0.5) * 3.25 + 0.085 * flakes);
  blood *= 1.0 - 0.93 * max(-uFlush.w, 0.0) * core;
  blood += abs(uFlush.w) * rim * 0.7 + max(uFlush.w, 0.0) * core * 3.4 * (0.6 + 0.8 * tone.g);
  float melanin = melaninOf(uSkinTone) * exp((tone.r - 0.5) * 1.3);

  float oil = clamp(c.b + (tone.b - 0.5) * 0.9, 0.0, 1.0);
  SkinSurface s;
  s.albedo = skinColour(melanin, blood); s.roughness = mix(0.62, 0.46, oil); s.specular = 0.028; s.wet = 0.0; s.scatter = 1.0;
  // Keratin at a pore mouth is warmer and rougher than an empty shadow.
  float poreEdge = smoothstep(0.43, 0.34, pores.b) * (1.0 - tone.a);
  s.albedo *= 1.0 + (0.058 * furrow + 0.052 * flakes) * (1.0 - oil * 0.32);
  s.albedo *= 1.0 - poreEdge * vec3(0.04,0.16,0.18);
  vec3 plug = mix(vec3(0.12, 0.061, 0.024), vec3(0.031, 0.016, 0.010), tone.a);
  s.albedo = mix(s.albedo, plug, tone.a * 0.96);
  s.roughness += 0.12 * tone.a; s.scatter = mix(1.0, 0.45, tone.a);
  SkinSurface healthy = s; healthy.albedo *= exp(-a.r * (0.5 + 1.1 * tone.g) * vec3(0.13, 1.02, 0.88));
  if (ill) { applyWounds(s, vUv, a, b, c, uGore); s.albedo = mix(healthy.albedo, s.albedo, mask.b); } else s = healthy;
  float wet = clamp(s.wet, 0.0, 1.0);

  // Three normals: crisp for the oily glints, softened for the broad sheen, smooth for a liquid film.
  vec2 large = slopeOf(d.rg) - dent.yz, pore = slopeOf(pores.rg * 2.0 - 1.0), poreSoft = slopeOf(wide.rg * 2.0 - 1.0), cell = slopeOf(micro.rg * 2.0 - 1.0);
  vec2 lines = mat2(0.65,0.76,-0.76,0.65) * (ridge.rg * 2.0 - 1.0);
  cell = (cell * (0.82 + 0.52 * tone.r) + 0.59 * lines) * (1.0 - wet * 0.8);
  vec3 n = tiltNormal(ng, vTangent, large + pore + cell), nSoft = tiltNormal(ng, vTangent, large + mix(poreSoft, pore, 0.55));
  float nov = clamp(dot(n, v), 0.02, 1.0), novSoft = clamp(dot(nSoft, v), 0.02, 1.0);

  vec3 toLamp = uLampPos - vPos; float d2 = dot(toLamp, toLamp); vec3 l = toLamp / sqrt(d2), lamp = uLampColor * (900.0 / d2);
  float cavity = pores.a * d.a;

  // Diffuse. Red light has forgotten the pores by the time it leaves the skin, blue still sees most of them.
  vec3 spread = texture(uGlow, vUv).rgb; if (s.scatter < 0.99) spread = mix(textureLod(uLight, vUv, 0.0).rgb, spread, s.scatter);
  float detail = (dot(n, l) - dot(nSoft, l)) / max(dot(nSoft, l) + 0.45, 0.45) * mask.r;
  vec3 keep = mix(vec3(0.95), vec3(0.38, 0.60, 0.73), s.scatter);
  vec3 light = spread * max(1.0 + detail * keep, 0.0) * mix(vec3(1.0), vec3(cavity), mix(vec3(0.7), vec3(0.30, 0.48, 0.55), s.scatter));
  vec3 colour = s.albedo * light * 0.31831;
  // A soft red bounce in grazing light. Keep blackheads and deep cavities opaque.
  float grazing = 1.0 - smoothstep(0.0, 0.65, dot(ng, l));
  colour += vec3(0.032, 0.005, 0.002) * spread * grazing * mask.g * s.scatter * (1.0 - tone.a) * cavity;

  // Where a pixel covers bumps it cannot show, the bumps become roughness. This is what keeps the glints from flickering.
  vec3 nx = dFdx(n), ny = dFdy(n); float blurred = min(0.35 * (dot(nx, nx) + dot(ny, ny)), 0.18);
  float open = mask.g * smoothstep(0.1, 0.8, mask.g) * mix(0.25, 1.0, cavity);

  // Broad sheen of the dead layer.
  float ab = s.roughness * s.roughness; vec3 h = normalize(l + v); float nol = max(dot(nSoft, l), 0.0), f = fresnel(s.specular, max(dot(v, h), 0.0));
  vec3 gloss = lamp * (mask.r * nol * f * ggx(ab * ab + blurred, max(dot(nSoft, h), 0.0)) * smithV(ab, novSoft, nol)) * 0.85;
  gloss += vRoom * roomReflectance(s.specular, s.roughness, novSoft) * open * 0.8;

  // Thin, broken film of oil: a narrow lobe that sees the lamp as a ring.
  float film = (0.10 + 1.22 * oil * oil) * mix(0.44, 1.35, micro.b) * (1.0 + 0.54 * flakes) * mix(0.15, 1.0, smoothstep(0.42, 0.85, cavity)) * (1.0 - tone.a * 0.5);
  float ro = mix(0.41, 0.235, oil) + 0.1 * tone.a, ao = ro * ro, ao2 = ao * ao + blurred; ao = sqrt(ao2);
  vec3 lx = uRingRadius * normalize(vec3(uLampDir.z, 0.0, -uLampDir.x)), ly = cross(uLampDir, lx); float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 li = l + (i < 2 ? lx : ly) * (float(i & 1) * 2.0 - 1.0), hi = normalize(li + v); float nl = max(dot(n, li), 0.0);
    ring += nl * ggx(ao2, max(dot(n, hi), 0.0)) * smithV(ao, nov, nl) * fresnel(0.028, max(dot(v, hi), 0.0));
  }
  gloss += lamp * (ring * 0.25 * mask.r * film) * mix(1.0, 0.3, wet);

  // Liquid: mirrors the ring lamp and the window.
  if (wet > 0.004) {
    vec3 nw = tiltNormal(ng, vTangent, large + poreSoft * mix(0.7, 0.15, wet)), rw = reflect(-v, nw); float fw = fresnel(0.022, max(dot(nw, v), 0.0));
    float off = abs(acos(clamp(dot(rw, l), -1.0, 1.0)) - uRingRadius), soft = 0.03 + 6.0 * blurred;
    vec3 mirror = lamp * 10.5 * smoothstep(0.045 + soft, 0.045 - soft, off) * (0.05 / (0.05 + soft * 0.5)) * mask.r;
    // Reflections that point back at the face show skin and cloth, not the room.
    mirror += mix(colour * 0.6, clinicLight(rw, 0.05) * mask.g, smoothstep(-0.15, 0.45, dot(rw, ng)));
    colour *= 1.0 - fw * wet; gloss += mirror * fw * wet;
  }
  // Peach fuzz: tiny hairs catch light where the skin turns away.
  float edge = 1.0 - novSoft; edge *= edge * edge;
  colour += spread * vec3(1.0, 0.86, 0.74) * edge * 0.045 * mask.g * s.scatter * (1.0 - wet);
  gloss *= 1.0 - 0.72 * uPolarised;
  // Diffuse occlusion directly below each fingertip. The lamp shadow supplies the long penumbra.
  vec2 da = vUv - uGlove.xy, db = vUv - uGlove.zw;
  float nearPad = exp(-min(dot(da,da),dot(db,db)) * 395.0);
  colour *= 1.0 - nearPad * vec3(0.51,0.60,0.66);
  gloss *= 1.0 - nearPad * 0.70;
  oColor = vec4(min((colour + gloss) * (1.0 - 0.32*contact), vec3(60.0)), 1.0);
}`;

export function createSkinMaterial({ maps, state, quality = 'low', patch, heightAt = () => 0 }) {
  if (!patch.geometry.attributes.tangent) patch.geometry.computeTangents();
  const uniforms = {
    uPress: { value: new THREE.Vector4(0.5, 0.5, 0.02, 0) }, // u, v, radius (UV), depth (cm)
    uPressRing: { value: 0 },                                 // 0 solid dent .. 1 ring with a bulging middle
    uPressDir: { value: new THREE.Vector2(0, 0) },            // sideways pull in UV
    uPolarised: { value: 0 },
    uGlove: { value: new THREE.Vector4(-2,-2,-2,-2) },
    uFlush: { value: new THREE.Vector4(0.5, 0.5, 0.02, 0) },  // u, v, radius (UV), -1 blanched .. +1 flushed
    uGore: { value: 1 }, uSkinTone: { value: 0.35 }, uTime: { value: 0 },
    uSurface: { value: maps.surface }, uTone: { value: maps.tone }, uMicro: { value: null },
    uStateA: { value: state.a }, uStateB: { value: state.b }, uStateC: { value: state.c }, uStateD: { value: state.d },
  };
  const meshes = createSkinMesh(patch), lightMap = createLightMap({ uniforms, meshes }); lightMap.setQuality(quality);
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { ...uniforms, ...lampUniforms, ...lightMap.output },
    defines: { STATE_LOD: (Math.log2(state.a.image?.width ?? 1024) - 0.4).toFixed(2) },
    // Sets the skin back by a few hundredths of a millimetre up close. Sheets of cream or light, which the tools draw from
    // the full mesh, then always lie on top of the simplified one.
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1500,
  });
  // The lamp must see the same dents and swellings.
  const depthMaterial = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, uniforms,
    vertexShader: `in vec4 tangent; ${skinVertexGLSL} void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(displaceSkin(position, normalize(normal), tangent, uv), 1.0); }`,
    fragmentShader: 'void main() {}',
  });
  const fuzz = createFuzz({ patch, uniforms: { ...uniforms, ...lightMap.output }, visible: meshes.visible });
  material.userData.skin = { lightMap, depthMaterial, uniforms, meshes, fuzz }; // picked up by the pipeline

  const E = 0.002, clampUv = (x) => Math.min(1, Math.max(0, x));
  const surfaceAt = (u, v) => {
    const f = patch.frameAt(u, v), p = pressAt(uniforms, u, v), n = f.normal.clone().normalize();
    const du = (heightAt(clampUv(u + E), v) - heightAt(clampUv(u - E), v)) / (E * 20), dv = (heightAt(u, clampUv(v + E)) - heightAt(u, clampUv(v - E))) / (E * 20);
    const position = f.position.clone().addScaledVector(n, heightAt(u, v) + p.height).addScaledVector(f.tangentU, p.pullU * 10).addScaledVector(f.tangentV, p.pullV * 10);
    return { position, normal: n.addScaledVector(f.tangentU, -(du + p.slopeU)).addScaledVector(f.tangentV, -(dv + p.slopeV)).normalize() };
  };
  return { material, uniforms, surfaceAt, setQuality(q) { lightMap.setQuality(q); }, dispose() { material.dispose(); depthMaterial.dispose(); fuzz.dispose(); lightMap.dispose(); } };
}
