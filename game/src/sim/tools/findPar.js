// node src/sim/tools/findPar.js   Tries every plan on every patient and shows what the case numbers in rules/cases.js can be.
// The seeds 1, 2, 3 are the three patients; more seeds of the same patient show how much depends on luck.
import { cases } from '../rules/cases.js';
import { allPlans, nameOf, play } from './plans.js';

for (const theCase of cases) theCase.variants.forEach((v, i) => {
  const rows = [];
  for (const plan of allPlans()) rows.push({ plan, ...play(theCase.id, i + 1, plan), states: null });
  const healed = rows.filter((r) => r.day !== null), front = healed.filter((r) => !healed.some((o) => (o.cost < r.cost && o.day <= r.day) || (o.cost <= r.cost && o.day < r.day)));
  console.log(`\n${theCase.id} ${v.id}: ${rows.length} plans, ${healed.length} heal, ${rows.filter((r) => r.end !== 'settled').length} emergencies. Now budget ${v.budget}, par ${v.par}`);
  console.log('cheapest for the days they take:'); for (const r of front.sort((a, b) => a.cost - b.cost)) console.log(`  ${String(r.cost).padStart(8)} day ${String(r.day).padStart(3)}  ${nameOf(r.plan)}`);
  const stars = healed.filter((r) => r.cost <= v.budget && r.day <= v.par); console.log(`three stars possible with ${stars.length}:`); for (const r of stars) console.log(`  ${String(r.cost).padStart(8)} day ${String(r.day).padStart(3)}  ${nameOf(r.plan)}`);
  if (process.argv.includes('--all')) for (const r of rows.sort((a, b) => (a.day ?? 999) - (b.day ?? 999) || a.cost - b.cost).slice(0, 60)) console.log(`    ${String(r.cost).padStart(8)} day ${r.day} ${r.end} ${r.last}  ${nameOf(r.plan)}`);
});
