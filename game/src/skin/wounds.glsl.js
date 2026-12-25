// Turns the state textures into surface changes, deepest layer first. SkinSurface and the texture layout: docs/modules.md
// Blood and melanin are absorption, so skin tone, pores and shading underneath stay visible. Crust, dead tissue and open
// wounds replace the skin. All patterns live in millimetres on the skin, with detail down to about 0.1 mm.
import { skinNoiseGLSL } from './noise.glsl.js';

export const woundsGLSL = /* glsl */`
${skinNoiseGLSL}
// Hair-thin vessels: the middle line of a wavy field. size = spacing and width = half thickness, both in mm.
float wVessel(vec2 mm, float size, float width, float px) {
  vec2 p = mm / size; p += (wNoise2(p * 2.3) - 0.5) * 0.45;
  vec3 n = wNoiseD(p); float steep = length(n.yz), away = abs(n.x - 0.5) / max(steep, 0.3) * size; vec2 vary = wNoise2(p * 0.6 + 40.0); // thickness, and where it runs too deep to be seen
  float w = width * (0.35 + 1.1 * vary.x);
  return (1.0 - smoothstep(w * 0.5, w + px, away)) * smoothstep(0.30, 0.85, steep) * smoothstep(0.30, 0.48, vary.y) * min(1.0, 2.0 * w / px + 0.25);
}

// How much of the normal pore pattern is left, 1 = all. Scar, scab, dead tissue, open wounds and blister roofs have none.
float poresLeft(vec4 a, vec4 b, vec4 c) {
  float gone = max(max(smoothstep(0.38, 0.6, a.a), smoothstep(0.05, 0.35, b.r)), max(smoothstep(0.08, 0.3, b.g), smoothstep(0.17, 0.36, b.b)));
  return (1.0 - gone) * (1.0 - 0.95 * smoothstep(0.05, 0.6, c.g));
}

void applyWounds(inout SkinSurface s, vec2 uv, vec4 a, vec4 b, vec4 c, float gore) {
  float blood = max(max(a.r, a.g), max(a.b, c.r)), surface = max(max(b.a, b.b), max(c.g, c.a)), open = max(max(a.a, b.r), b.g);
  if (max(blood, max(surface, open)) < 0.004) return;

  vec2 mm = uv * 100.0;
  float px = min(length(fwidth(mm)), 1.0); // millimetres per screen pixel, to fade detail that would only shimmer
  float n1 = wFbm2(mm * 0.9), n2 = mix(wFbm2(mm * 3.1 + 5.0), 0.5, smoothstep(0.2, 0.6, px)), grain = mix(wNoise(mm * 7.5), 0.5, smoothstep(0.06, 0.18, px));

  float fair = smoothstep(0.10, 0.36, dot(s.albedo, vec3(0.3, 0.5, 0.2))); // 0 on dark skin

  if (blood > 0.004) {
    float brown = c.r * (0.75 + 0.5 * n2);
    s.albedo *= exp(-brown * vec3(0.62, 1.02, 1.42));

    // Fresh blood in the small surface vessels: patchy, with fine dots, never an even coat of colour.
    float red = a.r * (0.70 + 0.42 * n1 + 0.30 * n2) * (1.0 - 0.75 * a.b);
    red += a.r * a.r * 0.16 * smoothstep(0.45, 1.0, grain);
    s.albedo *= exp(-red * vec3(0.13, 1.02, 0.88));

    // Old, slow blood deeper down: violet, and the skin turns a little grey.
    float violet = a.g * (0.72 + 0.35 * n1 + 0.2 * n2);
    s.albedo *= exp(-violet * vec3(1.20, 1.62, 0.80));

    // No blood at all: wax white, slightly yellow-grey.
    float lum = dot(s.albedo, vec3(0.35, 0.45, 0.2));
    vec3 wax = mix(s.albedo, vec3(0.74, 0.655, 0.565) * clamp(lum * 1.55 + 0.22, 0.0, 1.1), 0.9);
    s.albedo = mix(s.albedo, wax, a.b * (0.55 + 0.35 * n1) * (1.0 - 0.6 * a.g));
  }

  if (c.a > 0.02) {
    float web = max(wVessel(mm, 5.5, 0.085, px), 0.7 * wVessel(mm + 31.0, 2.4, 0.045, px));
    s.albedo *= mix(vec3(1.0), vec3(1.02, 0.93, 0.93), c.a);
    s.albedo *= exp(-web * smoothstep(0.05, 0.8, c.a) * vec3(0.24, 0.92, 0.66));
    s.roughness = mix(s.roughness, s.roughness * 0.72, c.a);
  }

  if (b.a > 0.015) {
    // The painter has already drawn the single flakes into this channel; here they only get their fine structure.
    float dust = smoothstep(0.35, 1.0, n2) * (0.25 + 0.3 * grain) * 0.9;
    float white = clamp(max(b.a - 0.22 * smoothstep(0.0, 0.2, b.a), 0.0) * 1.43 * (0.45 + 0.8 * n2 + 0.3 * grain) + dust * b.a, 0.0, 0.85);
    vec3 flake = mix(vec3(0.40, 0.335, 0.285), vec3(0.74, 0.665, 0.585), fair); // on dark skin the same flakes look ashen
    s.albedo = mix(s.albedo, flake, white * mix(0.75, 1.0, fair));
    float dry = max(white, smoothstep(0.0, 0.3, b.a) * 0.4); s.roughness = mix(s.roughness, 0.82, dry); s.specular *= 1.0 - 0.5 * dry;
  }

  if (b.b > 0.01) {
    float pus = smoothstep(0.47, 0.60, b.b), film = smoothstep(0.02, 0.14, b.b), bubble = smoothstep(0.17, 0.36, b.b);
    vec3 serum = mix(s.albedo, vec3(0.62, 0.42, 0.24), 0.11);
    s.albedo = mix(s.albedo, serum, bubble);
    float thick = clamp((b.b - 0.5) * 2.0, 0.0, 1.0);
    vec3 cream = mix(vec3(0.66, 0.38, 0.20), vec3(0.76, 0.62, 0.33), smoothstep(0.05, 0.9, thick + 0.25 * (n2 - 0.5)));
    s.albedo = mix(s.albedo, mix(cream, vec3(0.70, 0.52, 0.38), 0.45 * (1.0 - gore)), pus * mix(0.30, 0.95, smoothstep(0.0, 0.7, thick)));
    s.roughness = mix(s.roughness, 0.27, max(film * 0.7, bubble)); s.wet = max(s.wet, max(film * 0.55, bubble * (0.95 - 0.35 * pus)) * mix(0.4, 1.0, gore));
    s.scatter = mix(s.scatter, 0.65, pus);
  }

  if (b.r > 0.01) {
    float floorMask = smoothstep(0.08, 0.45, b.r), grains = 0.0, slough = 0.0, clot = 0.0;
    if (gore > 0.0) {
      vec4 g = wCells(mm / 0.62); grains = mix(0.5, clamp(1.0 - dot(g.xy, g.xy) * 1.9, 0.0, 1.0) * (0.6 + 0.6 * g.w), smoothstep(0.4, 0.8, b.r));
      slough = smoothstep(0.50, 0.66, wFbm(mm * 0.42 + 13.0) + 0.16 * (n2 - 0.5)) * smoothstep(0.56, 0.82, b.r); clot = smoothstep(0.62, 0.86, wFbm2(mm * 0.8 + 60.0));
    }
    vec3 flesh = mix(vec3(0.125, 0.009, 0.010), vec3(0.27, 0.031, 0.027), grains * 0.70 + 0.8 * (n2 - 0.25));
    flesh = mix(flesh, vec3(0.055, 0.006, 0.007), clot * 0.65);
    flesh = mix(flesh, mix(vec3(0.34, 0.22, 0.085), vec3(0.52, 0.40, 0.20), n2), slough * 0.8);
    flesh = mix(vec3(0.40, 0.165, 0.135) * (0.9 + 0.2 * n1), flesh, gore);
    s.albedo = mix(s.albedo, flesh, floorMask * mix(0.85, 1.0, gore));
    s.roughness = mix(s.roughness, mix(0.55, 0.30 + 0.15 * grain, gore), floorMask); s.wet = max(s.wet, floorMask * gore * (0.9 - 0.6 * clot) * mix(0.55, 1.0, smoothstep(0.4, 0.7, b.r)));
    s.scatter = mix(s.scatter, 0.4, floorMask);
  }

  if (b.g > 0.01) {
    // One material at every age: a thin layer lets honey-coloured light through, a thick dry one is almost black.
    float thick = b.g * (0.75 + 0.35 * n1 + 0.35 * (n2 - 0.5));
    vec3 honey = vec3(0.40, 0.19, 0.062) * mix(0.62, 1.0, fair) * exp(-thick * thick * vec3(3.7, 5.4, 6.8));
    honey *= mix(vec3(1.0), vec3(0.50, 0.24, 0.20), wCrust(mm).y * smoothstep(0.25, 0.5, b.g));
    honey = mix(honey, vec3(dot(honey, vec3(0.4, 0.4, 0.2))) * vec3(1.12, 1.0, 0.84), 0.35 * (1.0 - gore));
    float old = smoothstep(0.35, 0.75, b.g); // dry and dull, with a greyish dust on it
    honey = mix(honey, vec3(0.085, 0.060, 0.048), 0.45 * old * smoothstep(0.40, 0.85, 0.6 * n1 + 0.5 * n2));
    float on = smoothstep(0.02, 0.24, b.g);
    s.albedo = mix(s.albedo, honey, on * mix(0.40, 0.97, smoothstep(0.10, 0.45, b.g))); s.roughness = mix(s.roughness, mix(0.36, 0.86, old) + 0.2 * (n2 - 0.5), on); s.specular *= 1.0 - 0.6 * on * old;
    s.wet *= 1.0 - on; s.wet = max(s.wet, on * 0.25 * gore * (1.0 - smoothstep(0.2, 0.5, b.g))); s.scatter = mix(s.scatter, mix(0.6, 0.05, smoothstep(0.1, 0.6, b.g)), on);
  }

  if (a.a > 0.01) {
    float dusk = smoothstep(0.02, 0.34, a.a) * (1.0 - 0.75 * smoothstep(0.1, 0.5, b.r) * (1.0 - smoothstep(0.42, 0.6, a.a))), black = smoothstep(0.42, 0.74, a.a + 0.10 * (n2 - 0.5));
    float grey = dot(s.albedo, vec3(0.3, 0.5, 0.2));
    s.albedo = mix(s.albedo, mix(s.albedo * vec3(0.42, 0.40, 0.56), vec3(grey) * vec3(0.52, 0.42, 0.50), 0.6) * (0.75 + 0.5 * n1), dusk);
    vec3 leather = mix(vec3(0.0025, 0.0020, 0.0020), vec3(0.020, 0.0105, 0.0070), smoothstep(0.3, 0.9, n1 * 0.7 + n2 * 0.4));
    leather = mix(vec3(0.060, 0.046, 0.043) * (0.85 + 0.3 * n1), leather, mix(0.25, 1.0, gore));
    s.albedo = mix(s.albedo, leather, black);
    s.roughness = mix(s.roughness, mix(0.68, 0.66 + 0.2 * n2, black), dusk); s.specular *= mix(1.0, mix(0.7, 0.5, black), dusk);
    s.wet *= 1.0 - max(black, dusk * 0.7); s.scatter = mix(s.scatter, mix(0.45, 0.0, black), dusk);
  }

  if (c.g > 0.01) {
    float grey = dot(s.albedo, vec3(0.3, 0.5, 0.2));
    vec3 tissue = mix(vec3(grey) * vec3(1.34, 0.96, 0.85), s.albedo, mix(0.8, 0.38, fair)) * (mix(0.80, 1.02, fair) + 0.14 * (n1 - 0.5));
    tissue *= exp(-a.r * vec3(0.10, 0.75, 0.60)); // a scar that is still growing is red, an old one pale
    s.albedo = mix(s.albedo, tissue, c.g * 0.8);
    s.roughness = mix(s.roughness, 0.34, c.g * 0.75); s.scatter = mix(s.scatter, 0.85, c.g);
  }
}
`;
