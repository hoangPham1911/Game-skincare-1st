// Shaders behind bake.js. All lengths are millimetres on the skin unless a name says otherwise.

const noise = /* glsl */`
uvec3 scramble(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 random3(ivec3 c) { return vec3(scramble(uvec3(c + 5000)) >> 8u) / 16777216.0; }
float noise3(vec3 p) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p), w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float s = 0.0;
  for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2); vec3 a = mix(1.0 - w, w, vec3(o)); s += a.x * a.y * a.z * random3(i + o).x; }
  return s;
}
float cloud(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.1 + 7.0) * 0.29 + noise3(p * 4.3 + 3.0) * 0.16; }
// Irregular cells cut out of space: distance to the nearest border (in cell sizes) and a random number of the cell.
vec2 cells(vec3 p) {
  ivec3 base = ivec3(floor(p)); vec3 f = fract(p), a = vec3(9.0), b = vec3(9.0); float da = 81.0, db = 81.0, id = 0.0;
  for (int k = 0; k < 27; k++) {
    ivec3 o = ivec3(k % 3, (k / 3) % 3, k / 9) - 1; vec3 h = random3(base + o), r = vec3(o) + 0.08 + 0.84 * h - f; float d = dot(r, r);
    if (d < da) { db = da; b = a; da = d; a = r; id = fract(h.x * 7.0 + h.y * 3.0); } else if (d < db) { db = d; b = r; }
  }
  return vec2(dot(0.5 * (a + b), normalize(b - a)), id);
}
`;

// Draws the skin mesh flat into its own UV sheet, so patterns follow the skin in space and never stretch with the sheet.
export const sheetVS = /* glsl */`
out vec3 vPos;
void main() { vPos = position; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;

const marks = /* glsl */`
uniform vec3 uTip, uWingL, uWingR; uniform float uTexelMm;
float near(vec3 p, vec3 c, float r) { vec3 d = (p - c) / r; return exp(-dot(d, d)); }
`;

export const reliefFS = /* glsl */`
in vec3 vPos; out vec4 oHeight; ${noise} ${marks}
float furrow(float d, float w) { w = max(w, uTexelMm * 1.1); return 1.0 / (1.0 + d * d / (w * w)); }
void main() {
  vec3 p = vPos * 10.0; float smoothSkin = clamp(near(vPos, uTip, 1.1) + 0.8 * near(vPos, uWingL, 0.9) + 0.8 * near(vPos, uWingR, 0.9), 0.0, 1.0);
  vec3 bend = vec3(noise3(p * 1.3), noise3(p * 1.3 + 19.0), noise3(p * 1.3 + 41.0)) - 0.5; float uneven = noise3(p * 0.45 + 11.0);
  // Fine furrows follow the fan of tension lines on either cheek.
  vec3 field = vec3(p.x, p.y + 0.27 * abs(p.x), p.z);
  vec2 large = cells(field * vec3(1.0, 1.58, 1.3) + bend * 0.45), small = cells(p / 0.36 + bend * 0.8 + 31.0);
  float a = furrow(large.x * 0.78, 0.075), b = furrow(small.x * 0.36, 0.045);
  float h = -0.018 * a * mix(0.4, 1.55, uneven) - 0.010 * b * mix(1.4, 0.4, uneven);
  h += (1.0 - a) * 0.003 * (large.y - 0.5) + 0.0015 * (small.y - 0.5) * (1.0 - b);
  // Soft swells between the pores, stronger on the thick oily skin of tip and wings.
  h += mix(0.016, 0.038, smoothSkin) * (noise3(p * 0.95 + 5.0) - 0.5) + 0.009 * (noise3(p * 2.7 + 5.0) - 0.5) + 0.0016 * (noise3(p * 11.0) - 0.5);
  h += 0.007 * (a * uneven + 0.4 * b) * smoothSkin; // furrows fade on the nose
  oHeight = vec4(h, 0.0, 0.0, 1.0);
}`;

// r melanin, g blood, b oil. Alpha is left to the plugs.
export const toneFS = /* glsl */`
in vec3 vPos; out vec4 oTone; ${noise} ${marks}
void main() {
  vec3 p = vPos * 10.0; float tip = near(vPos, uTip, 1.0), wing = max(near(vPos, uWingL, 0.95), near(vPos, uWingR, 0.95)), centre = exp(-pow(vPos.x / 1.5, 2.0));
  // The groove behind and below each wing keeps a dusky red.
  vec3 back = vec3(0.22, -0.35, -0.85); float groove = max(near(vPos, uWingR + back, 0.75), near(vPos, uWingL + back * vec3(-1.0, 1.0, 1.0), 0.75));
  vec2 cell = cells(p / 0.55 + 31.0); // neighbouring facets of skin never have quite the same colour
  float melanin = 0.5 + 0.42 * (cloud(p / 9.0) - 0.5) + 0.27 * (cloud(p / 2.2 + 13.0) - 0.5) + 0.16 * (noise3(p * 1.7) - 0.5) + 0.07 * (cell.y - 0.5) - 0.05 * tip + 0.05 * groove;
  vec2 spot = cells(p / 8.0 + 3.0); vec3 spotPlace = p / 8.0; float few = step(0.86, spot.y);
  melanin += few * 0.17 * smoothstep(0.30, 0.42, spot.x + 0.10 * (noise3(p * 1.8) - 0.5));
  float blood = 0.47 + 0.15 * wing + 0.13 * tip + 0.11 * groove + 0.44 * (cloud(p / 5.5 + 29.0) - 0.5) + 0.31 * (cloud(p / 1.5 + 37.0) - 0.5) + 0.16 * (noise3(p * 2.6 + 9.0) - 0.5) + 0.05 * smoothstep(0.12, 0.0, cell.x);
  // Sparse, meandering capillaries with a broad diffuse halo under the epidermis.
  vec3 q = p / 3.1 + 0.33 * vec3(noise3(p * 0.62), noise3(p * 0.77 + 9.0), 0.0);
  float thread = abs(noise3(q + 53.0) - 0.5);
  float beds = smoothstep(0.49, 0.74, noise3(p / 3.1 + 71.0)) * min(1.0, 0.38 + 1.35 * groove + wing);
  blood += beds * (0.16 * exp(-thread * 75.0) + 0.12 * exp(-thread * 20.0));
  blood += 0.065 * (1.0 - smoothstep(0.014, 0.06, cell.x)) * smoothstep(0.52, 0.82, noise3(p / 1.8 + 3.0));
  float oil = 0.36 + 0.24 * tip + 0.20 * wing + 0.16 * centre + 0.12 * groove + 0.46 * (cloud(p / 3.5 + 61.0) - 0.5) + 0.18 * (noise3(p * 1.9 + 5.0) - 0.5);
  oTone = vec4(clamp(vec3(melanin, blood, oil), 0.0, 1.0), 0.0);
}`;

// uWindow: lower left corner and size, in texels of the whole sheet, of what the target shows.
const windowed = /* glsl */`
uniform float uSize; uniform vec4 uWindow;
vec4 place(vec2 uv) { return vec4((uv * uSize - uWindow.xy) / uWindow.zw * 2.0 - 1.0, 0.0, 1.0); }
`;
// One square per changed block of the sheet. uGrow widens it by a few texels.
export const blockVS = /* glsl */`
in vec2 block; uniform float uBlocks, uGrow; ${windowed}
void main() { gl_Position = place((block + position.xy * 0.5 + 0.5) / uBlocks + position.xy * uGrow / uSize); }`;

export const copyFS = /* glsl */`
uniform sampler2D uBase; uniform vec4 uWindow; out vec4 oColor;
void main() { oColor = vec4(texelFetch(uBase, ivec2(gl_FragCoord.xy + uWindow.xy), 0).r, 1.0, 0.0, 0.0); }`;
// The deep part of a nostril is dark whatever the light does. Everywhere else the darkness starts at zero.
export const bareFS = /* glsl */`
uniform sampler2D uSkin; uniform float uSize; out vec4 oColor;
void main() { oColor = vec4(0.0, 0.0, 0.0, 0.96 * smoothstep(0.60, 0.30, texture(uSkin, gl_FragCoord.xy / uSize).w)); }`;

export const poreVS = /* glsl */`
in vec4 poreA, poreB; // u, v, radius, stretch | angle, oxid, plug, open
in vec2 poreC;        // kind, random number
uniform sampler2D uSkin; ${windowed}
out vec2 vAt; flat out vec4 vPore; flat out vec4 vState;
void main() {
  float open = poreB.w, radius = poreA.z * (1.0 + 0.28 * open), reach = radius * REACH;
  vec4 s = texture(uSkin, poreA.xy); vec2 mm = position.xy * reach * sqrt(poreA.w);
  float dv = mm.y / s.z, du = (mm.x - dv * s.y) / s.x;
  float c = cos(poreB.x), n = sin(poreB.x), q = sqrt(poreA.w);
  vAt = vec2(c * mm.x + n * mm.y, c * mm.y - n * mm.x) * vec2(1.0 / q, q) / radius;
  vPore = vec4(radius, poreB.y, poreC); vState = vec4(poreB.zw, 0.0, 0.0);
  gl_Position = place(poreA.xy + vec2(du, dv) / SHEET_MM);
}`;

const poreShape = /* glsl */`
in vec2 vAt; flat in vec4 vPore; flat in vec4 vState; out vec4 oColor; ${noise}
struct Pore { float r, angle, radius, oxid, kind, seed, plug, open; };
Pore readPore() {
  Pore p; p.radius = vPore.x; p.oxid = vPore.y; p.kind = vPore.z; p.seed = vPore.w * 97.0; p.plug = vState.x; p.open = vState.y; p.angle = atan(vAt.y, vAt.x);
  // No opening is a perfect circle.
  float edge = 1.0 + 0.11 * sin(2.0 * p.angle + p.seed) + 0.075 * sin(3.0 * p.angle + p.seed * 2.3) + 0.045 * sin(5.0 * p.angle + p.seed * 4.1);
  p.r = length(vAt) / edge; return p;
}
float speck(Pore p, float f) { return noise3(vec3(vAt * f, p.seed)); }
`;

// Writes height (mm) and openness (1 open .. 0 deep). Alpha replaces the furrows underneath.
export const poreHeightFS = /* glsl */`
${poreShape}
void main() {
  Pore p = readPore(); if (p.r > REACH) discard;
  float black = step(1.5, p.kind), deep = min(p.radius * mix(1.25, 1.0, black), 0.2) * (1.0 - 0.27 * p.open);
  float funnel = 1.0 / (1.0 + pow(p.r / mix(0.62, 0.74, p.open), mix(2.6, 3.6, p.open)));
  float h = -deep * funnel * (0.80 + 0.20 * sin(p.seed)), full = smoothstep(0.02, 0.9, p.plug);
  // The plug stands inside the funnel: a sunken flat floor for a filament, a low rough dome for a blackhead.
  float flatTop = -deep * mix(0.95, 0.42, full) + 0.012 * (speck(p, 3.1) - 0.5);
  float dome = mix(-deep, (0.09 + 0.08 * cos(p.seed)) * p.radius, full) + 0.14 * p.radius * (1.0 - p.r * p.r) + 0.10 * p.radius * (speck(p, 2.3) - 0.5) - 0.27 * smoothstep(0.61, 1.15, p.r);
  float top = mix(flatTop, dome, black), soft = 0.018, k = clamp(0.5 + 0.5 * (top - h) / soft, 0.0, 1.0);
  if (p.plug > 0.02) h = mix(h, top, k) + soft * k * (1.0 - k);
  // Furrows run into the pore from all sides.
  float arms = 0.0, count = 4.0 + floor(fract(p.seed * 0.37) * 3.0);
  for (float i = 0.0; i < count; i++) {
    float a = (i + 0.7 * fract(p.seed * (0.31 + 0.17 * i))) / count * 6.2832; vec2 d = vec2(cos(a), sin(a)); float along = dot(vAt, d), off = dot(vAt, vec2(-d.y, d.x)) + 0.14 * sin(along * 3.0 + p.seed * i);
    arms += exp(-pow(off / 0.20, 2.0)) * smoothstep(0.5, 1.1, along) * smoothstep(REACH, 1.5, along);
  }
  float cover = smoothstep(2.0, 0.72, p.r), sunk = clamp(-h / max(deep, 0.04), 0.0, 1.1), size = smoothstep(0.03, 0.13, p.radius);
  float shut = mix(0.55, 0.95, size) * pow(sunk, 1.25) * mix(1.0, 0.45, full * (1.0 - black)) + black * full * max(0.45 * smoothstep(1.1, 0.7, p.r), 0.30 * exp(-pow((p.r - 1.02) / 0.34, 2.0)));
  // Rounded, uneven follicle lip and a narrow crease at the boundary of the plug.
  float lip = (p.r - 1.32) / 0.38, edge = (p.r - 0.96) / 0.19;
  h += p.radius * (0.035 + 0.115 * black * full) * exp(-lip*lip) * (0.9 + 0.32 * sin(p.angle + p.seed));
  h -= 0.052 * p.radius * black * full * exp(-edge*edge);
  oColor = vec4(cover * h - (1.0 - cover) * (0.010 * min(arms, 1.0)), cover * (1.0 - min(shut, 0.95)), 0.0, cover);
}`;

// Writes how dark the plug or the empty hole is.
export const poreDarkFS = /* glsl */`
${poreShape}
void main() {
  Pore p = readPore(); if (p.r > 1.7) discard;
  float black = step(1.5, p.kind), full = smoothstep(0.03, 0.5, p.plug), rough = speck(p, 2.2) - 0.5, fine = speck(p, 6.0) - 0.5;
  float filament = smoothstep(1.0, 0.25, p.r + 0.35 * rough) * (0.09 + 1.17 * p.oxid) * (1.0 + 0.5 * fine);
  // Oxidised top: brown to black, thinning out softly towards the wall of the pore.
  float blackhead = smoothstep(1.12, 0.57, p.r + 0.3 * rough) * (0.48 + 0.55 * p.oxid) * (1.0 + 0.23 * fine + 0.1 * rough);
  float hole = smoothstep(0.86, 0.12, p.r + 0.15 * rough) * smoothstep(0.03, 0.19, p.radius) * mix(0.36, 0.10, p.open);
  oColor = vec4(0.0, 0.0, 0.0, clamp(max(mix(filament, blackhead, black) * full, hole * (1.0 - full)), 0.0, 1.0));
}`;

// Height to normal. The sheet is slightly stretched, so slopes are converted to the real skin first.
export const surfaceFS = /* glsl */`
uniform sampler2D uHeight, uSkin; uniform vec2 uTile; uniform float uSize; out vec4 oSurface;
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 at(ivec2 p) { return texelFetch(uHeight, p, 0).rg; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy - uTile); vec2 c = at(p); vec4 s = texture(uSkin, gl_FragCoord.xy / uSize);
  vec2 d = vec2(at(p + ivec2(1, 0)).r - at(p - ivec2(1, 0)).r, at(p + ivec2(0, 1)).r - at(p - ivec2(0, 1)).r) * uSize / (2.0 * SHEET_MM);
  float gx = d.x / s.x, gy = (d.y - gx * s.y) / s.z; vec2 n = -vec2(gx, gy) / sqrt(1.0 + gx * gx + gy * gy);
  float furrows = clamp(1.0 + c.r * 11.0, 0.70, 1.0), hollow = mix(0.12, 1.0, smoothstep(0.04, 0.42, s.w));
  // A trace of noise hides the 256 steps of the normal in long smooth highlights.
  oSurface = vec4(n * 0.5 + 0.5 + (hash(gl_FragCoord.xy) - 0.5) / 255.0, c.r * 2.0 + 0.5, c.g * furrows * hollow);
}`;

// Averages 2 x 2 texels of one mipmap level.
export const halveFS = /* glsl */`
uniform sampler2D uFiner; uniform int uLevel; out vec4 oColor;
void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2; oColor = 0.25 * (texelFetch(uFiner, p, uLevel) + texelFetch(uFiner, p + ivec2(1, 0), uLevel) + texelFetch(uFiner, p + ivec2(0, 1), uLevel) + texelFetch(uFiner, p + ivec2(1, 1), uLevel)); }`;
export const putFS = /* glsl */`uniform sampler2D uHalf; out vec4 oColor; void main() { oColor = texelFetch(uHalf, ivec2(gl_FragCoord.xy), 0); }`;
