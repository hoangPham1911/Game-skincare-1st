import { squeezing } from './squeezing.js';
import { infection } from './infection.js';
import { creams } from './creams.js';
import { needles } from './needles.js';
import { burns } from './burns.js';
import { medicine } from './medicine.js';
import { marks } from './marks.js';

// Every course a piece of skin (or the whole body) can go through. A new disease adds a file here, the engine stays as it is.
export const courses = { ...squeezing, ...infection, ...creams, ...needles, ...burns, ...medicine, ...marks };

// The same courses sorted by what sets them off.
export const startsOn = {};
for (const [rule, course] of Object.entries(courses)) for (const start of course.starts ?? []) (startsOn[start.on] ??= []).push({ rule, start });
