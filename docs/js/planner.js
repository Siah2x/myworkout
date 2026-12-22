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
// Equipment people can say they have. db is kept apart in prefs for older saves.
export const EQUIP = { db: 'Dumbbells', kb: 'Kettlebell', band: 'Resistance band', pull: 'Pull-up bar', box: 'Bench or sturdy box', rope: 'Jump rope' };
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

export const has = (g, prefs) => g === 'db' ? prefs.db : (prefs.gear ?? []).includes(g);
/** Limits and gear are never relaxed. */
export const allowed = (x, prefs) => x.meta.gear.every(g => has(g, prefs)) && !x.meta.no.some(n => prefs.avoid.includes(n));
/** Moves for the daily plan. Heavy lifts, machines and the like never come up, skill moves only at the hardest level, seated ones only for beginners. */
const daily = (x, prefs, exp) => !x.meta.only && !(x.meta.skill && exp < 3) && !(x.meta.easy && exp > 1) && allowed(x, prefs);

function picker(prefs, goal, rand) {
  const used = new Map(), cap = goal === 'gentle' ? 1 : prefs.exp;
  const pool = EXERCISES.filter(x => daily(x, prefs, cap)), jitter = Object.fromEntries(pool.map(x => [x.id, rand()]));
  const held = x => x.meta.gear.length && !x.meta.pat.startsWith('cardio'); // no picking up weights in short intervals
  return (slot, taken, timed, top = cap, light = timed) => { // light = no skill moves
    const pats = slot.split('|');
    const tryPats = (list, lv) => {
      const c = pool.filter(x => list.includes(x.meta.pat) && !taken.has(x.id) && x.meta.lv <= lv && !(timed && held(x)) && !(light && x.meta.skill));
      if (!c.length) return null;
      const score = x => -Math.abs(x.meta.lv - top) * 1.3 - (used.get(x.id) ?? 0) * 1.6 + jitter[x.id] * 1.5
        + (x.meta.area.some(a => prefs.focus.includes(a)) ? 1 : 0) + (x.meta.gear.length ? 1.2 : 0);
      return c.reduce((a, b) => score(b) > score(a) ? b : a);
    };
    const more = pats.flatMap(p => (FALLBACK[p] ?? '').split(' ')).filter(Boolean);
    const x = tryPats(pats, top) ?? tryPats(more, cap) ?? tryPats([...pats, ...more], 3) ?? pool.find(x => !taken.has(x.id) && !(timed && held(x)));
    if (x) { taken.add(x.id); used.set(x.id, (used.get(x.id) ?? 0) + 1); }
    return x;
  };
}

/** One exercise with its reps or seconds for this level. */
export function item(x, exp, secs = 0) {
  if (secs) return { ex: x.id, secs };
  const f = [0, .75, 1, 1.2][exp] * (1 + Math.max(0, exp - x.meta.lv) * .15);
  if (x.kind === 'time' || x.meta.pat === 'stretch') return { ex: x.id, secs: round5(x.meta.amt * f) };
  const per = Math.max(1, repsPerCycle(x)), evenUp = x.sides ? 2 : per;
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
  const pool = SLOTS[type === 'recovery' ? 'mobility' : type].map(s => pick(s, taken, timed, undefined, timed || calm || short)).filter(Boolean);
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
  for (let n = 3; n <= pool.length; n++) for (let r = 1; r <= 7; r++) {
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
  const gear = (prefs.gear ?? []).filter(g => EQUIP[g]); if (gear.length) why.push(`Uses what you have: ${gear.map(g => EQUIP[g].toLowerCase()).join(', ')}.`);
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
    // fixed: the clock stays as it is, and a harder level adds rounds
    const k = UNSCALED.has(b.name) || b.fixed ? 1 : level, rounds = b.fixed ? Math.max(1, Math.round(b.rounds * level)) : b.rounds;
    for (let r = 1; r <= rounds; r++) b.items.forEach((it, ii) => {
      number++;
      const per = it.reps ? repsPerCycle(EX[it.ex]) : 1;
      const reps = it.reps ? Math.max(per, Math.round(it.reps * k / per) * per) : 0, secs = it.secs ? k === 1 ? it.secs : Math.max(10, Math.round(it.secs * k / 5) * 5) : 0;
      out.push({ ex: it.ex, reps, secs, block: b.name, round: r, rounds, number });
      const lastItem = ii === b.items.length - 1, lastRound = r === rounds;
      if (lastItem && lastRound && bi === w.blocks.length - 1) return;
      const rest = !lastItem ? b.rest : lastRound ? b.after ?? Math.max(b.rest, 15) : b.roundRest || b.rest;
      if (rest > 0) out.push({ rest, label: lastItem && !lastRound ? `Round ${r} of ${rounds} done` : 'Rest' });
    });
  });
  return out;
}
export const tempoOf = (id, over = {}) => ({ ...EX[id].tempo, ...(over[id] ?? {}) });
export const stepSecs = (s, over) => s.rest != null ? s.rest : s.secs || secsForReps(EX[s.ex], s.reps, tempoOf(s.ex, over));
export const minutesOf = (w, level = 1, prep = 10, over) => planSteps(w, level, prep).reduce((a, s) => a + stepSecs(s, over), 0) / 60;
export const targetText = (s, spoken) => s.secs ? (spoken ? `${s.secs} seconds` : `${s.secs} s`) : `${s.reps} reps`;
export const paceOf = (id, tempo) => Math.round(60 / cycle(EX[id], tempo) * repsPerCycle(EX[id]));

/** Replacements for an exercise, best match first. Lifts and class moves are only offered in place of others like them. */
export function alternatives(id, prefs, taken = []) {
  const m = EX[id].meta, near = [m.pat, ...(FALLBACK[m.pat] ?? '').split(' ')], cost = x => near.indexOf(x.meta.pat) * 3 + Math.abs(x.meta.lv - prefs.exp) + (x.meta.only !== m.only ? .5 : 0) + (x.meta.gear[0] !== m.gear[0] ? .4 : 0);
  return EXERCISES.filter(x => x.id !== id && !taken.includes(x.id) && allowed(x, prefs) && near.includes(x.meta.pat) && (!x.meta.only || m.only) && !(x.meta.skill && prefs.exp < 3)).sort((a, b) => cost(a) - cost(b));
}

// Guided workout types
export const GEARS = { ...EQUIP, bb: 'Barbell and rack', bench: 'Bench', machine: 'Gym machines', cable: 'Cable machine', road: 'Outside or a treadmill', chair: 'Chair', mat: 'Mat', wall: 'Wall' };
export const GROUPS = {
  heart: { name: 'Get your heart going', hint: 'Tabata, boxing, low impact, jump rope', fig: 'jab' }, strength: { name: 'Strength by equipment', hint: 'Kettlebell, band, dumbbells, bar, gym', fig: 'kbswing' },
  core: { name: 'Core and control', hint: 'Pilates-style, barre-style, abs', fig: 'hundred' }, calm: { name: 'Yoga and stretching', hint: 'Yoga flow, mobility, back, desk break', fig: 'downdog' },
};
// fig = the picture in the list, when the first move isn't the best one. need = equipment; nice = things around the house that help. by(e) gives the blocks for a level from 1 to 3:
// [name, rounds, rest, rest between rounds, moves, options]. A move is an id, or id=seconds. a/b/c picks by level. a?z is a with z for people it doesn't suit.
// Options: secs = seconds for every move, fixed = the clock is part of the workout, so the level adds rounds instead, after = rest after the block.
const TABATA = { secs: 20, fixed: true, after: 60 }, ROUND = { secs: 36, fixed: true, after: 60 }, HOLD = { secs: 40 };
const WARM = ['Warm-up', 1, 5, 0, 'march=30 armcircles=30 stepjack=30'], COOL = ['Cool-down', 1, 5, 0, 'fold=30 child=30'];
export const GUIDES = [
  { id: 'g-tabata', fig: 'highknees', group: 'heart', name: 'Tabata', hint: '20 seconds on, 10 off, eight times per part', by: e => [WARM, ['Part 1', 4, 10, 10, 'halfsquat/squat/squatjump march/highknees/tuckjump', TABATA], ['Part 2', 4, 10, 10, 'stepjack/climber/climber punches/jacks/burpee', TABATA], ...e > 1 ? [['Part 3', 4, 10, 10, 'revlunge/revlunge/jumplunge plank/taps/updown', TABATA]] : [], COOL] },
  { id: 'g-boxing', group: 'heart', name: 'Boxing rounds', hint: 'Shadow boxing, 3 minutes on and 1 off', by: e => [['Warm-up', 1, 5, 0, 'march=30 armcircles=30 slip=30'], ['Rounds', e + 2, 0, 60, 'jab slip punches uppercut hook', ROUND], ['Cool-down', 1, 5, 0, 'openchest=30 sidebend=30 reach=30']] },
  { id: 'g-kick', fig: 'frontkick', group: 'heart', name: 'Kickboxing cardio', hint: 'Punches, knees and kicks', by: e => [['Warm-up', 1, 5, 0, 'march=30 legswing=30 punches=30'], ['Rounds', e + 2, 10, 45, 'punches kneestrike jab frontkick slip', { secs: [0, 30, 40, 45][e] }], ['Cool-down', 1, 5, 0, 'quadstretch=40?hamstretch lowlunge=40?hamstretch openchest=30']] },
  { id: 'g-low', group: 'heart', name: 'Low impact cardio', hint: 'No jumping and quiet for neighbors', by: e => [['Warm-up', 1, 5, 0, 'march=40 armcircles=30'], ['Steady round', e + 1, 15, 45, 'stepjack halfsquat/sumosquat/sumosquat punches revlunge march bridge', { secs: 40 }], COOL] },
  { id: 'g-rope', group: 'heart', name: 'Jump rope intervals', hint: 'Short bursts with core moves between', need: ['rope'], by: e => [['Warm-up', 1, 5, 0, 'march=30 calf armcircles=30'], ['Intervals', e + 3, 15, 30, 'rope deadbug/plank/bicycle', { secs: [0, 30, 45, 60][e] }], ['Cool-down', 1, 5, 0, 'calfstretch=40 quadstretch=40?hamstretch']] },
  { id: 'g-runwalk', fig: 'run', group: 'heart', name: 'Run and walk intervals', hint: 'A voice tells you when to change', need: ['road'], by: e => [['Warm-up', 1, 0, 0, 'walk=180'], ['Intervals', [0, 6, 7, 8][e], 0, 0, `run=${[0, 60, 90, 120][e]}?march walk=${[0, 90, 60, 60][e]}`, { fixed: true, after: 0 }], ['Cool-down', 1, 5, 0, 'walk=120 calfstretch=40 quadstretch=40?hamstretch']] },

  { id: 'g-body', fig: 'pushup', group: 'strength', name: 'Bodyweight strength', hint: 'Push, squat and brace', by: e => [WARM, ['Main circuit', e + 1, 20, 60, 'halfsquat/squat/splitsquat kneepushup/pushup/diamond bridge/singlebridge/singlebridge superman/birddog/swimmers wallpushup/dips/pike deadbug/plank/hollow'], COOL] },
  { id: 'g-kb', group: 'strength', name: 'Kettlebell workout', hint: 'Swings, squats, rows and presses', need: ['kb'], by: e => [['Warm-up', 1, 5, 0, 'march=30 hinge armcircles=30'], ['Main circuit', e + 1, 25, 60, 'kbdead/kbswing/kbswing kbgoblet kbrow kbpress/kbpress/kbsnatch?superman bridge/deadbug/plank'], ['Cool-down', 1, 5, 0, 'child=30?kneehug lowlunge=40?hamstretch']] },
  { id: 'g-db', fig: 'dbpress', group: 'strength', name: 'Dumbbell full body', hint: 'One or two dumbbells, or filled bottles', need: ['db'], by: e => [WARM, ['Main circuit', e + 1, 25, 60, 'goblet dbfloor dbrow dbrdl dbpress/dbpress/dbthruster dbcurl'], COOL] },
  { id: 'g-band', fig: 'bandrow', group: 'strength', name: 'Resistance band workout', hint: 'Whole body with one band', need: ['band'], by: e => [['Warm-up', 1, 5, 0, 'march=30 openchest=30'], ['Main circuit', e + 1, 20, 60, 'bandsquat bandrow bandpress bandwalk bandcurl bandpull'], ['Cool-down', 1, 5, 0, 'openchest=30 fold=30']] },
  { id: 'g-bar', group: 'strength', name: 'Pull-up bar workout', hint: 'Hangs, rows and pull-ups', need: ['pull'], by: e => [['Warm-up', 1, 5, 0, 'armcircles=30 jacks=30?punches openchest=30'], ['Main circuit', e + 1, 40, 75, 'deadhang/chinup/pullup kneepushup/pushup/diamond invrow deadbug/hangraise/hangraise'], ['Cool-down', 1, 5, 0, 'child=40?kneehug openchest=30']] },
  { id: 'g-bb', fig: 'deadlift', group: 'strength', name: 'Barbell basics', hint: 'Squat, press, pull. Start with an empty bar', need: ['bb', 'bench'], by: e => [['Warm-up', 1, 5, 0, 'march=40 hinge halfsquat'], ['Squat', e + 1, 75, 75, 'bbsquat'], ['Press', e + 1, 75, 75, 'bench'], ['Pull', e + 1, 75, 75, 'bbrow/rdl/deadlift'], ['Cool-down', 1, 5, 0, 'lowlunge=40?hamstretch openchest=30']] },
  { id: 'g-gym', group: 'strength', name: 'Gym machines', hint: 'A simple full-body round', need: ['machine', 'cable'], by: e => [['Warm-up', 1, 5, 0, 'gymbike=180'], ['Main circuit', Math.min(3, e + 1), 45, 60, 'legpress chestpress pulldown legcurl shoulderpress cablerow'], ['Cool-down', 1, 5, 0, 'openchest=30 quadstretch=40?hamstretch']] },

  { id: 'g-pilates', group: 'core', name: 'Pilates-style core', hint: 'Slow, controlled mat work', nice: ['mat'], by: e => [['Warm-up', 1, 5, 0, 'pelvictilt=40 catcow=40?pelvictilt'], ['Mat work', e, 15, 45, 'pelvictilt=40/hundred/hundred bridge/rollup/rollup legcircle singleleg/singleleg/doubleleg deadbug/scissors/scissors sideleglift birddog/swimmers/legpull'], ['Cool-down', 1, 5, 0, 'child=40?kneehug kneehug=40']] },
  { id: 'g-barre', group: 'core', name: 'Barre-style legs', hint: 'Small moves next to a chair', nice: ['chair'], by: e => [['Warm-up', 1, 5, 0, 'march=30 sidebend=30'], ['At the chair', e + 1, 15, 45, 'plie arabesque sideleg calf/pliereleve/pliereleve bridge'], ['Cool-down', 1, 5, 0, 'quadstretch=40?hamstretch fold=30']] },
  { id: 'g-abs', group: 'core', name: 'Core express', hint: 'Front, sides and back in about 10 minutes', nice: ['mat'], by: e => [['Warm-up', 1, 5, 0, 'march=30 catcow=30?pelvictilt'], ['Core circuit', 2, 15, 30, 'crunch/situp/vup sideplank deadbug/bicycle/bicycle birddog/superman/swimmers plank'], ['Cool-down', 1, 5, 0, 'kneehug=30 sphinx=30']] },

  { id: 'g-yoga', group: 'calm', name: 'Yoga flow', hint: 'Sun salutations and standing poses', nice: ['mat'], by: e => [['Warm-up', 1, 5, 0, 'catcow=40?pelvictilt child=30?kneehug'], ['Flow', 1, 5, 0, `sunflow=${[0, 72, 96, 120][e]}?openchest downdog?fold warrior1=60?sidebend warrior2=60?reach ${['', '', 'triangle=60 ', 'triangle=60 warrior3=40 '][e]}tree=50 chairpose=25/chairpose=30/chairpose=40 deepsquat=30?happybaby`, HOLD], ...e > 1 ? [['On the floor', 1, 5, 0, 'updog=25?sphinx downdog=30?hamstretch pigeon=60?happybaby boat=20/boat=25/camel=25', HOLD]] : [], ['Cool-down', 1, 5, 0, 'seatfold=45 savasana=60']] },
  { id: 'g-slow', group: 'calm', name: 'Slow evening yoga', hint: 'Long, easy holds before bed', nice: ['mat'], by: () => [['On the mat', 1, 5, 0, 'child=60?kneehug catcow=60?pelvictilt lowlunge=80?hamstretch seatfold=60 happybaby=60 kneehug=60 savasana=120', HOLD]] },
  { id: 'g-mobility', group: 'calm', name: 'Mobility', hint: 'Ankles, hips, spine and shoulders', by: e => [['Mobility', e > 1 ? 2 : 1, 5, 15, 'catcow=40?pelvictilt legswing=40 anklerock=40?calfstretch greatstretch=60?sidebend deepsquat=30?happybaby wallangel openchest=30', HOLD]] },
  { id: 'g-back', group: 'calm', name: 'Back stretch', hint: 'Gentle, for a stiff back', nice: ['mat'], by: () => [['Back', 1, 8, 0, 'pelvictilt=60 kneehug=45 catcow=60?pelvictilt child=45?kneehug birddog sphinx=40 lowlunge=60?hamstretch happybaby=45', HOLD]], note: 'If your back pain is strong, spreads down a leg or doesn’t get better, check with your doctor first.' },
  { id: 'g-desk', group: 'calm', name: 'Desk break', hint: 'Five minutes in normal clothes', nice: ['chair'], by: () => [['Desk break', 1, 5, 0, 'necktilt=40 openchest=30 sidebend=40 sitstand calfstretch=40 quadstretch=40?hamstretch reach=30', HOLD]] },
];
const OF = Object.fromEntries(GUIDES.map(g => [g.id, g]));
export const guideOf = id => OF[id];
/** What a guided type needs, in words. */
export const needs = g => [...(g.need ?? []), ...(g.nice ?? [])].map((k, i) => i ? GEARS[k].toLowerCase() : GEARS[k]).join(', ') || 'No equipment';
/** Level, limits and the equipment of the guided type, for picking and swapping moves in it. */
export const guidePrefs = (id, prefs) => { const need = OF[id]?.need ?? []; return { ...prefs, db: prefs.db || need.includes('db'), gear: [...(prefs.gear ?? []), ...need] }; };
/** A guided workout for these answers, or undefined if there's no such type. swaps = { exercise: replacement } chosen by the person. */
export function guide(id, prefs, swapped) {
  const g = OF[id]; if (!g) return;
  const e = prefs.exp, P = guidePrefs(id, prefs), swaps = swapped?.[id] ?? {}, fits = x => x && allowed(x, P) && x.meta.lv <= e, blocks = [];
  for (const [name, rounds, rest, roundRest, moves, o = {}] of g.by(e)) {
    const used = [], items = [], slots = moves.split(' ').filter(Boolean), calm = g.group === 'calm' || UNSCALED.has(name);
    const planned = slots.map(s => (s.split('?')[0].split('/')[Math.min(e, s.split('/').length) - 1]).split('=')[0]);
    for (const slot of slots) {
      const [main, spare] = slot.split('?'), all = main.split('/'), order = [...all.slice(0, e).reverse(), ...all.slice(e)], [first, secs] = order[0].split('=');
      let x = EX[first];
      if (!allowed(x, P) || used.includes(x.id)) x = [...order, spare ?? ''].map(s => EX[s.split('=')[0]]).find(y => fits(y) && !used.includes(y.id)) ?? alternatives(first, { ...P, exp: calm ? 1 : e }, [...used, ...planned]).find(y => fits(y) && (g.group !== 'calm' || ['stretch', 'warm'].includes(y.meta.pat)));
      const own = EX[swaps[first]]; if (own && allowed(own, P) && !used.includes(own.id)) x = own;
      if (!x) continue;
      const it = item(x, e, Number(secs) || o.secs || 0); it.was = first; items.push(it); used.push(x.id);
    }
    if (items.length) blocks.push({ name, rounds, rest, ...(rounds > 1 || o.fixed ? { roundRest } : {}), ...(o.fixed ? { fixed: true } : {}), ...(o.after != null ? { after: o.after } : {}), items });
  }
  return { id, type: 'guide', name: g.name, focus: g.hint, blocks };
}
