// When a patient cries out, and with which recording. Pure numbers, so Node can test it. The files are cut by tools/voices.py.
// Level 0: bears it. 1: a short sound of discomfort. 2: it really hurts.
export const TAKES = { minh: [5, 6], thao: [3, 3], khoa: [3, 3] };
export const LOUDNESS = [0.3, 0.85];
export const fileOf = (who, level, n) => `voice/${who}-${level}-${n}.ogg`;
export const cryFiles = Object.entries(TAKES).flatMap(([who, counts]) => counts.flatMap((count, i) => Array.from({ length: count }, (_, n) => fileOf(who, i + 1, n + 1))));

// Nobody makes the very same sound twice in a row.
export function createChooser(random = Math.random) {
  const last = {};
  return (who, level) => {
    const key = `${who}-${level}`, count = TAKES[who][level - 1]; let n = 1 + Math.floor(random() * (last[key] ? count - 1 : count));
    if (last[key] && n >= last[key]) n++; last[key] = n; return fileOf(who, level, n);
  };
}

// The warning comes shortly before the skin gives way, the loud cry just before blood.
export const painOfPress = ({ over, force }, { safe }) => (over > 0.32 ? 2 : force >= safe - 0.035 ? 1 : 0);
// The prick is felt at once. A full syringe stretches the tight skin of the nose.
export const painOfInjection = (pricked, dose) => (dose > 0.7 ? 2 : pricked ? 1 : 0);
export const painOfLaser = (energy) => (energy > 0.75 ? 2 : energy > 0.4 ? 1 : 0);
// Acid burns more the longer the brush keeps working.
export const painOfPeel = (id, seconds) => { const deep = id === 'peelDeep'; return seconds > (deep ? 3 : 8) ? 2 : seconds > (deep ? 0.8 : 3) ? 1 : 0; };
