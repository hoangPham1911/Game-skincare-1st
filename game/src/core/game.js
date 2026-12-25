// Holds one case: every day that was simulated, which day is on screen, and the player's guess.
// Pure logic so it can be tested in Node without a browser.
export function createGame({ sim, bus, caseId, seed = 1 }) {
  let days, shown, diagnosis, finished, live, id = caseId;
  const latest = () => days[days.length - 1];
  const over = () => !!latest().flags.emergency || latest().flags.referred;
  const model = () => ({
    caseId: id, view: sim.viewOf(days[shown]), day: days[shown].day, lastDay: latest().day, firstDay: days[0].day,
    isLatest: shown === days.length - 1, over: over(), diagnosis, finished, started: days.length > 1,
    note: sim.patientNote(id, { seed }), seed, result: finished ? sim.score(days, diagnosis) : null,
  });
  const publish = (why) => bus.emit('model', { ...model(), why });
  const push = (s) => { days.push(s); shown = days.length - 1; };
  const api = {
    model,
    start(nextId = id, nextSeed = seed) { id = nextId; seed = nextSeed; days = [sim.createCase(id, { seed })]; shown = 0; diagnosis = null; finished = false; live = true; publish('start'); },
    // Treatment always continues from the latest day. Looking at an old day never rewrites it.
    act(action) {
      if (!live || finished || over() || shown !== days.length - 1) return false;
      days[days.length - 1] = sim.apply(latest(), action); publish('action'); return true;
    },
    advance(n = 1) {
      if (finished || over()) return 0;
      let i = 0; for (; i < n && !over(); i++) push(sim.nextDay(latest()));
      publish('day'); return i;
    },
    // Skips ahead, but keeps every skipped day so the timeline can still show it.
    toResult() {
      if (finished || over()) return 0;
      const more = sim.runToResult(latest()); for (const s of more) push(s);
      publish('result'); return more.length;
    },
    look(day) { const i = days.findIndex((s) => s.day === day); if (i >= 0) { shown = i; publish('look'); } },
    guess(conditionId) { if (days.length > 1 || finished) return false; diagnosis = conditionId; publish('guess'); return true; },
    finish() { if (!finished) { shown = days.length - 1; finished = true; publish('finish'); } },
    history: () => days,
  };
  bus.on('action', api.act); bus.on('day:next', () => api.advance(1)); bus.on('day:week', () => api.advance(7));
  bus.on('day:result', api.toResult); bus.on('day:view', ({ day }) => api.look(day));
  bus.on('diagnosis:set', ({ id: c }) => api.guess(c)); bus.on('case:finish', api.finish);
  bus.on('case:start', (o = {}) => api.start(o.caseId, o.seed));
  days = [sim.createCase(id, { seed })]; shown = 0; diagnosis = null; finished = false; live = true;
  return api;
}
