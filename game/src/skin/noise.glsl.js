// Noise and skin-lesion patterns shared by the state painter and the wound shader.
// Both must draw the same flakes and crust plates in the same place, so relief and colour line up.
// Coordinates are millimetres along the skin (uv * 100). No textures, so it can be included anywhere.
export const skinNoiseGLSL = /* glsl */`
float wHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 wHash3(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
float wNoise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y);
}
// Two independent noises for the price of one, for bending coordinates.
vec2 wNoise2(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash3(i).xy, wHash3(i + vec2(1, 0)).xy, f.x), mix(wHash3(i + vec2(0, 1)).xy, wHash3(i + vec2(1, 1)).xy, f.x), f.y);
}
const mat2 wTurn = mat2(1.6, 1.2, -1.2, 1.6);
float wFbm2(vec2 p) { return wNoise(p) * 0.66 + wNoise(wTurn * p + 7.3) * 0.34; }
float wFbm(vec2 p) {
  float a = wNoise(p) * 0.5; p = wTurn * p + 7.3; a += wNoise(p) * 0.27; p = wTurn * p + 3.1;
  a += wNoise(p) * 0.15; p = wTurn * p + 5.7; return a + wNoise(p) * 0.08;
}
// Irregular cells. xy = vector from the cell centre, z = distance to the border (0 on it), w = random per cell.
// Less jitter keeps the centres apart, so round things placed on them do not cut into each other.
vec4 wCells(vec2 p, float jitter) {
  vec2 i = floor(p), f = p - i; float d1 = 9.0, d2 = 9.0; vec2 near = vec2(0); float id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); vec3 h = wHash3(i + g); vec2 r = g + 0.5 + jitter * (h.xy - 0.5) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; near = -r; id = h.z; } else if (d < d2) d2 = d;
  }
  return vec4(near, sqrt(d2) - sqrt(d1), id);
}
vec4 wCells(vec2 p) { return wCells(p, 0.76); }
// Dry flakes. Each one is still attached on one side and lifts towards the other, where it ends in a torn edge.
// x = how far it stands off the skin (0 attached .. 1 at the free edge), y = random per flake.
vec2 wFlakes(vec2 mm, float size) {
  vec2 q = mm / size, p = q * 1.5, bend = wNoise2(p) * 0.52; p = wTurn * p + 7.3; bend += wNoise2(p) * 0.29; p = wTurn * p + 3.1;
  q += (bend + wNoise2(p) * 0.19 - 0.5) * 1.5;
  vec4 c = wCells(q * vec2(1.0, 0.75)); float turn = c.w * 40.0;
  float free = smoothstep(-0.35, 0.55, dot(c.xy, vec2(cos(turn), sin(turn))));
  return vec2(free * smoothstep(0.02, 0.07, c.z), c.w);
}
// Dried serum lies in uneven heaps. x = thickness 0..1, y = 1 in the few cracks that open as it dries.
vec2 wCrust(vec2 mm) {
  vec2 bend = (vec2(wFbm(mm * 0.5), wFbm(mm * 0.5 + 31.0)) - 0.5) * 3.4;
  float crack = (1.0 - smoothstep(0.01, 0.075, wCells((mm + bend) / 3.4).z)) * smoothstep(0.35, 0.6, wNoise(mm * 0.6 + 60.0));
  float heap = wFbm2(mm * 0.55 + 4.0) * 0.72 + wFbm2(mm * 1.6 + 8.0) * 0.28;
  return vec2(clamp(heap * 1.7 - 0.35, 0.0, 1.0) * (1.0 - 0.45 * crack), crack);
}
// Value and slope of the noise, so a thin line can be drawn at an even width along its middle level.
vec3 wNoiseD(vec2 p) {
  vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = wHash(i), b = wHash(i + vec2(1, 0)), c = wHash(i + vec2(0, 1)), d = wHash(i + vec2(1, 1)), k = a - b - c + d;
  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * (vec2(b - a, c - a) + k * u.yx));
}
`;
