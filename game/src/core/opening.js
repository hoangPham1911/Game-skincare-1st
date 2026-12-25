// The hole in the surgical drape: half axes in cm around x = y = 0 of the world. It hides the eyes and the mouth.
import { smooth } from './space.js';

export const OPENING = { x: 3.95, y: 2.72 };
const from = (x, y, spare = 0) => Math.hypot(x / (OPENING.x + spare), y / (OPENING.y + spare));
export const inOpening = (p, spare = 0) => from(p.x, p.y, spare) < 1;

// Skin that swells is held down by the drape, or it would come up through the cloth. 1 = free. The same rule in GLSL and JS.
const HELD = 0.8, START = 0.78;
export const swellRoom = (x, y) => 1 - HELD * smooth(START, 1, from(x, y));
export const swellRoomGLSL = /* glsl */`
float swellRoom(vec2 p) { return 1.0 - ${HELD.toFixed(2)} * smoothstep(${START.toFixed(2)}, 1.0, length(p / vec2(${OPENING.x.toFixed(2)}, ${OPENING.y.toFixed(2)}))); }`;
