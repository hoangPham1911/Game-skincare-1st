// Decisions of the interface that need no browser, so they can be tested in Node.

// What the calendar offers: new days, a way back from the past, the end of the case, or a closed case.
export function calendarMode(m) {
  if (m.finished) return 'closed';
  if (!m.isLatest) return 'past';
  return m.over ? 'over' : 'live';
}
export const canTreat = (m) => calendarMode(m) === 'live';
export const canGuess = (m) => !m.started && !m.finished;
export const canFinish = (m) => !m.finished && (m.over || m.lastDay > m.firstDay);
export const offersFinish = (m) => calendarMode(m) === 'live' && m.started && !!m.view.flags.stable;

// Spacing of the marks on the ruler, so a few days and several hundred days both stay readable.
const MARKS = [1, 7, 28, 84, 168], LABELS = [1, 2, 7, 14, 28, 56, 84, 168], WIDEST = 336;
export const SHORTEST_RULER = 14;
export function rulerScale(lastDay, width) {
  const span = Math.max(SHORTEST_RULER, lastDay), px = width / span;
  const mark = MARKS.find((s) => s * px >= 4) ?? WIDEST;
  return { span, px, mark, label: LABELS.find((s) => s * px >= 30 && s % mark === 0) ?? WIDEST };
}
export const dayAt = (x, width, lastDay) => Math.min(lastDay, Math.max(0, Math.round((x / width) * rulerScale(lastDay, width).span)));

// How an item is used decides what picking it does.
export function useOf(product) {
  if (product.id === 'led') return 'light';
  return { oral: 'give', refer: 'refer' }[product.group] ?? 'skin';
}
// The seed also decides who sits down, so a few seeds are tried until it is somebody else.
export function nextPatient(sim, m, random = Math.random) {
  const at = sim.cases.findIndex((c) => c.id === m.caseId), caseId = sim.cases[(at + 1) % sim.cases.length].id;
  let seed;
  for (let i = 0; i < 20; i++) { seed = 1 + Math.floor(random() * 1e9); if (sim.patientNote(caseId, { seed }).nameKey !== m.note.nameKey) break; }
  return { caseId, seed };
}
