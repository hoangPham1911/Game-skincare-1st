// Shader pieces shared by the visible skin, its light map and its shadow.
import { swellRoomGLSL } from '../core/opening.js';
import { pressGLSL } from './press.js';

export const skinVertexGLSL = /* glsl */`
${pressGLSL}
${swellRoomGLSL}
uniform sampler2D uStateD;
// Moves a skin vertex by swelling, dent and sideways pull.
vec3 displaceSkin(vec3 p, vec3 n, vec4 tangent, vec2 uv) {
  vec3 b = cross(n, tangent.xyz) * tangent.w; vec2 pull = pressPull(uv) * 10.0;
  float rise = textureLod(uStateD, uv, 0.0).b; rise *= rise > 0.0 ? swellRoom(p.xy) : 1.0;
  return p + n * (rise + pressShape(uv).x) + tangent.xyz * pull.x + b * pull.y;
}
`;

// Relief of the pores, of the disease state and of the dent, added up as slopes so none of them flattens another.
export const skinReliefGLSL = /* glsl */`
vec2 slopeOf(vec2 n) { return n / sqrt(max(1.0 - dot(n, n), 0.08)); }
vec3 tiltNormal(vec3 n, vec4 t, vec2 slope) { vec3 b = cross(n, t.xyz) * t.w; return normalize(n + t.xyz * slope.x + b * slope.y); }
`;

// Skin colour from what absorbs light in it. The melanin numbers follow the measured fall-off of absorption with wavelength
// (about 1 : 1.46 : 2.4 for red, green, blue). The path through dark skin gets shorter, hence the saturating curve.
export const pigmentGLSL = /* glsl */`
vec3 skinColour(float melanin, float blood) {
  vec3 od = melanin * vec3(1.0, 1.46, 2.35);
  vec3 epidermis = exp(-od / (1.0 + 0.24 * od));
  vec3 dermis = vec3(0.85, 0.745, 0.60) * exp(-vec3(0.055, 0.31, 0.235) * pow(max(blood, 0.0), 0.7));
  return dermis * epidermis;
}
float melaninOf(float skinTone) { return 0.10 * exp(3.8 * skinTone); }
`;
