// The dent a finger or tool makes. The same profile exists in GLSL (vertices, normals) and in JS (surfaceAt), so tools
// and plugs sit exactly on the skin that is drawn. Heights are cm, slopes are cm per cm along u and v.
import { PATCH_CM } from '../core/space.js';

// Two offset contact patches, with a raised fold between the fingertips.
// The axis is fixed in skin coordinates so a camera orbit does not rotate a squeeze.
export const padOffset = (side, pinch) => {
  const d = side * (0.095 - 0.028 * pinch);
  return [0.984 * d, 0.18 * d];
};

export const pressGLSL = /* glsl */`
uniform vec4 uPress; uniform float uPressRing; uniform vec2 uPressDir;
// Returns height and its slope along u and v.
vec3 pressShape(vec2 uv) {
  float r = max(uPress.z, 1e-4); vec2 q = (uv - uPress.xy) / r; float t = dot(q, q);
  if (uPress.w == 0.0 || t > 12.0) return vec3(0.0);
  if (uPressRing < 0.0) {
    vec2 off = vec2(0.984,0.18) * (0.095 - 0.028 * clamp(uPress.w / 0.104, 0.0, 1.0)) / r;
    vec2 a = q - off, b = q + off;
    float l = exp(-dot(a,a)), h = exp(-dot(b,b)), bulge = 0.52 * exp(-t*0.86);
    return -uPress.w * vec3(l + h - bulge, (-l*a - h*b + bulge*0.86*q) * 2.0 / (r * 10.0));
  }
  float e = exp(-t), x = sqrt(t + 1e-6), k = (x - 1.0) / 0.4, g = exp(-k * k), m = exp(-t * 2.6);
  float solid = (1.0 - 0.8 * t) * e, ring = g - 0.6 * m - 0.1 * t * exp(-0.8 * t);
  float dSolid = (0.8 * t - 1.8) * e;                                    // d/dt, t = squared distance
  float dRing = -k / 0.4 * g / x + 1.56 * m - (0.1 - 0.08 * t) * exp(-0.8 * t);
  float h = mix(solid, ring, uPressRing), dh = mix(dSolid, dRing, uPressRing);
  return -uPress.w * vec3(h, dh * 2.0 * q / (r * ${PATCH_CM.toFixed(1)}));
}
// Sideways pull, in UV. Reaches further than the dent because skin is a sheet.
vec2 pressPull(vec2 uv) { vec2 q = (uv - uPress.xy) / max(uPress.z, 1e-4); return uPressDir * exp(-dot(q, q) * 0.3); }
`;

export function pressAt(uniforms, u, v) {
  const p = uniforms.uPress.value, ringMix = uniforms.uPressRing.value, dir = uniforms.uPressDir.value;
  const r = Math.max(p.z, 1e-4), qx = (u - p.x) / r, qy = (v - p.y) / r, t = qx * qx + qy * qy, pull = Math.exp(-t * 0.3);
  const out = { height: 0, slopeU: 0, slopeV: 0, pullU: dir.x * pull, pullV: dir.y * pull };
  if (p.w === 0 || t > 12) return out;
  if (ringMix < 0) {
    const [dx,dy]=padOffset(1,Math.min(1,Math.max(0,p.w / 0.104)));
    const ax=qx-dx/r, ay=qy-dy/r, bx=qx+dx/r, by=qy+dy/r;
    const a=Math.exp(-ax*ax-ay*ay), b=Math.exp(-bx*bx-by*by), bulge=0.52*Math.exp(-t*0.86);
    const k=-2*p.w/(r*PATCH_CM);
    out.height=-p.w*(a+b-bulge);
    out.slopeU=k*(-a*ax-b*bx+0.86*bulge*qx);
    out.slopeV=k*(-a*ay-b*by+0.86*bulge*qy);
    return out;
  }
  const e = Math.exp(-t), x = Math.sqrt(t + 1e-6), k = (x - 1) / 0.4, g = Math.exp(-k * k), m = Math.exp(-t * 2.6), w = Math.exp(-0.8 * t);
  const h = (1 - 0.8 * t) * e * (1 - ringMix) + (g - 0.6 * m - 0.1 * t * w) * ringMix;
  const dh = (0.8 * t - 1.8) * e * (1 - ringMix) + (-k / 0.4 * g / x + 1.56 * m - (0.1 - 0.08 * t) * w) * ringMix;
  out.height = -p.w * h; out.slopeU = -p.w * dh * 2 * qx / (r * PATCH_CM); out.slopeV = -p.w * dh * 2 * qy / (r * PATCH_CM);
  return out;
}
