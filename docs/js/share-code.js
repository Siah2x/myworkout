// A workout as a short text for QR codes and links. No screens here, so tools/test-share.mjs can check it.
//
// The text is a row of digits from 0 to 31, written 0-9 A-V, which QR codes store compactly and links leave alone:
//   version, kind, the workout, then 3 digits to check that nothing is missing.
// Kinds: 1 guided, 2 logged, 3 timed. A new kind gets the next number. Older apps then say to update.
// Whole numbers are 4 bits per digit, lowest first, plus 16 while there's more. Text uses the letters below.
// Exercises are written by id. Never change an id that has been released, or old codes stop working.
import { EX } from './exercises.js';
import { describe } from './planner.js';
import { GEAR, move, autoName } from './moves.js';

export const PAGE = 'https://siah2x.github.io/myworkout/';
const VERSION = 1, KINDS = { guided: 1, log: 2, time: 3, amrap: 3 };
const SIGNS = '0123456789&’,.+/():\'!?%×°#“”"–…'; // only add at the end, up to 32
const BLOCKS = ['', 'Warm-up', 'Cool-down', 'Main circuit', 'Intervals', 'Steady round', 'Mobility', 'Arms finisher', 'Chest finisher', 'Back finisher', 'Core finisher', 'Legs finisher', 'Glutes finisher']; // same here
const PICTURE = /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Mn}\u200d]*$/u;
const TRACKS = ['t', 'd', 's'], LIMIT = { items: 40, sets: 30, blocks: 12, steps: 500, digits: 6000 };
const TIMING = 1; // what follows a guided workout: for each block, whether its clock is fixed and the rest after it
const SETS = 1, SECS = 2, DIST = 4, GEARED = 8, MINE = 16, KNOWN_FLAGS = 31;
const UNITS = ['r', 'm', 'km', 'mi', 'cal', 's'], WHOLE = ['r', 'cal', 's']; // units of timed workouts: only add at the end
const AMRAP = 1, SCHEME = 2, VEST = 4, OWN = 1, AMOUNT = 2, PARTS = 4, LOAD = 8; // what a timed workout has, then what a movement has. PARTS: the amount is in thousandths

/** Why a code can't be used: other (not one of ours), part (damaged or cut off), newer (needs an update). */
class Stop extends Error { constructor(why) { super(why); this.why = why; } }

function writer() {
  const d = [], w = {
    d, put(v) { d.push(v); },
    int(v) { v = Math.max(0, Math.round(v) || 0); do { const lo = v % 16; v = Math.floor(v / 16); d.push(v ? lo + 16 : lo); } while (v); },
    text(s, max = 50) {
      for (const c of [...s].slice(0, max)) {
        const low = c.toLowerCase(), k = low.length === 1 ? low.charCodeAt(0) - 96 : 0, sign = SIGNS.indexOf(c);
        if (k >= 1 && k <= 26) { if (c !== low) d.push(28); d.push(k); }
        else if (c === ' ') d.push(27); else if (c === '-') d.push(29); else if (sign >= 0) d.push(30, sign); else { d.push(31); w.int(c.codePointAt(0)); }
      }
      d.push(0);
    },
  };
  return w;
}
function reader(d) {
  let at = 0;
  const r = {
    more: () => at < d.length,
    get() { if (at >= d.length) throw new Stop('part'); return d[at++]; },
    int(max = 1e6) { let v = 0, k = 1; for (let i = 0; ; i++) { if (i > 7) throw new Stop('part'); const x = r.get(); v += x % 16 * k; k *= 16; if (x < 16) return Math.min(v, max); } },
    /** A count of things that follow. More than the limit means the code isn't right. */
    count(max) { const n = r.int(); if (n > max) throw new Stop('part'); return n; },
    text(max) {
      let s = '', n = 0;
      for (let c = r.get(); c; c = r.get()) {
        if (++n > 200) throw new Stop('part');
        if (c <= 26) s += String.fromCharCode(96 + c); else if (c === 27) s += ' '; else if (c === 28) s += String.fromCharCode(64 + r.get() % 27); else if (c === 29) s += '-'; else if (c === 30) s += SIGNS[r.get()] ?? '';
        else { const p = r.int(2e6); s += p > 0x10ffff ? '' : String.fromCodePoint(p); }
      }
      return clean(s, max);
    },
  };
  return r;
}
/** Drops characters that could hide or reorder text, and piles of accents. */
const clean = (s, max) => [...s.replace(/[\p{Cc}\p{Cs}\p{Co}\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/gu, '').replace(/(\p{Mn}{2})\p{Mn}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
const check = d => { let h = 7; for (const x of d) h = (h * 37 + x + 1) % 32749; return [h % 32, Math.floor(h / 32) % 32, Math.floor(h / 1024)]; };
const between = (v, a, b) => Math.min(b, Math.max(a, v));

const builtIn = id => { const m = move(id); return m && !m.mine ? m : null; };
/** An activity someone made themselves. Its id isn't sent, because it holds the time it was made. */
function own(e) {
  if (e.mine) return e.mine;
  const m = move(e.id); return { name: e.name, icon: m?.icon || '🏅', t: m?.t ?? (e.sets?.length || e.u === 'r' ? 's' : e.m || ['m', 'km', 'mi'].includes(e.u) ? 'd' : 't'), met: (m?.met ?? e.met ?? [3, 5, 7])[1] };
}
const filled = e => (e.sets ?? []).filter(s => s.r || s.s || s.kg);

function writeGuided(w, x) {
  w.int(x.blocks.length);
  for (const b of x.blocks) {
    const known = BLOCKS.indexOf(b.name, 1); if (known > 0) w.int(known); else { w.int(0); w.text(b.name, 40); }
    w.int(b.rounds); w.int(b.rest); w.int(b.roundRest ?? 0); w.int(b.items.length);
    for (const i of b.items) { w.text(i.ex); w.int((i.secs || i.reps) * 2 + (i.secs ? 1 : 0)); }
  }
  // came later, so it's at the end, where the first version ignores it
  if (x.blocks.some(b => b.fixed || b.after != null)) { w.put(TIMING); for (const b of x.blocks) { w.put((b.fixed ? 1 : 0) + (b.after != null ? 2 : 0)); if (b.after != null) w.int(b.after); } }
}
function writeLog(w, x, loads) {
  const weigh = kg => w.int(loads ? (kg || 0) * 100 : 0);
  w.int(x.items.length);
  for (const e of x.items) {
    const sets = filled(e), mine = e.mine || !builtIn(e.id), groups = [];
    w.int((sets.length ? SETS : 0) + (e.secs ? SECS : 0) + (e.m ? DIST : 0) + (e.gear?.length ? GEARED : 0) + (mine ? MINE : 0)); w.int(e.eff ?? 1);
    if (mine) writeOwn(w, e); else w.text(e.id);
    for (const s of sets) { const g = groups.at(-1); if (g && g.s.r === s.r && g.s.s === s.s && (!loads || g.s.kg === s.kg)) g.n++; else groups.push({ s, n: 1 }); }
    if (sets.length) { w.int(groups.length); for (const { s, n } of groups) { const kg = loads && s.kg; w.put((s.r ? 1 : 0) + (s.s ? 2 : 0) + (kg ? 4 : 0)); w.int(n); if (s.r) w.int(s.r); if (s.s) w.int(s.s); if (kg) weigh(s.kg); } }
    if (e.secs) w.int(e.secs); if (e.m) w.int(e.m);
    if (e.gear?.length) { w.int(e.gear.length); for (const g of e.gear) { const known = GEAR[g.g] ? g.g : 'other'; w.text(known); if (known === 'other') { w.text(g.name || 'Gear', 30); w.put(g.worn ? 1 : 0); } weigh(g.kg); } }
  }
}
function writeOwn(w, e) { const o = own(e); w.text(o.name, 40); w.text(o.icon); w.int(TRACKS.indexOf(o.t)); w.int(o.met * 10); }
function writeTimed(w, x, loads) {
  const scheme = x.kind === 'time' && x.scheme, vest = loads && x.vest;
  w.put((x.kind === 'amrap' ? AMRAP : 0) + (scheme ? SCHEME : 0) + (vest ? VEST : 0));
  if (x.kind === 'amrap') w.int(x.cap); else if (scheme) { w.int(scheme.length); for (const n of scheme) w.int(n); } else w.int(x.rounds);
  if (vest) w.int(vest * 100);
  w.int(x.items.length);
  for (const i of x.items) {
    const mine = i.mine || !builtIn(i.id), kg = loads && i.kg, parts = !Number.isInteger(i.n);
    w.put((mine ? OWN : 0) + (i.n ? AMOUNT : 0) + (parts ? PARTS : 0) + (kg ? LOAD : 0));
    if (mine) writeOwn(w, i); else w.text(i.id);
    w.int(UNITS.indexOf(i.u)); if (i.n) w.int(parts ? i.n * 1000 : i.n); if (kg) w.int(kg * 100);
  }
}
/**
 * Makes the text for a workout: { kind: 'guided', name, blocks }, { kind: 'log', name, items } or a timed workout.
 * Only what's named here is written, so notes, scores, calories, dates and people's details never are. Null if the workout is too long to send at all.
 */
export function pack(x, { loads = true } = {}) {
  const w = writer(); w.put(VERSION); w.put(KINDS[x.kind]); w.text(x.name ?? '');
  if (x.kind === 'guided') writeGuided(w, x); else { if (x.items.length > LIMIT.items) return null; (x.kind === 'log' ? writeLog : writeTimed)(w, x, loads); }
  if (w.d.length > LIMIT.digits) return null;
  return [...w.d, ...check(w.d)].map(v => v.toString(32)).join('').toUpperCase();
}

function readGuided(r, name) {
  const all = [], breaks = []; let steps = 0;
  for (let n = r.count(LIMIT.blocks); n > 0; n--) {
    const k = r.int(), b = { name: k ? BLOCKS[k] : r.text(40) || 'Exercises', rounds: between(r.int(), 1, 20), rest: r.int(600) }, rr = r.int(600); if (!b.name) throw new Stop('newer');
    if (b.rounds > 1 && rr) b.roundRest = rr;
    b.items = Array.from({ length: r.count(30) }, () => {
      const ex = r.text(30), v = r.int(Infinity), timed = v % 2 === 1, a = Math.floor(v / 2); if (!Object.hasOwn(EX, ex)) throw new Stop('newer');
      return { ex, ...(timed ? { secs: between(a, 5, 3600) } : { reps: between(a, 1, 500) }) };
    });
    steps += b.rounds * b.items.length; all.push(b); breaks.push(rr);
  }
  if (r.more() && r.get() === TIMING) all.forEach((b, i) => { const k = r.get(); if (k & 1) { b.fixed = true; if (breaks[i]) b.roundRest = breaks[i]; } if (k & 2) b.after = r.int(600); });
  const blocks = all.filter(b => b.items.length);
  if (!blocks.length || steps > LIMIT.steps) throw new Stop('part');
  const w = { kind: 'guided', name: name || 'Workout', blocks }; return { ...w, focus: describe(w) };
}
/** Reads who or what an entry is: a built-in activity, or one the friend made. */
function readWhat(r, mine) {
  if (!mine) { const id = r.text(30), m = builtIn(id); if (!m) throw new Stop('newer'); return { id, name: m.name }; }
  const name = r.text(40) || 'Activity', icon = r.text(6), t = TRACKS[r.int()], met = between(r.int() / 10, 1, 20); if (!t) throw new Stop('newer');
  return { id: '', name, mine: { name, icon: PICTURE.test(icon) ? icon : '🏅', t, met } };
}
function readLog(r, name) {
  const items = Array.from({ length: r.count(LIMIT.items) }, () => {
    const has = r.int(), eff = r.int(2), e = { id: '', name: '', sets: [], secs: 0, m: 0, eff, gear: [], note: '' }; if (has > KNOWN_FLAGS) throw new Stop('newer');
    Object.assign(e, readWhat(r, has & MINE));
    if (has & SETS) for (let n = r.count(LIMIT.sets); n > 0; n--) {
      const k = r.get(), times = r.count(LIMIT.sets - e.sets.length), s = {}; if (k > 7) throw new Stop('newer');
      if (k & 1) s.r = r.int(5000); if (k & 2) s.s = r.int(86400); if (k & 4) s.kg = r.int(200000) / 100;
      for (let i = 0; i < times; i++) e.sets.push({ ...s });
    }
    if (has & SECS) e.secs = r.int(172800); if (has & DIST) e.m = r.int(1e6);
    if (has & GEARED) for (let n = r.count(12); n > 0; n--) { const g = r.text(10), o = g === 'other' ? { name: r.text(30) || 'Gear', worn: r.get() === 1 } : {}, kg = r.int(70000) / 100; if (g !== 'other' && !Object.hasOwn(GEAR, g)) throw new Stop('newer'); e.gear.push({ g, ...o, kg }); }
    return e;
  });
  if (!items.length) throw new Stop('part');
  return { kind: 'log', name: name || autoName(items), items };
}
function readTimed(r, name) {
  const has = r.get(), w = { kind: has & AMRAP ? 'amrap' : 'time', name: '', rounds: 1, scheme: null, cap: 1200, items: [], vest: 0, note: '' }; if (has > (AMRAP | SCHEME | VEST) || has & AMRAP && has & SCHEME) throw new Stop('newer');
  if (has & AMRAP) w.cap = between(r.int(), 30, 10800);
  else if (has & SCHEME) { w.scheme = Array.from({ length: r.count(30) }, () => between(r.int(), 1, 9999)); if (w.scheme.length < 2) throw new Stop('part'); w.rounds = w.scheme.length; }
  else w.rounds = between(r.int(), 1, 99);
  if (has & VEST) w.vest = r.int(70000) / 100;
  w.items = Array.from({ length: r.count(LIMIT.items) }, () => {
    const k = r.get(); if (k > (OWN | AMOUNT | PARTS | LOAD)) throw new Stop('newer');
    const { mine, ...what } = readWhat(r, k & OWN), u = UNITS[r.int()]; if (!u) throw new Stop('newer');
    let n = k & AMOUNT ? k & PARTS ? r.int(1e8) / 1000 : r.int(1e5) : 0; if (WHOLE.includes(u)) n = Math.round(n);
    return { ...what, n, u, kg: k & LOAD ? r.int(100000) / 100 : 0, ...(mine ? { mine } : {}) };
  });
  if (!w.items.length) throw new Stop('part');
  return { ...w, name: name || autoName(w.items) };
}
const READ = { 1: readGuided, 2: readLog, 3: readTimed };
/** Reads the text of a workout from any source. Copies known fields only, within limits. Returns { w } or { why }. */
export function unpack(text) {
  const d = [...text].map(c => parseInt(c, 32)); if (d.length > LIMIT.digits + 3 || d.some(Number.isNaN)) return { why: 'other' };
  try {
    if (d.length < 8) throw new Stop('part'); if (d[0] > VERSION) throw new Stop('newer');
    const body = d.slice(0, -3); if (check(body).some((v, i) => v !== d[body.length + i])) throw new Stop('part');
    if (!READ[d[1]]) throw new Stop('newer');
    const r = reader(body.slice(2)), name = r.text(50);
    return { w: READ[d[1]](r, name) }; // anything after the workout is ignored, so later versions can add to the end
  } catch (e) { if (e instanceof Stop) return { why: e.why }; throw e; }
}

export const linkFor = code => `${PAGE}#w=${code}`;
/** The workout in a scanned code, a link, or a message with a link in it. The link is only read, never opened. */
export function readCode(text) {
  const t = String(text ?? '').trim(), m = t.match(/myworkout\/?(?:index\.html)?(?:\?[^#\s]*)?#w=([0-9a-v]+)/i) ?? t.match(/^#?w=([0-9a-v]+)$/i);
  return m ? unpack(m[1]) : { why: 'other' };
}
/** The same for the same contents, whatever the workout is called, so adding it twice can be noticed. */
export function idFor(w) {
  let a = 0x811c9dc5, b = 0x1b873593; for (const c of pack({ ...w, name: '' }) ?? JSON.stringify(w)) { const k = c.charCodeAt(0); a = Math.imul(a ^ k, 0x01000193); b = Math.imul(b ^ k, 0x85ebca6b) ^ b >>> 13; }
  return `s-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

const plain = o => o && typeof o === 'object' && !Array.isArray(o);
/** Whether the saved list in a backup is damaged. */
export const badShared = l => l != null && (!Array.isArray(l) || l.some(w => !plain(w) || typeof w.id !== 'string' || typeof w.name !== 'string' || !(w.kind === 'guided' ? Array.isArray(w.blocks) && w.blocks.length && w.blocks.every(b => plain(b) && Array.isArray(b.items) && b.items.length) : w.kind === 'log' && Array.isArray(w.items) && w.items.length && w.items.every(e => plain(e) && typeof e.name === 'string' && Array.isArray(e.sets) && Array.isArray(e.gear) && (!e.mine || plain(e.mine))))));
