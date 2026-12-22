// Builds a week of workouts from the time, level, gear and limits given: rules plus a seeded shuffle.
import { EXERCISES, EX } from './exercises.js';
import { cycle, repsPerCycle, secsForReps } from './rig.js';
import { monday, addDays, weekday, daysBetween, dayStr } from './dates.js';

export const GOALS = {
  fat: { name: 'Lose fat', hint: 'Strength plus heart-rate days' }, muscle: { name: 'Build muscle', hint: 'More sets, slower reps' },
  fit: { name: 'Get fitter', hint: 'A bit of everything' }, gentle: { name: 'Move more, gently', hint: 'Low-impact and mobility' },
};
export const LEVELS = { 1: { name: 'New or coming back', hint: 'Easier versions, longer rests' }, 2: { name: 'I train sometimes', hint: 'Classic versions' }, 3: { name: 'I train a lot', hint: 'Hard versions, short rests' } };
export const FOCUS = { arms: 'Arms', chest: 'Chest', back: 'Back', core: 'Core', legs: 'Legs', glutes: 'Glutes', cardio: 'Stamina' };
export const LIMITS = { jump: 'No jumping', knees: 'Sore knees', wrists: 'Sore wrists', back: 'Sore back' };

const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const SPLIT = {
  fat: [['full'], ['full', 'full'], ['full', 'hiit', 'full'], ['upper', 'hiit', 'lower', 'full'], ['upper', 'hiit', 'lower', 'full', 'hiit'], ['upper', 'hiit', 'lower', 'upper', 'hiit', 'full']],
  muscle: [['full'], ['upper', 'lower'], ['upper', 'lower', 'full'], ['upper', 'lower', 'upper', 'lower'], ['upper', 'lower', 'core', 'upper', 'full'], ['upper', 'lower', 'hiit', 'upper', 'lower', 'full']],
  fit: [['full'], ['full', 'hiit'], ['full', 'hiit', 'core'], ['upper', 'hiit', 'lower', 'core'], ['upper', 'hiit', 'lower', 'core', 'full'], ['upper', 'hiit', 'lower', 'core', 'hiit', 'full']],
  gentle: [['full'], ['full', 'mobility'], ['full', 'mobility', 'easy'], ['full', 'mobility', 'easy', 'core'], ['full', 'mobility', 'easy', 'core', 'mobility'], ['upper', 'mobility', 'easy', 'lower', 'mobility', 'core']],
};
// movement patterns per kind of day; "a|b" means either
const SLOTS = {
  upper: ['push', 'pull|back', 'shoulder', 'triceps', 'biceps|coreplank', 'push', 'coreflex'],
  lower: ['squat', 'hinge', 'lunge', 'glute|hinge', 'coreflex', 'calf|squat', 'coreplank'],
  full: ['squat', 'push', 'hinge|glute', 'pull|back', 'lunge', 'coreflex|coreplank', 'triceps|shoulder'],
  core: ['coreplank', 'coreflex', 'back', 'coreflex', 'hinge|glute', 'full|coreplank', 'coreflex'],
  hiit: ['cardio', 'squat', 'cardio', 'full|coreplank', 'cardio', 'lunge', 'coreflex'],
  easy: ['cardiolow', 'squat', 'cardiolow', 'hinge', 'cardiolow', 'coreflex', 'push'],
  mobility: ['hinge', 'back', 'stretch', 'coreflex', 'stretch', 'stretch', 'stretch'],
};
const NAMES = {
  upper: ['Arms & chest', 'Arms & shoulders', 'Upper body'], lower: ['Legs & glutes', 'Legs & balance'], full: ['Full body', 'Full body 2', 'Full body 3'],
  core: ['Core & back', 'Core'], hiit: ['Heart-rate intervals', 'Intervals 2', 'Intervals 3'], easy: ['Quiet cardio', 'Quiet cardio 2'], mobility: ['Mobility & stretch', 'Mobility 2'], recovery: ['Easy recovery'],
};
const FALLBACK = {
  push: 'shoulder triceps coreplank', shoulder: 'push triceps back', triceps: 'push shoulder coreplank', biceps: 'pull triceps push', pull: 'back hinge', back: 'hinge coreflex',
  squat: 'lunge hinge', lunge: 'squat hinge', hinge: 'glute squat', glute: 'hinge squat', calf: 'squat', coreflex: 'coreplank back', coreplank: 'coreflex back', cardio: 'cardiolow full', cardiolow: 'cardio squat', full: 'cardiolow squat', stretch: 'warm', warm: 'stretch',
};
const round5 = v => Math.max(10, Math.round(v / 5) * 5);

/** Limits and gear are never relaxed. */
export const allowed = (x, prefs) => (prefs.db || !x.meta.db) && !x.meta.no.some(n => prefs.avoid.includes(n));

function picker(prefs, goal, rand) {
  const used = new Map(), cap = goal === 'gentle' ? 1 : prefs.exp;
  const pool = EXERCISES.filter(x => allowed(x, prefs)), jitter = Object.fromEntries(pool.map(x => [x.id, rand()]));
  return (slot, taken, timed, top = cap) => {
    const pats = slot.split('|');
    const tryPats = (list, lv) => {
      const c = pool.filter(x => list.includes(x.meta.pat) && !taken.has(x.id) && x.meta.lv <= lv && !(timed && x.meta.db));
      if (!c.length) return null;
      const score = x => -Math.abs(x.meta.lv - top) * 1.3 - (used.get(x.id) ?? 0) * 1.6 + jitter[x.id] * 1.5
        + (x.meta.area.some(a => prefs.focus.includes(a)) ? 1 : 0) + (x.meta.db ? 1.2 : 0);
      return c.reduce((a, b) => score(b) > score(a) ? b : a);
    };
    const more = pats.flatMap(p => (FALLBACK[p] ?? '').split(' ')).filter(Boolean);
    const x = tryPats(pats, top) ?? tryPats(more, cap) ?? tryPats([...pats, ...more], 3) ?? pool.find(x => !taken.has(x.id) && !(timed && x.meta.db));
    if (x) { taken.add(x.id); used.set(x.id, (used.get(x.id) ?? 0) + 1); }
    return x;
  };
}

/** One exercise with its reps or seconds for this level. */
export function item(x, exp, secs = 0) {
  if (secs) return { ex: x.id, secs };
  const f = [0, .75, 1, 1.2][exp] * (1 + Math.max(0, exp - x.meta.lv) * .15);
  if (x.kind === 'time' || x.meta.pat === 'stretch') return { ex: x.id, secs: round5(x.meta.amt * f) };
  const per = Math.max(1, repsPerCycle(x)), evenUp = ['splitsquat', 'singlebridge'].includes(x.id) ? 2 : per;
  return { ex: x.id, reps: Math.max(evenUp * 2, Math.round(x.meta.amt * f / evenUp) * evenUp) };
}

const lowList = w => { const seen = []; for (const b of w.blocks) if (!UNSCALED.has(b.name)) for (const i of b.items) if (!seen.includes(i.ex)) seen.push(i.ex); return seen; };
export const describe = w => { const s = lowList(w).slice(0, 3).map(id => EX[id].name.toLowerCase()).join(', '); return s.charAt(0).toUpperCase() + s.slice(1); };

function build(type, id, name, prefs, goal, pick) {
  const calm = type === 'mobility' || type === 'recovery', { exp } = prefs, mins = calm ? Math.min(prefs.mins, 25) : prefs.mins, e = goal === 'gentle' ? 1 : exp, taken = new Set(), short = mins <= 12;
  const warmPats = calm ? ['cardiolow'] : ['cardiolow|cardio', 'warm', 'cardiolow|cardio'];
  const w = { id, type, name, blocks: [] };
  const warm = warmPats.slice(0, short ? 2 : 3).map(p => pick(p, taken, true, 1)).filter(Boolean);
  w.blocks.push({ name: 'Warm-up', rounds: 1, rest: 5, items: warm.map(x => ({ ex: x.id, secs: 30 })) });

  const timed = type === 'hiit' || type === 'easy';
  const secs = timed ? (type === 'easy' ? 40 : [0, 30, 40, 45][e]) : 0;
  const pool = SLOTS[type === 'recovery' ? 'mobility' : type].map(s => pick(s, taken, timed)).filter(Boolean);
  const main = { name: { hiit: 'Intervals', easy: 'Steady round', mobility: 'Mobility', recovery: 'Mobility' }[type] ?? 'Main circuit', rounds: 3,
    rest: timed ? [0, 30, 20, 15][e] : calm ? 10 : [0, 25, 20, 15][e] + (goal === 'muscle' ? 5 : 0), roundRest: calm ? 20 : timed ? 45 : [0, 75, 60, 45][e], items: [] };
  w.blocks.push(main);

  const f = prefs.focus.find(a => a !== 'cardio');
  if (!short && !timed && !calm && f && mins >= 20) {
    const pats = { arms: ['triceps', 'biceps|shoulder'], chest: ['push', 'triceps'], back: ['back|pull', 'back'], core: ['coreflex', 'coreplank'], legs: ['squat', 'lunge'], glutes: ['glute', 'hinge'] }[f];
    const fin = pats.map(p => pick(p, taken, false)).filter(Boolean);
    if (fin.length) w.blocks.push({ name: `${FOCUS[f]} finisher`, rounds: 1, rest: 15, items: fin.map(x => item(x, e)) });
  }
  const cool = ['stretch', 'stretch'].slice(0, short ? 1 : 2).map(p => pick(p, taken, false)).filter(Boolean);
  if (!calm || cool.length) w.blocks.push({ name: 'Cool-down', rounds: 1, rest: 5, items: cool.map(x => ({ ex: x.id, secs: calm ? 40 : 30 })) });

  // keep the circuit size closest to the time asked for, preferring about 3 rounds of 5
  let best = null;
  for (let n = 3; n <= pool.length; n++) for (let r = 1; r <= 6; r++) {
    main.items = pool.slice(0, n).map(x => item(x, e, secs)); main.rounds = r;
    const m = minutesOf(w), cost = Math.abs(m - mins) + Math.abs(r - 3) * .5 + Math.abs(n - 5) * .3;
    if (!best || cost < best.cost) best = { cost, n, r };
  }
  main.items = pool.slice(0, best.n).map(x => item(x, e, secs)); main.rounds = best.r;
  if (best.r === 1) delete main.roundRest;
  w.focus = describe(w);
  return w;
}

/** Orders the days so similar ones aren't back to back. */
function arrange(types, days) {
  let best = null;
  const cost = o => { let c = 0; for (let i = 1; i < o.length; i++) { if (days[i] - days[i - 1] > 1) continue; if (o[i] === o[i - 1]) c += 5; if (o[i] === 'full' && o[i - 1] !== 'mobility' || o[i - 1] === 'full' && o[i] !== 'mobility') c += .4; } o.forEach((t, i) => c += Math.abs(types.indexOf(t) - i) * .02); return c; };
  const go = (left, out) => { if (!left.length) { const c = cost(out); if (!best || c < best.c) best = { c, o: out }; return; } const seen = new Set(); left.forEach((t, i) => { if (seen.has(t)) return; seen.add(t); go([...left.slice(0, i), ...left.slice(i + 1)], [...out, t]); }); };
  go(types, []);
  return best.o;
}

/** Short guided workouts for swaps, rest days and people without a plan. */
export function makeExtras({ goal, prefs, seed = Math.floor(Math.random() * 1e9) }) {
  const extra = (t, id, name, mins) => build(t, id, name, { ...prefs, mins, focus: [] }, goal, picker(prefs, goal, rng(seed + mins)));
  return [extra('full', 'x-quick', 'Quick 10 minutes', 10), extra('easy', 'x-quiet', 'Quiet cardio, no jumping', 15), extra('mobility', 'x-stretch', 'Stretch & unwind', 10)];
}

export function makePlan({ goal, prefs, today = dayStr(), seed = Math.floor(Math.random() * 1e9) }) {
  const days = [...new Set(prefs.weekdays)].sort((a, b) => a - b), n = Math.max(1, days.length), rand = rng(seed), why = [];
  let types = [...SPLIT[goal][Math.min(6, n) - 1]];
  // lean towards the focus
  const want = [];
  if (prefs.focus.some(f => ['arms', 'chest', 'back'].includes(f))) want.push('upper');
  if (prefs.focus.some(f => ['legs', 'glutes'].includes(f))) want.push('lower');
  if (prefs.focus.includes('cardio')) want.push(goal === 'gentle' ? 'easy' : 'hiit');
  for (const t of want) {
    const need = n >= 4 ? 2 : 1;
    while (types.filter(x => x === t).length < need) {
      const i = types.findIndex((x, k) => !want.includes(x) && (types.indexOf(x) !== k || ['core', 'full'].includes(x) && n >= 3));
      if (i < 0) break;
      types[i] = t;
    }
  }
  types = arrange(types, days);
  if (n === 7) types.push('recovery');

  const pick = picker(prefs, goal, rand), count = {}, week = {};
  const workouts = types.map((t, i) => {
    const k = count[t] = (count[t] ?? 0) + 1, id = `${t}${k}-${seed.toString(36)}`;
    week[days[i]] = id;
    return build(t, id, NAMES[t][k - 1] ?? `${NAMES[t][0]} ${k}`, prefs, goal, pick);
  });
  const extras = makeExtras({ goal, prefs, seed });

  const c = t => types.filter(x => x === t).length, days2 = k => `${k} ${k === 1 ? 'day' : 'days'}`;
  why.push(`${n} ${n === 1 ? 'workout' : 'workouts'} a week of about ${prefs.mins} minutes, ${n < 7 ? `and ${days2(7 - n)} to rest` : 'one of them an easy recovery day'}.`);
  if (goal === 'fat') why.push('Strength work keeps your muscle while you lose fat, and the intervals raise your heart rate.');
  if (goal === 'muscle') why.push('Slow lowering and a little more rest, because effort per set is what builds muscle.');
  if (goal === 'fit') why.push('Strength, stamina and core are spread across the week.');
  if (goal === 'gentle') why.push('Low-impact moves, with mobility in between.');
  if (c('upper') >= 2) why.push('Arms and upper body come up twice, on days that aren’t back to back where possible.');
  if (c('lower') >= 2) why.push('Legs and glutes come up twice.');
  if (prefs.focus.length) why.push(`Extra ${prefs.focus.map(f => FOCUS[f].toLowerCase()).join(' and ')} work, as you asked.`);
  if (prefs.avoid.length) why.push(`Left out moves that don’t suit: ${prefs.avoid.map(a => LIMITS[a].toLowerCase()).join(', ')}.`);
  if (prefs.db) why.push('Dumbbells are used where they help; filled bottles work too.');
  why.push('Three weeks build up a little, then one is easier. Your “too easy” or “too hard” after each workout adjusts it too.');
  const start = weekday(today) <= 3 ? monday(today) : addDays(monday(today), 7);
  return { seed, made: today, start, week, workouts, extras, why, prefs: structuredClone(prefs), goal };
}

// the 4-week cycle
const PHASE = [{ m: 1, t: 'Week 1 of 4: find your pace' }, { m: 1.05, t: 'Week 2 of 4: +5%' }, { m: 1.1, t: 'Week 3 of 4: +10%' }, { m: .9, t: 'Week 4 of 4: easier week' }];
export const weekIndex = (plan, day) => Math.max(0, Math.floor(daysBetween(plan.start, day) / 7));
export const phaseOf = (plan, day) => ({ ...PHASE[weekIndex(plan, day) % 4], n: weekIndex(plan, day) + 1 });

// workout -> steps
export const UNSCALED = new Set(['Warm-up', 'Cool-down']);
/** Flattens a workout into exercise and rest steps, scaled by level. */
export function planSteps(w, level = 1, prep = 10) {
  const out = [{ rest: prep, label: 'Get ready' }]; let number = 0;
  w.blocks.forEach((b, bi) => {
    const k = UNSCALED.has(b.name) ? 1 : level;
    for (let r = 1; r <= b.rounds; r++) b.items.forEach((it, ii) => {
      number++;
      const per = it.reps ? repsPerCycle(EX[it.ex]) : 1;
      const reps = it.reps ? Math.max(per, Math.round(it.reps * k / per) * per) : 0, secs = it.secs ? Math.max(10, Math.round(it.secs * k / 5) * 5) : 0;
      out.push({ ex: it.ex, reps, secs, block: b.name, round: r, rounds: b.rounds, number });
      const lastItem = ii === b.items.length - 1, lastRound = r === b.rounds;
      if (lastItem && lastRound && bi === w.blocks.length - 1) return;
      if (lastItem && lastRound) out.push({ rest: Math.max(b.rest, 15), label: 'Rest' });
      else if (lastItem) out.push({ rest: b.roundRest || b.rest, label: `Round ${r} of ${b.rounds} done` });
      else if (b.rest > 0) out.push({ rest: b.rest, label: 'Rest' });
    });
  });
  return out;
}
export const tempoOf = (id, over = {}) => ({ ...EX[id].tempo, ...(over[id] ?? {}) });
export const stepSecs = (s, over) => s.rest != null ? s.rest : s.secs || secsForReps(EX[s.ex], s.reps, tempoOf(s.ex, over));
export const minutesOf = (w, level = 1, prep = 10, over) => planSteps(w, level, prep).reduce((a, s) => a + stepSecs(s, over), 0) / 60;
export const targetText = (s, spoken) => s.secs ? (spoken ? `${s.secs} seconds` : `${s.secs} s`) : `${s.reps} reps`;
export const paceOf = (id, tempo) => Math.round(60 / cycle(EX[id], tempo) * repsPerCycle(EX[id]));

/** Replacements for an exercise, best match first. */
export function alternatives(id, prefs, taken = []) {
  const m = EX[id].meta, near = [m.pat, ...(FALLBACK[m.pat] ?? '').split(' ')];
  return EXERCISES.filter(x => x.id !== id && !taken.includes(x.id) && allowed(x, prefs) && near.includes(x.meta.pat)).sort((a, b) => near.indexOf(a.meta.pat) - near.indexOf(b.meta.pat) || Math.abs(a.meta.lv - prefs.exp) - Math.abs(b.meta.lv - prefs.exp));
}
