// One world unit is 1 cm. The skin patch is PATCH_CM wide and tall, measured along the skin.
// UV (0..1, v up) maps linearly to centimetres along the skin, centred on (0.5, 0.5).
export const PATCH_CM = 10;
export const cmToUv = (cm) => cm / PATCH_CM;
export const uvToCm = (u, v) => [(u - 0.5) * PATCH_CM, (v - 0.5) * PATCH_CM];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
