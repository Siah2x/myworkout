// Generates plans for many combinations of answers and checks time, limits, gear and variety.
import { makePlan, minutesOf, GOALS, FOCUS, LIMITS, alternatives } from '../docs/js/planner.js';
import { EX, EXERCISES } from '../docs/js/exercises.js';
import { suggest, floorFor, maxCut, bmi, ACTIVITY } from '../docs/js/body.js';
const subsets = a => a.reduce((s, x) => [...s, ...s.map(y => [...y, x])], [[]]);
const DAYS = [[3], [1, 4], [1, 3, 5], [1, 2, 4, 6], [1, 2, 3, 5, 6], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 7]];
let n = 0, made = 0, off = 0, worst = 0; const bad = new Map(), seen = new Set(), note = (k, v) => { if (!bad.has(k)) bad.set(k, []); if (bad.get(k).length < 4) bad.get(k).push(v); };
for (const goal in GOALS) for (const exp of [1, 2, 3]) for (const weekdays of DAYS) for (const mins of [10, 15, 20, 30, 45]) for (const avoid of subsets(Object.keys(LIMITS))) for (const db of [false, true]) for (const focus of [[], ['arms'], ['core', 'glutes'], ['cardio']]) {
  if (!process.argv.includes('--all') && (n * 7919) % 13 && ++n) continue; // a spread-out sample; --all runs every one
  const prefs = { exp, weekdays, mins, avoid, db, focus }, p = makePlan({ goal, prefs, today: '2026-12-22', seed: n }); n++; made++;
  const tag = JSON.stringify({ goal, ...prefs });
  if (Object.keys(p.week).length !== weekdays.length) note('days', tag);
  for (const w of [...p.workouts, ...p.extras]) {
    const m = minutesOf(w), t = { 'x-quick': 10, 'x-quiet': 15, 'x-stretch': 10 }[w.id] ?? (/^(mob|rec)/.test(w.id) ? Math.min(25, mins) : mins), d = Math.abs(m - t);
    worst = Math.max(worst, d); if (d > Math.max(2.5, t * .15)) { off++; note('time', `${w.name} ${m.toFixed(1)} for ${t}: ${tag}`); }
    for (const b of w.blocks) { if (!b.items.length) note('empty block ' + b.name, tag); for (const i of b.items) {
      const x = EX[i.ex]; seen.add(i.ex);
      if (x.meta.no.some(a => avoid.includes(a))) note('limit broken', i.ex + tag);
      if (x.meta.db && !db) note('gear', i.ex + tag);
      if (!!i.reps === !!i.secs) note('reps or secs', JSON.stringify(i));
    } const ids = b.items.map(i => i.ex); if (new Set(ids).size !== ids.length) note('repeat in block', ids + tag); }
  }
}
console.log(`${made} plans, worst time gap ${worst.toFixed(1)} min, ${off} workouts off by more than 15%`);
console.log('never used:', EXERCISES.filter(x => !seen.has(x.id)).map(x => x.id).join(', ') || 'none');
for (const x of EXERCISES) if (!alternatives(x.id, { exp: 2, avoid: [], db: false }).length) console.log('no alternative for', x.id);
// calorie targets never go under the minimums
for (const sex of ['m', 'f', '']) for (let kg = 40; kg <= 180; kg += 5) for (const cm of [145, 160, 175, 195]) for (const age of [14, 18, 30, 60, 80]) for (const activity in ACTIVITY) {
  const s = suggest({ sex, kg, cm, age, activity }, 'fat');
  if (age < 18 && s.kcal < s.burn - 25) note('deficit under 18', [sex, kg, cm, age]);
  if (s.kcal < s.burn && s.kcal < floorFor(sex)) note('below floor', [sex, kg, cm, age, s.kcal]);
  if (s.weekly > .75 + 1e-6 && s.weekly > kg * .0071) note('too fast', [sex, kg, cm, s.weekly]);
  if (s.protein > 220) note('protein high', [kg, cm, s.protein]);
  // a deficit someone sets themselves stays inside the same limits
  const you = { sex, kg, cm, age, activity }, max = maxCut(you); if ((age < 18 || bmi(you) < 20) && max) note('deficit allowed', [sex, kg, cm, age]);
  if (maxCut({ ...you, pregnant: true })) note('deficit in pregnancy', [kg, cm]);
  if (max && s.burn - s.kcal > max) note('suggestion over the limit', [sex, kg, cm, age, activity, max]);
  for (const goal of ['fat', 'muscle', 'fit']) for (const cut of [0, 130, 250, 700, 5000]) {
    const o = suggest(you, goal, cut), got = o.burn - o.kcal;
    if (got !== Math.min(cut, max)) note('wrong deficit', [sex, kg, cm, age, goal, cut, got]);
    if (got > 0 && (o.kcal < floorFor(sex) || o.weekly > kg * .01 + 1e-6 || got > 1000)) note('own deficit too big', [sex, kg, cm, age, cut, o.kcal]);
    if (cut > got && got >= 0 && !o.notes.length) note('no reason given', [sex, kg, cm, age, cut]);
  }
}
for (const [k, v] of bad) console.log('PROBLEM', k, v);
process.exitCode = bad.size ? 1 : 0;
