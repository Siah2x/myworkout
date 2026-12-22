// App state. Kept in localStorage; photos are in IndexedDB.
import { dayStr, addDays } from './dates.js';
import { EX } from './exercises.js';
import { phaseOf } from './planner.js';
import { clamp } from './ui.js';

const KEY = 'myworkout.v1';
const fresh = () => ({
  v: 1, ready: false, made: dayStr(),
  you: { name: '', sex: '', age: 0, cm: 0, kg: 0, activity: 'light', pregnant: false, units: 'metric' },
  goal: 'fit', prefs: { exp: 2, weekdays: [1, 3, 5], mins: 20, focus: [], avoid: [], db: false },
  target: { kcal: 0, protein: 0, by: 'app', kg: 0 }, plan: null,
  settings: { voice: true, countReps: true, beeps: true, prepSecs: 10, tempo: {}, level: {} },
  history: [], swaps: {}, skips: {}, meals: [], myFoods: [], lastPortion: {}, weights: [], water: {}, hidden: {}, backupAt: '', who: '', sentAt: '',
});
const merge = (a, b) => { for (const k in b) if (b[k] !== undefined) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], b[k]) : b[k]; return a; };
const plain = o => o && typeof o === 'object' && !Array.isArray(o);

export let S = fresh();
let failed = false;
export const saveFailed = () => failed;
export function load() { try { const t = localStorage.getItem(KEY); if (t) S = merge(fresh(), JSON.parse(t)); } catch { /* unreadable: start fresh, the old copy stays until the next save */ } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); failed = false; } catch { failed = true; } return !failed; }
export function replaceAll(d) { S = merge(fresh(), d); save(); }

/** Returns an error message, or '' if the backup is usable. */
export function checkBackup(d) {
  if (!plain(d) || d.app !== 'MyWorkout' || !plain(d.data) || d.data.v !== 1) return 'That isn’t a MyWorkout backup file.';
  const x = d.data;
  if (![x.history, x.meals, x.weights, x.myFoods].every(Array.isArray) || !plain(x.you) || !plain(x.settings) || !plain(x.prefs)) return 'The backup file is damaged.';
  if (x.meals.some(m => !plain(m) || !Array.isArray(m.items) || typeof m.day !== 'string')) return 'The meals in this backup are damaged.';
  if (x.plan && (!Array.isArray(x.plan.workouts) || [...x.plan.workouts, ...(x.plan.extras ?? [])].some(w => !Array.isArray(w.blocks) || w.blocks.some(b => !Array.isArray(b.items) || b.items.some(i => !EX[i.ex]))))) return 'The plan in this backup uses exercises this version doesn’t have. Update the app first.';
  return '';
}

// workouts
export const LV = [.5, 2];
export const allWorkouts = () => S.plan ? [...S.plan.workouts, ...S.plan.extras] : [];
export const workout = id => allWorkouts().find(w => w.id === id);
export const usual = id => S.settings.level[id] ?? 1;
export const setLevel = (id, v) => { S.settings.level[id] = Math.round(clamp(v, ...LV) * 100) / 100; save(); };
/** The day's workout after any swap, or null on a rest day. */
export function planned(day) {
  if (!S.plan) return null;
  const base = S.plan.week[new Date(day + 'T12:00').getDay() || 7], sw = S.swaps[day], w = workout(sw?.to ?? base);
  return w ? { w, base: workout(base), swap: sw } : null;
}
/** Usual level, times the 4-week cycle, plus any one-off from Swap. */
export function levelOn(day, id) {
  const sw = S.swaps[day], one = sw?.to === id ? ({ easy: -.2, hard: .2 }[sw.diff] ?? 0) : 0;
  return Math.round(clamp((usual(id) + one) * (S.plan ? phaseOf(S.plan, day).m : 1), ...LV) * 100) / 100;
}
export const doneDays = () => new Set(S.history.filter(h => h.completed).map(h => h.day));
export function streak(today = dayStr()) {
  // rest days don't break a streak
  const done = doneDays(); let n = 0, d = done.has(today) ? today : addDays(today, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) { if (done.has(d)) n++; else if (S.plan && d >= S.plan.made && !planned(d)) continue; else break; }
  return n;
}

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
