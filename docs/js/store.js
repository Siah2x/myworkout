// App state. Kept in localStorage; photos are in IndexedDB.
import { dayStr, addDays, monday } from './dates.js';
import { EX } from './exercises.js';
import { phaseOf, makePlan, makeExtras, guide } from './planner.js';
import { useMine } from './moves.js';
import { badTimed } from './timed.js';
import { suggest } from './body.js';
import { badShared } from './share-code.js';
import { clamp } from './ui.js';

// The storage names, and MyWorkout in old files, are from before the app was renamed. Changing them would lose people's logs.
const KEY = 'myworkout.v1';
export const APP = 'Hourglass Fitness';
export const ours = app => app === APP || app === 'MyWorkout';
const fresh = () => ({
  v: 1, ready: false, made: dayStr(),
  you: { name: '', sex: '', age: 0, cm: 0, kg: 0, activity: 'light', pregnant: false, units: 'metric' },
  goal: 'fit', prefs: { exp: 2, weekdays: [1, 3, 5], mins: 20, focus: [], avoid: [], db: false },
  target: { kcal: 0, protein: 0, by: 'app', kg: 0, cut: null }, // cut: a deficit they set, or null for the suggested one
  // plan is null for people who only log. oldPlan is kept when the plan is switched off.
  plan: null, oldPlan: null, extras: null, weekGoal: 3,
  settings: { voice: true, countReps: true, beeps: true, prepSecs: 10, tempo: {}, level: {}, load: '' },
  history: [], draft: null, favs: [], myMoves: [], lastGear: {},
  shared: [], // workouts from friends, newest first. A new plan leaves them alone
  wods: [], wodDraft: null, clock: null, // timed workouts, one being built, and the stopwatch. Scores are in history
  swaps: {}, skips: {}, meals: [], myFoods: [], lastPortion: {}, weights: [], water: {}, hidden: {}, backupAt: '', who: '', sentAt: '',
});
const merge = (a, b) => { for (const k in b) if (b[k] !== undefined) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], b[k]) : b[k]; return a; };
const plain = o => o && typeof o === 'object' && !Array.isArray(o);

export let S = fresh();
let failed = false;
export const saveFailed = () => failed;
export function load() { try { const t = localStorage.getItem(KEY); if (t) S = merge(fresh(), JSON.parse(t)); } catch { /* unreadable: start fresh, the old copy stays until the next save */ } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); failed = false; } catch { failed = true; } return !failed; }
export function replaceAll(d) { S = merge(fresh(), d); save(); }
useMine(() => S.myMoves);

const badWorkouts = l => l != null && (!Array.isArray(l) || l.some(w => !plain(w) || !Array.isArray(w.blocks) || w.blocks.some(b => !Array.isArray(b.items) || b.items.some(i => !EX[i.ex]))));
const badPlan = p => p && (!plain(p) || !plain(p.week) || !Array.isArray(p.workouts) || badWorkouts(p.workouts) || badWorkouts(p.extras));
const badItems = l => l != null && (!Array.isArray(l) || l.some(e => !plain(e) || typeof e.name !== 'string' || [e.sets, e.gear].some(x => x != null && (!Array.isArray(x) || !x.every(plain)))));
/** Returns an error message, or '' if the backup is usable. */
export function checkBackup(d) {
  if (!plain(d) || !ours(d.app) || !plain(d.data) || d.data.v !== 1) return `That isn’t a backup file from ${APP}.`;
  const x = d.data;
  if (![x.history, x.meals, x.weights, x.myFoods].every(Array.isArray) || !plain(x.you) || !plain(x.settings) || !plain(x.prefs)) return 'The backup file is damaged.';
  if ([x.favs, x.myMoves].some(l => l != null && !Array.isArray(l)) || (x.myMoves ?? []).some(m => !plain(m) || !Array.isArray(m.met))) return 'The activities in this backup are damaged.';
  if (x.history.some(h => !plain(h) || typeof h.day !== 'string' || badItems(h.items) || (h.log && !h.items?.length) || badItems(h.gear?.map(g => ({ name: '', ...g }))))) return 'The workouts in this backup are damaged.';
  if (x.draft && (!plain(x.draft) || !Array.isArray(x.draft.items) || badItems(x.draft.items))) return 'The unfinished workout in this backup is damaged.';
  if (badTimed(x)) return 'The timed workouts in this backup are damaged.';
  if (x.meals.some(m => !plain(m) || !Array.isArray(m.items) || typeof m.day !== 'string')) return 'The meals in this backup are damaged.';
  if (badShared(x.shared)) return 'The workouts from friends in this backup are damaged.';
  if (badWorkouts(x.shared?.filter(w => w.kind === 'guided')) || badPlan(x.plan) || badPlan(x.oldPlan) || badWorkouts(x.extras)) return 'The plan in this backup uses exercises this version doesn’t have. Update the app first.';
  return '';
}

/** The suggested target, with their own deficit if they set one. */
export const suggested = () => suggest(S.you, S.goal, S.target.cut);

// plan on or off
export function newPlan() {
  S.plan = makePlan({ goal: S.goal, prefs: S.prefs }); S.oldPlan = null; S.settings.level = Object.fromEntries(Object.entries(S.settings.level).filter(([id]) => S.shared.some(w => w.id === id)));
  const t = dayStr(); for (const d in S.swaps) if (d >= t) delete S.swaps[d];
  save();
}
export function newExtras() { S.extras = makeExtras({ goal: S.goal, prefs: S.prefs }); save(); }
export function planOff() { S.oldPlan = S.plan; S.extras = S.plan?.extras ?? null; S.plan = null; if (!S.extras) newExtras(); save(); }
/** Brings the last plan back, starting its four weeks again from today. */
export function planBack() { const t = dayStr(); S.plan = { ...S.oldPlan, made: t, start: monday(t) }; S.oldPlan = null; for (const d in S.swaps) if (d >= t) delete S.swaps[d]; save(); }

// workouts
export const LV = [.5, 2];
export const guided = () => S.plan?.extras ?? S.extras ?? [];
export const allWorkouts = () => [...(S.plan?.workouts ?? []), ...guided(), ...S.shared.filter(w => w.kind === 'guided')];
/** One of those, or a guided type, which is made fresh each time. */
export const workout = id => allWorkouts().find(w => w.id === id) ?? guide(id, S.prefs, S.guides);
export const usual = id => S.settings.level[id] ?? 1;
export const setLevel = (id, v) => { S.settings.level[id] = Math.round(clamp(v, ...LV) * 100) / 100; save(); };
/** The day's workout after any swap, or null on a rest day or without a plan. */
export function planned(day) {
  if (!S.plan) return null;
  const base = S.plan.week[new Date(day + 'T12:00').getDay() || 7], sw = workout(S.swaps[day]?.to) && S.swaps[day], w = workout(sw?.to ?? base);
  return w ? { w, base: workout(base), swap: sw } : null;
}
/** Usual level, times the 4-week cycle, plus any one-off from Swap. */
export function levelOn(day, id) {
  const sw = S.swaps[day], one = sw?.to === id ? ({ easy: -.2, hard: .2 }[sw.diff] ?? 0) : 0;
  return Math.round(clamp((usual(id) + one) * (S.plan ? phaseOf(S.plan, day).m : 1), ...LV) * 100) / 100;
}
/** Days with any finished workout, logged or guided. */
export const doneDays = () => new Set(S.history.filter(h => h.completed).map(h => h.day));
/** Whether the day's plan was done. Something logged on the side doesn't count as the plan. */
export const planDone = day => S.history.some(h => h.day === day && h.completed && !h.log);
export const onDay = day => S.history.filter(h => h.day === day).sort((a, b) => a.time < b.time ? -1 : 1);
export const dayBurn = day => S.history.reduce((a, h) => h.day === day ? a + (h.kcal || 0) : a, 0);
/** Planned workouts in the week from a Monday, or the active-day goal. In a plan's first week, days before it was made don't count. */
export const weekGoal = from => S.plan ? [0, 1, 2, 3, 4, 5, 6].map(i => addDays(from, i)).filter(d => planned(d) && (d >= S.plan.made || planDone(d))).length : S.weekGoal;
export function weekStats(from) {
  const to = addDays(from, 6), h = S.history.filter(x => x.day >= from && x.day <= to), days = new Set(h.filter(x => x.completed).map(x => x.day));
  let plan = 0, extra = 0; if (S.plan) for (const d of days) if (planDone(d) && planned(d)) plan++; else extra++;
  return { count: h.length, days: days.size, plan, extra, secs: h.reduce((a, x) => a + (x.secs || 0), 0), kcal: h.reduce((a, x) => a + (x.kcal || 0), 0) };
}
/** With a plan: workouts in a row, rest days allowed. Without one: weeks in a row that reached the weekly goal. */
export function streak(today = dayStr()) {
  if (!S.plan) {
    const enough = m => weekStats(m).days >= Math.max(1, S.weekGoal); let n = 0, m = monday(today);
    if (enough(m)) n++;
    for (let i = 0; i < 200; i++) { m = addDays(m, -7); if (!enough(m)) break; n++; }
    return n;
  }
  const done = doneDays(); let n = 0, d = done.has(today) ? today : addDays(today, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) { if (done.has(d)) n++; else if (d >= S.plan.made && !planned(d)) continue; else break; }
  return n;
}
/** Body weight on a day: the last weigh-in up to then, or the first one after. */
export const kgOn = day => (S.weights.filter(w => w.date <= day).at(-1) ?? S.weights[0])?.kg ?? S.you.kg;
export const units = () => ({ load: S.settings.load || (S.you.units === 'us' ? 'lb' : 'kg'), dist: S.you.units === 'us' ? 'mi' : 'km' });

// food
export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Drink'];
export const mealNow = (h = new Date().getHours()) => h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 17 ? 'Snack' : h < 22 ? 'Dinner' : 'Snack';
export const sum = items => items.reduce((a, i) => ({ kcal: a.kcal + (i.kcal || 0), p: a.p + (i.p || 0), c: a.c + (i.c || 0), f: a.f + (i.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
export const mealsOn = day => S.meals.filter(m => m.day === day).sort((a, b) => a.time < b.time ? -1 : 1);
export const dayTotal = day => sum(mealsOn(day).flatMap(m => m.items));

export function setWeight(day, kg) {
  S.weights = [...S.weights.filter(w => w.date !== day), { date: day, kg }].sort((a, b) => a.date < b.date ? -1 : 1);
  S.you.kg = S.weights.at(-1).kg; save();
}
