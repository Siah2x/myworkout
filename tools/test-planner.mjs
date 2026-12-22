// Generates plans for many combinations of answers and checks time, limits, gear and variety.
import { makePlan, minutesOf, planSteps, GOALS, FOCUS, LIMITS, EQUIP, GEARS, GROUPS, GUIDES, guide, guidePrefs, needs, alternatives } from '../docs/js/planner.js';
import { EX, EXERCISES } from '../docs/js/exercises.js';
import { suggest, floorFor, maxCut, bmi, ACTIVITY } from '../docs/js/body.js';
const subsets = a => a.reduce((s, x) => [...s, ...s.map(y => [...y, x])], [[]]);
const DAYS = [[3], [1, 4], [1, 3, 5], [1, 2, 4, 6], [1, 2, 3, 5, 6], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 7]];
const KIT = [[], ['kb'], ['band', 'rope'], Object.keys(EQUIP).filter(k => k !== 'db')];
let n = 0, made = 0, off = 0, worst = 0; const bad = new Map(), seen = new Set(), note = (k, v) => { if (!bad.has(k)) bad.set(k, []); if (bad.get(k).length < 4) bad.get(k).push(v); };
for (const goal in GOALS) for (const exp of [1, 2, 3]) for (const weekdays of DAYS) for (const mins of [10, 15, 20, 30, 45]) for (const avoid of subsets(Object.keys(LIMITS))) for (const db of [false, true]) for (const focus of [[], ['arms'], ['core', 'glutes'], ['cardio']]) {
  if (!process.argv.includes('--all') && (n * 7919) % 13 && ++n) continue; // a spread-out sample; --all runs every one
  const prefs = { exp, weekdays, mins, avoid, db, focus, ...(made % 5 ? { gear: KIT[made % 4] } : {}) }, p = makePlan({ goal, prefs, today: '2026-12-22', seed: n }); n++; made++;
  const tag = JSON.stringify({ goal, ...prefs });
  if (Object.keys(p.week).length !== weekdays.length) note('days', tag);
  for (const w of [...p.workouts, ...p.extras]) {
    const m = minutesOf(w), t = { 'x-quick': 10, 'x-quiet': 15, 'x-stretch': 10 }[w.id] ?? (/^(mob|rec)/.test(w.id) ? Math.min(25, mins) : mins), d = Math.abs(m - t);
    worst = Math.max(worst, d); if (d > Math.max(2.5, t * .15)) { off++; note('time', `${w.name} ${m.toFixed(1)} for ${t}: ${tag}`); }
    for (const b of w.blocks) { if (!b.items.length) note('empty block ' + b.name, tag); for (const i of b.items) {
      const x = EX[i.ex]; seen.add(i.ex);
      if (x.meta.no.some(a => avoid.includes(a))) note('limit broken', i.ex + tag);
      if (x.meta.gear.some(g => g === 'db' ? !db : !(prefs.gear ?? []).includes(g))) note('gear', i.ex + tag);
      if (x.meta.only || x.meta.skill && (exp < 3 || goal === 'gentle')) note('not for the daily plan', i.ex + tag);
      if (!!i.reps === !!i.secs) note('reps or secs', JSON.stringify(i));
    } const ids = b.items.map(i => i.ex); if (new Set(ids).size !== ids.length) note('repeat in block', ids + tag); }
  }
}
console.log(`${made} plans, worst time gap ${worst.toFixed(1)} min, ${off} workouts off by more than 15%`);
console.log('never used:', EXERCISES.filter(x => !seen.has(x.id) && !x.meta.only).map(x => x.id).join(', ') || 'none');
for (const x of EXERCISES) if (!alternatives(x.id, { exp: 2, avoid: [], db: false }).length) console.log('no alternative for', x.id);
// guided types, at every level and with every limit
let types = 0; const show = process.argv.includes('--guides');
if (new Set(GUIDES.map(g => g.id)).size !== GUIDES.length || new Set(GUIDES.map(g => g.name)).size !== GUIDES.length) note('guide twice', '');
for (const g of GUIDES) for (const exp of [1, 2, 3]) for (const avoid of subsets(Object.keys(LIMITS))) {
  const prefs = { exp, avoid, db: false, weekdays: [1], mins: 20, focus: [] }, P = guidePrefs(g.id, prefs), w = guide(g.id, prefs), m = minutesOf(w), tag = `${g.id} level ${exp} without ${avoid.join('+') || '-'}`, items = w.blocks.flatMap(b => b.items); types++;
  if (show && (!avoid.length || avoid.length === 4 || exp === 2 && avoid.length === 1)) console.log(tag, m.toFixed(0) + ' min', w.blocks.map(b => `${b.name} ${b.rounds}x[${b.items.map(i => i.ex + (i.was !== i.ex ? '<' + i.was : '') + ':' + (i.reps ?? i.secs + 's')).join(' ')}]`).join(' '));
  if (!GROUPS[g.group] || !needs(g) || [...(g.need ?? []), ...(g.nice ?? [])].some(k => !GEARS[k])) note('guide data', g.id);
  if (m < 4 || m > 45) note('guide length', `${tag} ${m.toFixed(1)}`);
  if (items.length < 4) note('guide too thin', tag);
  for (const i of items) { const x = EX[i.ex]; if (!x || !!i.reps === !!i.secs) { note('guide item', tag + JSON.stringify(i)); continue; } if (x.meta.no.some(a => avoid.includes(a))) note('guide breaks a limit', tag + i.ex); if (x.meta.gear.some(k => k === 'db' ? !P.db : !P.gear.includes(k))) note('guide needs other gear', tag + i.ex); if (x.meta.skill && exp < 3) note('skill move in a guide', tag + i.ex); }
  for (const b of w.blocks) if (new Set(b.items.map(i => i.ex)).size !== b.items.length) note('guide repeats', tag);
  for (const level of [.5, .9, 1.1, 2]) if (planSteps(w, level).some(s => s.rest != null ? !(s.rest > 0) : !(s.reps > 0 || s.secs > 0))) note('guide step', tag);
  if (!avoid.length) { const from = w.blocks.find(b => b.items.length > 1).items[0], to = alternatives(from.ex, P, items.map(i => i.ex))[0]; if (to && !guide(g.id, prefs, { [g.id]: { [from.was]: to.id } }).blocks.some(b => b.items.some(i => i.ex === to.id))) note('swap lost', tag); if (guide(g.id, prefs, { [g.id]: { [from.was]: 'gone' } }).blocks.length !== w.blocks.length) note('old swap breaks it', tag); }
}
console.log(`${GUIDES.length} guided types, ${types} versions`);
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
