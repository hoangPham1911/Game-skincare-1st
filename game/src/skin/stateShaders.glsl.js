// Shaders of the state painter. Everything is drawn in UV space, one texel is about 0.1 mm.
import { skinNoiseGLSL } from './noise.glsl.js';

const head = /* glsl */`precision highp float; precision highp int;\n`;
export const fullVS = /* glsl */`${head}
in vec3 position; out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Runs once. Patterns that never move on the skin are kept in four textures so painting only has to look them up.
// noise: large, fine (half floats, because they shape the relief).  marks: livedo net, granules, small dome shape, dome rank.
// broad: flake lift, unevenness of whole-zone redness, unevenness of peeling, crust heaps. The zone pass reads only this one.
// flakes: how white each small flake is, its rank, and the same for the large ones. A flake shows once the peeling reaches its rank.
export const patternFS = /* glsl */`${head}
in vec2 vUv; layout(location = 0) out vec4 noise; layout(location = 1) out vec4 marks; layout(location = 2) out vec4 broad; layout(location = 3) out vec4 flakes;
${skinNoiseGLSL}
void main() {
  vec2 mm = vUv * 100.0;
  vec2 small = wFlakes(mm, 1.7), big = wFlakes(mm + 40.0, 4.6);
  float large = wFbm(mm / 6.0), fine = wFbm(mm / 1.4 + 11.0); noise = vec4(large, fine, 0.0, 0.0);

  vec2 q = mm / 5.2; q += (vec2(wFbm(q * 1.1 + 3.0), wFbm(q * 1.1 + 23.0)) - 0.5) * 1.9;
  float w = 0.10 + 0.34 * wNoise(mm / 4.0 + 50.0), net = 1.0 - smoothstep(0.0, w * 2.3, wCells(q).z); net *= net * (3.0 - 2.0 * net);
  net *= smoothstep(0.2, 0.5, wFbm(mm / 8.0 + 70.0) + 0.12);
  vec4 c = wCells(mm / 1.9 + (vec2(wNoise(mm / 1.3), wNoise(mm / 1.3 + 9.0)) - 0.5) * 0.10, 0.5);
  float x = length(c.xy) / (0.18 + 0.17 * fract(c.w * 17.0));
  vec4 g = wCells(mm / 0.62);
  marks = vec4(net, clamp(1.0 - dot(g.xy, g.xy) * 1.9, 0.0, 1.0), sqrt(max(0.0, 1.0 - x * x)) * smoothstep(0.0, 0.12, c.z), c.w);
  float wide = wFbm(mm / 26.0 + 5.0) - 0.5, other = wFbm(mm / 26.0 + 45.0) - 0.5;
  flakes = vec4(small.x * small.x * (0.25 + 0.6 * fract(small.y * 13.0)), small.y, big.x * (0.30 + 0.6 * fract(big.y * 13.0)), big.y);
  broad = vec4(max(small.x * step(0.35, small.y), big.x * step(0.5, big.y)), 0.19 + 0.64 * large + 0.25 * fine + 0.57 * wide, 0.27 + 0.55 * large + 0.75 * other, wCrust(mm).x);
}`;

const outputs = /* glsl */`layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB; layout(location = 2) out vec4 oC; layout(location = 3) out vec4 oH;`;

// Whole-zone values (nose, left cheek, right cheek) with soft, slightly wandering borders. Also clears the last picture.
export const zoneFS = /* glsl */`${head}
in vec2 vUv; ${outputs}
uniform sampler2D uBroad, uFlakes, uMask; uniform vec3 uOil, uRed, uScale, uSwell, uThin;
void main() {
  vec3 broad = texture(uBroad, vUv).rgb; vec2 uneven = broad.gb; vec3 w = texture(uMask, vUv + (uneven - 0.5) * 0.05).rgb;
  float peel = clamp(dot(w, uScale) * 2.0 * uneven.y, 0.0, 1.0);
  float loose = 0.0; // a third of the scale channel is the dryness itself, the rest are flakes that already stand out
  if (peel > 0.0) {
    vec4 f = textureLod(uFlakes, vUv, 0.0); vec2 shown = smoothstep(vec2(0.90, 1.13) - peel, vec2(1.18, 1.43) - peel, f.ga);
    loose = 0.3 * peel + 0.7 * smoothstep(0.0, 0.25, peel) * max(shown.x * f.r, shown.y * f.b);
  }
  oA = vec4(dot(w, uRed) * 1.4 * uneven.x, 0.0, 0.0, 0.0);
  oB = vec4(0.0, 0.0, 0.0, loose);
  oC = vec4(0.0, 0.0, dot(w, uOil) * (0.8 + 0.4 * uneven.x), dot(w, uThin) * (0.6 + 0.8 * uneven.x));
  oH = vec4(dot(w, uSwell) * 0.2 + 0.011 * peel * broad.r);
}`;

export const lesionVS = /* glsl */`${head}
in vec3 position; in vec4 aPlace, aBlood, aWound, aScar, aSwell, aCap, aField, aAxes, aMore;
out vec2 vUv, vCm; flat out vec4 fPlace, fBlood, fWound, fScar, fSwell, fCap, fField, fAxes, fMore;
void main() {
  vCm = position.xy * aField.w; vUv = aPlace.xy + vCm / 10.0; gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
  fPlace = aPlace; fBlood = aBlood; fWound = aWound; fScar = aScar; fSwell = aSwell; fCap = aCap; fField = aField; fAxes = aAxes; fMore = aMore;
}`;

export const lesionFS = /* glsl */`${head}
${skinNoiseGLSL}
in vec2 vUv, vCm; ${outputs}
flat in vec4 fPlace, fBlood, fWound, fScar, fSwell, fCap, fField, fAxes, fMore;
uniform sampler2D uNoise, uMarks, uBroad;
float seg(vec2 p, vec2 b, float w0, float w1) { float t = clamp(dot(p, b) / dot(b, b), 0.0, 1.0); return length(p - b * t) / mix(w0, w1, t); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

void main() {
  float r = fPlace.z, branching = fPlace.w, rho = length(vCm) / r, soft = fSwell.w;
  vec4 marks = texture(uMarks, vUv); vec2 n = texture(uNoise, vUv).rg - 0.5, spot = marks.ba; // spot: dome, rank
  float outline = texture(uNoise, vCm / r * 0.085 + fScar.w * vec2(3.7, 7.1), 1.5).r - 0.5, large = n.x, fine = n.y;

  // depth: 1 in the middle, 0 on the border, negative outside. even is the same without the irregular edge.
  float even = 1.0 - rho;
  if (branching > 0.0) {
    float t = smin(smin(seg(vCm, fAxes.xy, 0.6 * r, 0.36 * r), seg(vCm, fAxes.zw, 0.52 * r, 0.3 * r), 0.4), seg(vCm, fMore.xy, 0.52 * r, 0.28 * r), 0.4);
    even = mix(even, 1.0 - t, branching);
  }
  float depth = even + mix(outline * fCap.w * 3.2, large * 2.2 + outline * 0.7, branching) * smoothstep(1.0, 0.35, even);
  float cover = smoothstep(mix(-0.10, -0.42, branching), mix(0.22, 0.38, branching), depth), cm = 1.0 / r;

  // Blood under the skin
  float redness = fBlood.x, core = smoothstep(-0.4 * soft - 0.05, 0.12 + 0.55 * soft, depth), far = 1.0 - even;
  float red = core * (1.0 - 0.3 * soft) + 0.5 * soft * exp(-1.15 * far * far) * (1.0 - core * 0.5);
  red *= 0.95 + mix(0.9, 0.35, soft) * fine + mix(0.7, 0.2, soft) * large;
  red += (1.0 - soft) * 0.6 * smoothstep(0.12, 0.2, fine) * smoothstep(-0.45, -0.05, depth) * (1.0 - core);
  red = clamp(red * redness, 0.0, 1.0);

  float purple = fBlood.y, net = mix(0.30, 1.0, marks.r), bruise = smoothstep(-0.05, 0.75, depth) * (0.95 + 1.6 * large + 0.8 * fine);
  net = mix(net, 0.75 + 0.5 * large, smoothstep(0.7, 1.0, purple) * 0.55);
  // A bruise in the upper skin also shows as separate dark red dots.
  // Each has its own size and strength, and they thin out towards the border.
  vec2 mm = vUv * 100.0; vec4 drop = wCells((mm + 0.5 * wNoise2(mm * 2.1)) / 1.15, 0.9); float size = mix(0.16, 0.36, fract(drop.w * 7.31));
  float dots = (1.0 - soft) * smoothstep(size, size * 0.25, length(drop.xy)) * mix(0.35, 1.0, fract(drop.w * 13.7)) * step(drop.w, 0.55 * smoothstep(-0.5, 0.35, depth));
  float violet = clamp(purple * mix(bruise + 0.85 * dots, smoothstep(-0.55, 0.5, depth) * net * (1.0 + 0.7 * fine), branching), 0.0, 1.0);
  float pale = clamp(fBlood.z * smoothstep(-0.42, 0.42, depth) * mix(1.0 + 0.8 * large, 1.0 + 1.9 * large + 0.7 * fine - 0.12 * marks.r, branching), 0.0, 1.0);
  pale = max(pale, branching * purple * cover * (1.0 - marks.r) * 0.3);

  // Dead tissue grows outwards from the middle. A dusky rim about 1 mm wide surrounds the black part.
  float necrosis = fBlood.w, dying = depth + fine * 0.16 + large * 0.6 - (1.0 - 0.66 * necrosis), hard = smoothstep(0.25, 0.6, necrosis);
  float dead = necrosis > 0.0 ? 0.40 * smoothstep(-0.65, 0.05, dying) * smoothstep(0.0, 0.35, necrosis) : 0.0;
  dead = max(dead, hard * (0.78 + 0.4 * outline + 1.1 * large + 0.3 * fine) * smoothstep(0.0, 0.05 * cm, dying));

  // Open wound. Around dead tissue it is the groove where the body lets go of it.
  float ulcer = fWound.x, wide = mix(0.45, 1.3, max(branching, step(0.9, r)));
  float open = depth + (outline * 0.6 + fine * 0.18) * wide - fMore.w;
  if (necrosis > 0.25) open = max(open, dying + 0.10 * cm * (0.5 + ulcer) * (1.0 + 1.6 * large));
  float raw = ulcer > 0.0 ? smoothstep(0.0, 0.05 * cm, open) * smoothstep(0.0, 0.12, ulcer) : 0.0;

  // Dried serum and blood
  float crust = fWound.y, heap = texture(uBroad, vUv).a, lies = min(depth, 0.45) + large * 1.1 + (heap - 0.5) * 0.7 + fine * 0.25 - (0.72 - 0.95 * crust);
  float scab = crust > 0.0 ? smoothstep(0.0, 0.30, lies) * smoothstep(0.0, 0.1, depth + 0.15) : 0.0;
  float dried = pow(scab, mix(1.0, 0.15, fWound.z)) * mix((0.22 + 0.3 * crust) * (0.5 + 0.75 * heap), 0.80 + 0.35 * heap, fWound.z);

  // Fluid: up to 0.5 is clear, above it is pus
  float h = 0.0, fluid = 0.0;
  if (fCap.x > 0.0) {
    float x = rho * r / fCap.x * (1.0 + outline * 0.25), top = pow(max(0.0, 1.0 - x * x), 0.9), rim = smoothstep(0.0, fSwell.w > 0.95 ? 0.7 : 0.3, 1.0 - x);
    fluid = rim * (fCap.z > 0.5 ? 0.5 + (fCap.z - 0.5) * top * (1.0 + 0.8 * fine) : fCap.z * (0.7 + 0.3 * top)); h += fCap.y * top;
  }
  if (fField.x + fField.y > 0.0) {
    float in1 = smoothstep(-0.05, 0.3, depth), up = smoothstep(0.0, 0.18, fField.x * 0.9 * in1 - spot.y), filled = up * spot.x;
    in1 *= 1.0 - raw; float upB = smoothstep(0.0, 0.18, fField.y * (0.35 + 0.65 * in1) * (1.1 + 3.0 * large) * step(0.0, depth + 0.05) - spot.y), clear = upB * spot.x * (1.0 - raw);
    float bulla = 0.0; // past a certain point the small blisters run together into large tense ones
    if (fField.y > 0.5) {
      vec4 cell = wCells(vUv * 100.0 / 8.0 + large * 0.2, 0.45); float q = length(cell.xy) / (0.20 + 0.16 * fract(cell.w * 17.0));
      bulla = pow(max(0.0, 1.0 - q * q), 0.75) * smoothstep(0.0, 0.2, (fField.y - 0.42) * 1.5 * in1 - cell.w);
      clear *= 1.0 - smoothstep(0.0, 0.1, bulla);
    }
    fluid = max(fluid, max(smoothstep(0.05, 0.4, clear) * 0.44, smoothstep(0.0, 0.25, bulla) * (0.36 + 0.10 * bulla)));
    fluid = max(fluid, 0.13 * fField.y * smoothstep(0.0, 0.3, depth)); // weeping film between the blisters
    fluid = max(fluid, smoothstep(0.02, 0.5, filled) * (0.52 + 0.4 * filled));
    h += 0.028 * max(filled, clear) + 0.10 * bulla; raw *= 1.0 - smoothstep(0.0, 0.2, bulla);
  }

  float scar = fScar.x * smoothstep(-0.02, 0.2, depth);
  float brown = fWound.w * smoothstep(-0.25, 0.5, depth) * clamp(0.8 + 1.1 * fine + 0.9 * large, 0.0, 1.0);
  brown += fWound.w * 0.5 * smoothstep(0.14, 0.2, fine) * smoothstep(-0.5, -0.1, depth) * (1.0 - smoothstep(-0.12, 0.4, depth));

  // Relief in cm. The broad part is mirrored by heightOf in lesionShape.js.
  float t = rho / fSwell.y, dome = t < 1.0 ? pow(1.0 - t * t, 3.0) : 0.0;
  h += fSwell.x * mix(dome, smoothstep(-0.12, 0.6, mix(even, depth, 0.35)), fSwell.z);
  h += fScar.y * smoothstep(-0.04, fScar.z, mix(even, depth, fScar.x > 0.0 ? mix(fScar.y > 0.0 ? 0.25 : 0.55, 0.8, branching) : 0.15)) * (1.0 + fScar.x * (0.05 * fine + 0.22 * large + 0.25 * outline));
  float lip = open * r, rolled = exp(-pow((lip + 0.035) / 0.035, 2.0));
  h += ulcer > 0.0 ? fMore.z * (-smoothstep(-0.01, 0.05, lip) * (0.8 + 0.5 * large) + 0.28 * rolled) + 0.014 * raw * (marks.g - 0.5) * ulcer * ulcer : 0.0;
  h += scab * (0.3 + 0.7 * crust) * (0.012 + 0.05 * heap + 0.022 * fine);
  h -= smoothstep(0.4, 0.7, dead) * (0.02 + 0.022 * fine + 0.05 * large);

  oA = vec4(red, violet, pale, dead);
  oB = vec4(raw * (0.40 + 0.60 * ulcer), dried, fluid, 0.0);
  oC = vec4(clamp(brown, 0.0, 1.0), scar, 0.0, fField.z * smoothstep(-0.1, 0.5, depth));
  oH = vec4(h);
}`;

// Relief to surface normals, plus how closed-in each point is. The height that moves the vertices is smoothed over about
// one mesh cell, because a sharp step sampled by a coarser mesh turns into a row of teeth. The normals keep the sharp step.
export const reliefFS = /* glsl */`${head}
in vec2 vUv; out vec4 d; uniform highp sampler2D uHeight; uniform float uTexelCm;
float at(ivec2 p) { return texelFetch(uHeight, clamp(p, ivec2(0), textureSize(uHeight, 0) - 1), 0).r; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float c = at(p), l = at(p + ivec2(-1, 0)), r = at(p + ivec2(1, 0)), b = at(p + ivec2(0, -1)), t = at(p + ivec2(0, 1));
  vec2 slope = vec2(r - l, t - b) / (2.0 * uTexelCm);
  float near = (l + r + b + t) * 0.25 - c, wide = (at(p + ivec2(4, 3)) + at(p + ivec2(-4, -3)) + at(p + ivec2(3, -4)) + at(p + ivec2(-3, 4))) * 0.25 - c;
  d = vec4(-slope / sqrt(1.0 + dot(slope, slope)), c + near * 0.35 + wide * 0.5, 1.0 - clamp(near * 70.0 + wide * 9.0, 0.0, 0.85));
}`;
