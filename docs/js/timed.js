// Timed workouts: the stopwatch, scores and what was done. No screens here, so tools/test-timed.mjs can check it.
import { move, burn, wornKg, fromLoad, toLoad, loadText, timeText } from './moves.js';

// A workout is { id, name, kind, rounds, scheme, cap, items, vest, note }.
// kind: 'time' (fastest wins) or 'amrap' (most rounds in cap seconds wins). scheme: reps that change each round, such as [21, 15, 9].
// Each item is { id, name, n, u, kg }. n = 0 means no amount, or the scheme if there is one.
export const KINDS = ['time', 'amrap'];
/** Whether this is a timed workout, not a guided or logged one. */
export const isTimed = w => KINDS.includes(w?.kind);
export const UNITS = { r: 'reps', m: 'meters', km: 'km', mi: 'miles', cal: 'cal', s: 'sec' };
const METERS = { m: 1, km: 1000, mi: 1609.344 }, DAY = 86400;
export const newWod = () => ({ id: '', name: '', kind: 'time', rounds: 1, scheme: null, cap: 1200, items: [], vest: 0, note: '' });
export const unitFor = m => m?.t === 's' ? m.hold ? 's' : 'r' : m?.id === 'airbike' ? 'cal' : m?.t === 'd' ? 'm' : 's';
export const roundsOf = w => w.kind === 'time' && w.scheme ? w.scheme.length : w.rounds;
export const capOf = w => w.kind === 'amrap' ? w.cap : 0;
const follows = (w, i) => !i.n && i.u === 'r' && w.kind === 'time' && w.scheme;
const amount = (w, i, round) => follows(w, i) ? w.scheme[round] : i.n;

/** Reads typed reps such as "21-15-9". Null if it isn't a list of 2 to 30 numbers. */
export function readScheme(text) {
  const l = String(text).trim().split(/[\s,;/–—-]+/).filter(Boolean);
  return l.length > 1 && l.length <= 30 && l.every(x => /^\d{1,4}$/.test(x) && Number(x) > 0) ? l.map(Number) : null;
}

// text
export function hms(secs) {
  const s = Math.max(0, Math.floor(secs)), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`;
}
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const headline = w => w.kind === 'amrap' ? `As many rounds as you can in ${timeText(w.cap)}` : w.scheme ? `${w.scheme.join('-')} for time` : w.rounds > 1 ? `${w.rounds} rounds for time` : 'For time';
export const amountText = (w, i) => follows(w, i) ? w.scheme.join('-') : !i.n ? '' : i.u === 'r' ? i.n.toLocaleString() : i.u === 's' ? timeText(i.n) : `${i.n.toLocaleString()} ${i.u}`;
export const lineText = (w, i, u) => [amountText(w, i), i.name, i.kg ? `· ${loadText(i.kg, u)}` : ''].filter(Boolean).join(' ');
export const scoreText = s => s.kind === 'amrap' ? `${some(s.rounds, 'round')}${s.reps ? ` + ${some(s.reps, 'rep')}` : ''}` : hms(s.secs);

// The stopwatch is { wod, on, ms, began, rounds }: on is when it was last started (0 while stopped) and ms is the time before that.
// Nothing counts while it runs, so it stays right when the phone locks or the app is closed.
export const startClock = (wod, now = Date.now()) => ({ wod, on: now, ms: 0, began: now, rounds: 0 });
export function elapsed(c, cap = 0, now = Date.now()) {
  const ms = c.ms + (c.on && now > c.on ? now - c.on : 0);
  return cap ? Math.min(ms, cap * 1000) : ms;
}
export const stopClock = (c, cap = 0, now = Date.now()) => ({ ...c, ms: elapsed(c, cap, now), on: 0 });
export const goOn = (c, now = Date.now()) => c.on ? c : { ...c, on: now };

// Reading a typed score. Both return { err, at } with the field to fix, or the values.
const whole = t => { t = String(t ?? '').trim(); return !t ? 0 : /^\d{1,6}$/.test(t) ? Number(t) : NaN; };
export function readTime(min, sec) {
  const typed = String(min ?? '').trim().match(/^(?:(\d{1,2}):)?(\d{1,4}):(\d\d)$/); // 3:12 typed into one box
  if (typed && !String(sec ?? '').trim()) { min = (Number(typed[1] ?? 0) * 60 + Number(typed[2])); sec = typed[3]; }
  const m = whole(min), s = whole(sec);
  if (Number.isNaN(m)) return { err: 'Enter the minutes as a whole number.', at: 'min' };
  if (Number.isNaN(s)) return { err: 'Enter the seconds as a whole number.', at: 'sec' };
  if (s > 59) return { err: 'Seconds go from 0 to 59.', at: 'sec' };
  const secs = m * 60 + s;
  if (!secs) return { err: 'Enter your time.', at: 'min' };
  return secs < DAY ? { secs } : { err: 'That’s more than a day. Check the minutes.', at: 'min' };
}
/** Reps in one round, or 0 when a round has distances or open amounts and can't be counted. */
export const roundReps = w => w.items.every(i => i.n && (i.u === 'r' || i.u === 'cal')) ? w.items.reduce((a, i) => a + i.n, 0) : 0;
export function readRounds(rounds, reps, w) {
  const r = whole(rounds), x = whole(reps), per = roundReps(w);
  if (Number.isNaN(r) || r > 9999) return { err: 'Enter the rounds as a whole number.', at: 'rounds' };
  if (Number.isNaN(x)) return { err: 'Enter the reps as a whole number.', at: 'reps' };
  if (per && x >= per) return { err: `One round is ${some(per, 'rep')}, so ${x} is another full round.`, at: 'reps' };
  if (!r && !x) return { err: 'Enter your rounds, or the reps you got to.', at: 'rounds' };
  return { rounds: r, reps: x };
}

// scores
/** Negative when a is the better score. */
export const compare = (a, b) => a.kind === 'amrap' ? b.rounds - a.rounds || b.reps - a.reps : a.secs - b.secs;
/** A workout's scores as [{ h, place }], best first. Equal scores share a place, with the earliest on top. */
export function ranking(history, w) {
  const l = history.filter(h => h.wod?.id === w.id && h.wod.kind === w.kind).sort((a, b) => compare(a.wod, b.wod) || (a.day + a.time < b.day + b.time ? -1 : a.day + a.time > b.day + b.time ? 1 : a.id - b.id));
  let place = 0; return l.map((h, i) => { if (!i || compare(l[i - 1].wod, h.wod)) place = i + 1; return { h, place }; });
}
/** How a score did against the others: first, best, tie or off, with the best of the others. */
export function verdict(h, list) {
  const old = list.find(x => x.h.id !== h.id)?.h; if (!old) return { is: 'first' };
  const d = compare(h.wod, old.wod); return { is: d < 0 ? 'best' : d ? 'off' : 'tie', old, by: h.wod.kind === 'time' ? Math.abs(h.wod.secs - old.wod.secs) : 0, place: list.find(x => x.h.id === h.id)?.place };
}

/** What was done in all, in the same form as logged activities. */
export function doneItems(w, s) {
  let left = s.reps || 0; // reps into the unfinished round, in order
  return w.items.map(i => {
    const m = move(i.id), e = { id: i.id, name: i.name, sets: [], secs: 0, m: 0, eff: s.eff, gear: [], note: '', ...(m?.mine ? { met: m.met } : {}) }, kg = i.kg ? { kg: i.kg } : {}, counts = i.u === 'r' || i.u === 'cal';
    const part = counts ? Math.min(left, i.n) : 0; left -= part;
    const amounts = w.kind === 'amrap' ? [i.n * s.rounds + part] : Array.from({ length: roundsOf(w) }, (_, r) => amount(w, i, r)), sum = amounts.reduce((a, b) => a + b, 0);
    if (!sum) { if (i.kg) e.sets = [{ ...kg }]; return e; }
    const sets = amounts.length > 30 ? [sum] : amounts;
    if (i.u === 'r') e.sets = sets.map(r => ({ r, ...kg })); else if (i.u === 's') e.sets = sets.map(x => ({ s: x, ...kg }));
    else { if (i.u === 'cal') e.cal = sum; else e.m = sum * METERS[i.u]; if (i.kg) e.gear = [{ g: 'other', name: 'Weight', worn: false, kg: i.kg }]; }
    return e;
  });
}
/**
 * The history entry for a posted score. s is { secs, rounds, reps, eff, day, time, note }, and old is the entry being changed.
 * Calories count as circuit training at that effort for the whole time.
 */
export function entryFor(w, s, kg, old, id = Date.now()) {
  const { kind, rounds, scheme, cap, items, vest } = w, secs = Math.round(s.secs);
  const gear = old ? old.gear ?? [] : vest ? [{ g: 'vest', kg: vest }] : [], auto = burn({ id: 'circuit', secs, eff: s.eff }, kg).auto, own = old?.own ?? 0;
  return {
    id: old?.id ?? id, day: s.day, time: s.time, workout: '', name: w.name, named: true, secs, n: items.length, completed: true, level: 1, diff: '', swapFor: '', feel: '', log: true, note: s.note ?? '',
    items: doneItems(w, s), total: secs, own, gear, auto, kcal: own || Math.round(auto * (kg + wornKg(gear)) / (kg || 1)),
    wod: { id: w.id, kind, secs, rounds: s.rounds ?? 0, reps: s.reps ?? 0, eff: s.eff, was: structuredClone({ kind, rounds, scheme, cap, items, vest }) },
  };
}
/** The workout as it was when a score was posted. */
export const wodOf = h => ({ ...newWod(), ...h.wod.was, id: h.wod.id, name: h.name });
/** Whether two versions of a workout would give scores that can't be compared. */
export const differs = (a, b) => { const f = w => JSON.stringify([w.kind, roundsOf(w), w.kind === 'time' ? w.scheme ?? null : w.cap, w.vest || 0, w.items.map(i => [i.id, i.n || 0, i.u, i.kg || 0])]); return f(a) !== f(b); };

// Well-known workouts to start from, checked against crossfit.com in December 2026. lb: usual weight for men and women.
const it = (id, n = 0, lb, u = 'r') => ({ id, n, u, lb });
export const KNOWN = [
  { key: 'fran', name: 'Fran', scheme: [21, 15, 9], items: [it('thruster', 0, [95, 65]), it('pullup')] },
  { key: 'cindy', name: 'Cindy', kind: 'amrap', cap: 1200, items: [it('pullup', 5), it('pushup', 10), it('squat', 15)] },
  { key: 'helen', name: 'Helen', rounds: 3, items: [it('run', 400, 0, 'm'), it('kbswing', 21, [53, 35]), it('pullup', 12)] },
  { key: 'annie', name: 'Annie', scheme: [50, 40, 30, 20, 10], items: [it('dubs'), it('situp')] },
  { key: 'grace', name: 'Grace', items: [it('cj', 30, [135, 95])] },
  { key: 'karen', name: 'Karen', items: [it('wallball', 150, [20, 14])] },
  { key: 'jackie', name: 'Jackie', items: [it('rower', 1000, 0, 'm'), it('thruster', 50, [45, 35]), it('pullup', 30)] },
  { key: 'murph', name: 'Murph', note: 'Split up the pull-ups, push-ups and squats any way you like. People with a lot of practice wear a weighted vest.', items: [it('run', 1, 0, 'mi'), it('pullup', 100), it('pushup', 200), it('squat', 300), it('run', 1, 0, 'mi')] },
];
// Kilogram plates and kettlebells come in whole numbers.
const weigh = (lb, u) => u.load === 'lb' ? fromLoad(lb, u) : Math.round(fromLoad(lb, { load: 'lb' }));
/** One of the well-known workouts, ready to edit. */
export function known(key, sex, u) {
  const { items, key: _, ...w } = KNOWN.find(k => k.key === key);
  return { ...newWod(), ...w, items: items.map(({ lb, ...i }) => ({ ...i, name: move(i.id).name, kg: lb ? weigh(lb[sex === 'm' ? 0 : 1], u) : 0 })) };
}
export function usualWeights(key, u) {
  const l = KNOWN.find(k => k.key === key).items.filter(i => i.lb).map(i => `${move(i.id).name.toLowerCase()} ${i.lb.map(v => toLoad(weigh(v, u), u)).join(' or ')} ${u.load}`);
  return l.length ? `The usual weights, for men or women: ${l.join(', ')}.` : '';
}

// high scores in the file for friends
/** The best scores of each workout, with what the workout was. */
export const boardsOf = (wods, history, max = 10) => wods.map(w => ({ name: w.name, kind: w.kind, rounds: w.rounds, scheme: w.scheme, cap: w.cap, vest: w.vest, items: w.items.map(({ id, name, n, u, kg }) => ({ id, name, n, u, kg })),
  scores: ranking(history, w).slice(0, max).map(({ h }) => ({ day: h.day, secs: h.wod.secs, rounds: h.wod.rounds, reps: h.wod.reps, note: h.note })) })).filter(b => b.scores.length);
/** Reads one of those from a file that could be damaged or edited. Null if it can't be used. Scores come back best first, with their place. */
export function readBoard(b) {
  if (badWod(b) || !text(b.name) || !b.items.length || !Array.isArray(b.scores)) return null;
  const cut = (v, n) => text(v) ? v.slice(0, n) : '', { kind, rounds, cap } = b;
  const scores = b.scores.filter(s => plain(s) && /^\d{4}-\d\d-\d\d$/.test(s.day) && [s.secs, s.rounds, s.reps].every(count)).slice(0, 50).map(({ day, secs, rounds, reps, note }) => ({ kind, day, secs, rounds, reps, note: cut(note, 500) })).sort(compare);
  scores.forEach((s, i) => { s.place = i && !compare(scores[i - 1], s) ? scores[i - 1].place : i + 1; });
  return scores.length ? { name: cut(b.name, 60), kind, rounds, cap, scheme: b.scheme?.slice(0, 30) ?? null, vest: b.vest || 0, items: b.items.slice(0, 40).map(i => ({ id: cut(i.id, 30), name: cut(i.name, 40), n: i.n, u: i.u, kg: i.kg || 0 })), scores } : null;
}

// checking backups
const plain = o => o && typeof o === 'object' && !Array.isArray(o), text = v => typeof v === 'string', amt = v => v == null || Number.isFinite(v) && v >= 0, count = v => Number.isInteger(v) && v >= 0;
const badWod = w => !plain(w) || !KINDS.includes(w.kind) || !(count(w.rounds) && w.rounds >= 1 && w.rounds <= 999) || !(Number.isFinite(w.cap) && w.cap > 0) || !amt(w.vest) || !Array.isArray(w.items)
  || w.scheme != null && !(Array.isArray(w.scheme) && w.scheme.length && w.scheme.every(count)) || w.items.some(i => !plain(i) || !text(i.id) || !text(i.name) || !UNITS[i.u] || !Number.isFinite(i.n) || i.n < 0 || !amt(i.kg));
/** Whether the timed workouts, scores or stopwatch in a backup are damaged. Older backups have none. */
export const badTimed = d => d.wods != null && (!Array.isArray(d.wods) || d.wods.some(w => badWod(w) || !text(w.id) || !text(w.name) || !w.items.length))
  || d.wodDraft != null && (badWod(d.wodDraft) || !text(d.wodDraft.name))
  || d.clock != null && (!plain(d.clock) || !text(d.clock.wod) || ![d.clock.on, d.clock.ms, d.clock.began, d.clock.rounds].every(v => Number.isFinite(v) && v >= 0))
  || d.history.some(h => h?.wod != null && (!plain(h.wod) || !text(h.wod.id) || !text(h.name) || !KINDS.includes(h.wod.kind) || ![h.wod.secs, h.wod.rounds, h.wod.reps].every(count) || ![0, 1, 2].includes(h.wod.eff) || badWod(h.wod.was)));
