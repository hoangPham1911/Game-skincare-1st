// Keeps the picture smooth on slow graphics chips: draws a little less sharp while frames come late, and tries the sharper size again later.
// Pure logic, fed with the time between frames. The graphics time only tells whether drawing smaller would help at all.
export const STEPS = [1, 0.86, 0.74, 0.64];
const LATE = 25, PAUSE = 250, WINDOW = 60, TOO_MANY = 0.12, HEAVY = 8; // ms, ms, frames, share of late frames, ms

export function createPacer() {
  let step = 0, count = 0, late = 0, calm = 0, wait = 15, tried = false;
  return {
    get scale() { return STEPS[step]; },
    // Returns true when the size has to change. gap and gpu in milliseconds, gpu null when it cannot be measured.
    feed(gap, gpu) {
      if (gap > PAUSE) return false; // the window was hidden, or something was loading
      calm += gap / 1000; count++; if (gap > LATE) late++; if (count < WINDOW) return false;
      const share = late / count; count = late = 0;
      if (share > TOO_MANY) {
        calm = 0; if (tried) { wait = Math.min(600, wait * 4); tried = false; }
        if (step < STEPS.length - 1 && !(gpu < HEAVY)) { step++; return true; } return false;
      }
      if (tried && calm > 10) { tried = false; wait = 15; }
      if (step > 0 && calm > wait) { step--; calm = 0; tried = true; return true; }
      return false;
    },
    reset() { step = count = late = calm = 0; wait = 15; tried = false; },
  };
}
