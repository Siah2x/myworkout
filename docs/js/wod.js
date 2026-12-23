// Timed workouts: the list, the builder, the stopwatch and high scores.
import { S, save, kgOn, units } from './store.js';
import { KNOWN, UNITS, newWod, known, usualWeights, unitFor, roundsOf, capOf, readScheme, hms, headline, amountText, lineText, scoreText, startClock, stopClock, goOn, elapsed, readTime, readRounds, ranking, verdict, entryFor, wodOf, differs } from './timed.js';
import { EFFORT, GEAR, move, autoName, timeText, loadText, toLoad, fromLoad } from './moves.js';
import { dayStr, fmtDay, relDay, hhmm, clock as timeOfDay } from './dates.js';
import { screens, go, back, refresh, replace, bar, tab, top } from './nav.js';
import { $, html, icon, glass, sheet, toast, num, plural } from './ui.js';
import { level } from './glass.js';
import { tile, box } from './log.js';
import { shareRow, shareWorkout } from './share.js';
import { sound } from './player.js';

const wod = id => S.wods.find(w => w.id === id);
/** The stopwatch, if its workout still exists. */
const clockNow = () => { const w = S.clock && wod(S.clock.wod); return w ? { c: S.clock, w } : null; };
const bestOf = w => ranking(S.history, w)[0]?.h.wod;
const toFront = w => { S.wods = [w, ...S.wods.filter(x => x.id !== w.id)]; };
/** Adds a workout from a friend. If the name is taken, it gets a number. */
export function addWod(w) {
  const names = new Set(S.wods.map(x => x.name.toLowerCase())); let name = w.name; for (let n = 2; names.has(name.toLowerCase()); n++) name = `${w.name.slice(0, 36)} ${n}`;
  const mine = { ...newWod(), ...w, name, id: `w-${Date.now()}` }; toFront(mine); return mine;
}
const FULL = 'This device is out of space for the app. Delete some old photos or make a backup.';

// the running clock
/** What the clock shows: time so far, or time left when there's a limit. k is how much sand has fallen. */
function face(w, c) {
  const cap = capOf(w), ms = c ? elapsed(c, cap) : 0;
  if (cap) return { time: hms(Math.ceil((cap * 1000 - ms) / 1000)), part: '', k: ms / cap / 1000 };
  return { time: hms(ms / 1000), part: `.${Math.floor(ms % 1000 / 100)}`, k: target ? ms / 1000 / target : ms % 6e4 / 6e4 };
}
const put = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
let raf = 0, lastBeep = 0, lock = null, target = 0; // target: the best time so far in seconds, for the sand
function showClock({ c, w }) {
  const all = document.querySelectorAll('[data-clock]'); if (!all.length) return;
  const f = face(w, c); for (const e of all) { put(e, f.time); e.closest('.watch')?.classList.toggle('long', f.time.length > 5); }
  put($('[data-part]'), f.part); $('.watch .glass')?.style.setProperty('--k', level(f.k).toFixed(3));
}
function loop() {
  raf = 0; const now = clockNow(); if (!now?.c.on) return;
  const cap = capOf(now.w), left = cap && Math.ceil(cap - elapsed(now.c, 0) / 1000);
  if (cap && left <= 0) return timeUp(now, -left);
  if (cap && left <= 3 && left !== lastBeep) sound.beep(660, 110);
  lastBeep = left; showClock(now); raf = requestAnimationFrame(loop);
}
const run = () => { raf ||= requestAnimationFrame(loop); };
function timeUp({ c, w }, late) {
  S.clock = stopClock(c, w.cap); save(); awake(false);
  if (late < 2) [523, 659, 784].forEach((f, k) => setTimeout(() => sound.beep(f, 220), k * 170));
  if (['wod', 'wods', 'home', 'train'].includes(top().name)) refresh();
}
/** Keeps the screen on while the stopwatch runs. */
async function awake(on) {
  try {
    if (on && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen');
    if (!on || !S.clock?.on) { const l = lock; lock = null; await l?.release(); }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && clockNow()?.c.on) { awake(true); run(); } });
/** After the app starts: goes back to a stopwatch that's still running. */
export function resumeClock() {
  const now = clockNow(); if (!now?.c.on) return;
  run(); awake(true); if (elapsed(now.c) < 3 * 36e5) go('wod', { id: now.w.id });
}
export const openTimed = () => { const now = clockNow(); if (now) go('wod', { id: now.w.id }); else go('wods'); };

// pieces for other screens
const link = id => JSON.stringify({ id });
/** The stopwatch on Today and Workouts, while there's a time that isn't posted. */
export function clockCard() {
  const now = clockNow(); if (!now) return ''; const { w, c } = now; if (c.on) run();
  return html`<button class="card row wide" data-do="go" data-to="wod" data-p="${link(w.id)}"><span class="tile" aria-hidden="true">${icon('clock')}</span><span class="grow"><span class="strong clip">${w.name}</span><span class="small muted">${!c.on ? 'Stopped, not posted yet' : capOf(w) ? 'Time left' : 'Stopwatch running'}</span></span><span class="num accent" style="font-size:28px" data-clock>${face(w, c).time}</span>${icon('next')}</button>`;
}
function wodRow(w) {
  const s = bestOf(w);
  return html`<button class="li" data-do="go" data-to="wod" data-p="${link(w.id)}">${tile(move(w.items[0].id))}<span class="grow"><span class="strong">${w.name}</span><br><span class="small muted clip">${headline(w)}: ${w.items.map(i => i.name).join(', ')}</span></span>${s ? html`<span class="right"><span class="strong">${s.kind === 'amrap' ? `${s.rounds}${s.reps ? ` + ${s.reps}` : ''}` : scoreText(s)}</span><br><span class="small muted">best</span></span>` : icon('next')}</button>`;
}
/** The part of the Workouts tab about timed workouts. */
export const timedPart = () => html`<div class="row between base"><h2>Timed workouts</h2>${S.wods.length ? html`<button class="btn text sm" data-do="go" data-to="wods">${S.wods.length > 3 ? `See all ${S.wods.length}` : 'Add or see all'}</button>` : ''}</div>
  <div class="card list">${S.wods.length ? S.wods.slice(0, 3).map(wodRow) : html`<button class="li" data-do="go" data-to="wods"><span class="tile" aria-hidden="true">${icon('clock')}</span><span class="grow"><span class="strong">Race the stopwatch</span><br><span class="small muted">Build a workout, time it and keep your high scores. Good for CrossFit training.</span></span>${icon('next')}</button>`}</div>`;
/** A score in the log, with the way back to its high scores. */
export const scoreCard = h => { const w = wod(h.wod.id), p = w && ranking(S.history, w).find(x => x.h.id === h.id)?.place; return html`<section class="card row"><span class="grow"><span class="num" style="font-size:28px">${scoreText(h.wod)}</span><br><span class="small muted">${headline(wodOf(h))}${p === 1 ? ' · your best' : p ? ` · number ${p} on your list` : ''}</span></span>${w ? html`<button class="btn soft sm" data-do="go" data-to="wod" data-p="${link(w.id)}">High scores</button>` : ''}</section>`; };
export const hasWod = h => !!h.wod && !!wod(h.wod.id);

// all timed workouts
screens.wods = {
  view() {
    const d = S.wodDraft?.items.length ? S.wodDraft : null, names = new Set(S.wods.map(w => w.name.toLowerCase())), more = KNOWN.filter(k => !names.has(k.name.toLowerCase()));
    return html`${bar('Timed workouts')}<div class="scroll"><div class="col">${clockCard()}
      ${S.wods.length ? html`<div class="card list">${S.wods.map(wodRow)}</div>` : html`<section class="note"><h2>Race the stopwatch</h2><p>Build a workout, start the clock, and post your score. Next time, try to beat it.</p></section>`}
      ${d ? html`<section class="card row"><button class="row grow" data-do="draft"><span class="tile" aria-hidden="true">${icon('edit')}</span><span class="grow"><span class="strong">${d.name.trim() || 'Unfinished workout'}</span><br><span class="small muted clip">Not saved yet: ${d.items.map(i => i.name).join(', ')}</span></span></button><button class="icon" data-do="toss" aria-label="Throw the unfinished workout away">${icon('trash')}</button></section>` : ''}
      <button class="btn fill wide" data-do="${d ? 'draft' : 'build'}">${d ? 'Go on building' : html`${icon('plus')}Build a workout`}</button>
      ${more.length ? html`<h2>Or start from a well-known one</h2><p class="small muted">You can change the weights and everything else before you save it.</p><div class="card list">${more.map(k => { const w = known(k.key, S.you.sex, units()); return html`<button class="li" data-do="known" data-id="${k.key}"><span class="grow"><span class="strong">${w.name}</span><br><span class="small muted">${headline(w)}: ${w.items.map(i => lineText({ ...w, scheme: null }, { ...i, kg: 0 })).join(', ')}</span></span>${icon('plus')}</button>`; })}</div>` : ''}
      <p class="small muted">Working against the clock is hard on the body. Learn a movement before you rush it, start lighter than you think, and stop if something hurts.</p></div></div>`;
  },
  do: {
    build() { S.wodDraft = null; go('wodedit', { d: newWod() }); }, draft: () => go('wodedit', { d: S.wodDraft }),
    known: b => go('wodedit', { d: { ...known(b.dataset.id, S.you.sex, units()), _from: b.dataset.id } }),
    toss() { const d = S.wodDraft; S.wodDraft = null; save(); refresh(); toast('Thrown away', 'Undo', () => { S.wodDraft = d; save(); refresh(); }); },
  },
};

// the builder
const POP = ['thruster', 'pullup', 'burpee', 'run', 'rower', 'squat', 'pushup', 'wallball', 'boxjump', 'kbswing', 'deadlift', 'dubs', 'situp', 'ttb', 'powerclean', 'cj', 'snatch', 'airbike'];
const SCHEMES = [[21, 15, 9], [15, 12, 9], [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], [50, 40, 30, 20, 10]], CAPS = [7, 10, 12, 15, 20];
const keep = d => { if (!d.id && !d._from) S.wodDraft = d; save(); };
const clean = d => { const o = Object.fromEntries(Object.entries(d).filter(([k]) => k[0] !== '_')); return structuredClone({ ...o, name: d.name.trim() || autoName(d.items), note: d.note.trim(), scheme: d.kind === 'time' ? d.scheme : null, rounds: d.kind === 'time' ? roundsOf(d) : 1 }); };
const schemeText = d => d._scheme ?? d.scheme.join('-');
function itemCard(d, i, k) {
  const m = move(i.id), u = units(), by = d.kind === 'time' && d.scheme && i.u === 'r';
  return html`<section class="card ent open"><div class="row"><span class="row grow">${tile(m)}<h3 class="grow">${i.name}</h3></span><button class="icon" data-do="up" data-k="${k}" aria-label="Move ${i.name} up" ${k ? '' : 'disabled'}><span style="transform:rotate(180deg);display:grid">${icon('down')}</span></button><button class="icon" data-do="drop" data-k="${k}" aria-label="Remove ${i.name}">${icon('trash')}</button></div>
    <div class="three amt">${box(by ? 'Each round' : 'Amount', 'n', i.n, k, { ph: by ? `${d.scheme[0]}…` : '', say: `${i.name}, amount` })}<label class="f">Unit<span class="inbox has"><select class="in" name="u" data-k="${k}">${Object.entries(UNITS).map(([v, l]) => html`<option value="${v}" ${v === i.u ? 'selected' : ''}>${l}</option>`)}</select><span class="unit">${icon('down')}</span></span></label>${box('Weight', 'kg', i.kg ? toLoad(i.kg, u) : '', k, { unit: u.load, flip: true, say: `${i.name}, weight` })}</div></section>`;
}
screens.wodedit = {
  view({ d }) {
    const u = units(), time = d.kind === 'time', usual = d._from && usualWeights(d._from, u);
    return html`${bar(d.id ? 'Edit workout' : 'Build a workout')}<div class="scroll"><div class="col">
      <label class="f">Name<input class="in" name="name" maxlength="40" value="${d.name}" placeholder="${d.items.length ? autoName(d.items) : 'e.g. Saturday sprint'}" autocomplete="off"></label>
      <div class="f">How is it scored?<div class="seg">${[['time', 'Fastest time'], ['amrap', 'Most rounds']].map(([k, l]) => html`<button data-do="kind" data-v="${k}" aria-pressed="${k === d.kind}">${l}</button>`)}</div><span class="small">${time ? 'Do all of it as fast as you can.' : 'As many rounds as possible before the time runs out (AMRAP).'}</span></div>
      ${time ? html`<div class="f">Rounds<div class="row wrap gap8"><span class="step cut"><button class="icon" data-do="rounds" data-v="-1" aria-label="One round less" ${d.scheme || d.rounds < 2 ? 'disabled' : ''}>${icon('minus')}</button><output>${roundsOf(d)}</output><button class="icon" data-do="rounds" data-v="1" aria-label="One round more" ${d.scheme ? 'disabled' : ''}>${icon('plus')}</button></span><button class="chip" data-do="vary" aria-pressed="${!!d.scheme}">Reps change each round</button></div></div>
        ${d.scheme ? html`<label class="f">Reps in each round<input class="in" name="scheme" value="${schemeText(d)}" placeholder="21-15-9" maxlength="120" autocomplete="off" autocorrect="off" aria-invalid="${!readScheme(schemeText(d))}"></label><div class="chips slide">${SCHEMES.map(s => html`<button class="chip" data-do="scheme" data-v="${s.join('-')}" aria-pressed="${s.join() === d.scheme.join()}">${s.length > 5 ? `${s[0]} down to ${s.at(-1)}` : s.join('-')}</button>`)}</div><p class="small muted">Movements with no amount follow this. Type an amount to keep one the same every round.</p>` : ''}`
        : html`<label class="f">Time limit in minutes<input class="in" name="cap" inputmode="decimal" maxlength="5" value="${d._cap ?? +(d.cap / 60).toFixed(2)}" autocomplete="off" aria-invalid="${d._cap != null}"></label><div class="chips slide">${CAPS.map(v => html`<button class="chip" data-do="cap" data-v="${v}" aria-pressed="${d.cap === v * 60}">${v} min</button>`)}</div>`}
      <h2>Movements${roundsOf(d) > 1 || !time ? ' in a round' : ''}</h2>${usual ? html`<p class="small muted">${usual} Pick what you can move well.</p>` : ''}
      ${d.items.map((i, k) => itemCard(d, i, k))}
      <button class="btn ${d.items.length ? 'line' : 'fill'} wide" data-do="add">${icon('plus')}${d.items.length ? 'Add another movement' : 'Add a movement'}</button>
      ${d.vest ? html`<section class="card row"><span class="grow"><span class="strong">Weighted vest</span><br><span class="small muted">worn the whole time</span></span><span style="width:124px;display:flex">${box('', 'vest', d._vest ? '' : toLoad(d.vest, u), 'all', { unit: u.load, flip: true, say: 'Weighted vest' })}</span><button class="icon" data-do="novest" aria-label="Remove the weighted vest">${icon('close')}</button></section>` : html`<div class="chips"><button class="chip add" data-do="vest">${icon('plus')}Weighted vest</button></div>`}
      <label class="f">Notes (optional)<textarea class="in" name="note" maxlength="300">${d.note}</textarea></label>
      ${d.id ? html`<button class="btn danger wide" data-do="del">${icon('trash')}Delete this workout</button>` : ''}</div></div>
      <div class="foot"><button class="btn fill wide" data-do="save">Save</button></div>`;
  },
  ready(el, { d }) { d._was ??= d.id ? JSON.stringify(clean(d)) : ''; if (d._n < d.items.length) $('.col', el).querySelectorAll('.ent')[d._n]?.scrollIntoView({ block: 'center' }); d._n = d.items.length; },
  hold({ d }) { if (!d.id || JSON.stringify(clean(d)) === d._was) return false; askLeave(d); return true; },
  on: {
    'input:name': (el, { d }) => { d.name = el.value; keep(d); }, 'input:note': (el, { d }) => { d.note = el.value; keep(d); },
    'input:scheme'(el, { d }) { const s = readScheme(el.value); el.setAttribute('aria-invalid', String(!s)); d._scheme = el.value; if (s) d.scheme = s; keep(d); put($('.step output'), String(roundsOf(d))); },
    'input:cap'(el, { d }) { const v = num(el.value), good = v >= .5 && v <= 180; el.setAttribute('aria-invalid', String(!good)); if (good) { d.cap = Math.round(v * 60); delete d._cap; } else d._cap = el.value; keep(d); },
    'input:v'(el, { d }) {
      const { f, k } = el.dataset, i = d.items[k], v = el.value.trim() ? num(el.value) : 0, bad = !(v >= 0 && v <= (f === 'n' ? 1e5 : 2000)) || f === 'n' && !Number.isInteger(v) && ['r', 'cal', 's'].includes(i.u);
      el.setAttribute('aria-invalid', String(bad)); if (bad) return;
      if (f === 'vest') { if (v) { d.vest = fromLoad(v, units()); delete d._vest; } else d._vest = true; } else i[f] = f === 'kg' ? fromLoad(v, units()) : v;
      keep(d);
    },
    'change:u'(el, { d }) { const i = d.items[el.dataset.k]; i.u = el.value; if (['r', 'cal', 's'].includes(i.u)) i.n = Math.round(i.n); keep(d); refresh(); },
  },
  do: {
    kind(b, { d }) { d.kind = b.dataset.v; keep(d); refresh(); },
    rounds(b, { d }) { d.rounds = Math.min(99, Math.max(1, d.rounds + Number(b.dataset.v))); keep(d); refresh(); },
    vary(_, { d }) { d.scheme = d.scheme ? null : [...SCHEMES[0]]; delete d._scheme; keep(d); refresh(); }, scheme(b, { d }) { d.scheme = readScheme(b.dataset.v); delete d._scheme; keep(d); refresh(); },
    cap(b, { d }) { d.cap = b.dataset.v * 60; delete d._cap; keep(d); refresh(); },
    add: (_, { d }) => go('pick', { d: { items: d.items, day: dayStr(), title: 'Add a movement', first: POP, add: m => { d.items.push({ id: m.id, name: m.name, n: 0, u: unitFor(m), kg: 0 }); keep(d); } } }),
    up(b, { d }) { const k = Number(b.dataset.k); d.items.splice(k - 1, 0, ...d.items.splice(k, 1)); keep(d); refresh(); $(`[data-do=up][data-k="${k - 1}"]:not(:disabled)`)?.focus({ preventScroll: true }); },
    drop(b, { d }) { const k = Number(b.dataset.k), [i] = d.items.splice(k, 1); keep(d); refresh(); toast(`${i.name} removed`, 'Undo', () => { d.items.splice(k, 0, i); keep(d); if (top().p.d === d) refresh(); }); },
    unit() { S.settings.load = units().load === 'lb' ? 'kg' : 'lb'; save(); refresh(); },
    vest(_, { d }) { const u = units(); d.vest = S.lastGear.vest || fromLoad(GEAR.vest[u.load], u); delete d._vest; keep(d); refresh(); const f = $('[data-f=vest]'); f.focus({ preventScroll: true }); f.select(); f.scrollIntoView({ block: 'center' }); }, novest(_, { d }) { d.vest = 0; keep(d); refresh(); },
    save: (_, { d }) => saveWod(d),
    del(_, { d }) {
      const w = wod(d.id), was = [S.wods, S.clock], n = ranking(S.history, w).length; S.wods = S.wods.filter(x => x !== w); if (S.clock?.wod === w.id) S.clock = null; save(); tab('train');
      toast(`${w.name} deleted.${n ? ' What you did stays in your log.' : ''}`, 'Undo', () => { [S.wods, S.clock] = was; save(); refresh(); });
    },
  },
};
async function askLeave(d) {
  const a = await sheet('Keep your changes?', html`<button class="btn fill wide" data-do="a" data-v="save">Save changes</button><button class="btn danger wide" data-do="a" data-v="no">Throw them away</button>`, { a: (b, c) => c(b.dataset.v) });
  if (a === 'save') saveWod(d); if (a === 'no') { d._was = JSON.stringify(clean(d)); back(); }
}
async function saveWod(d) {
  if (!d.items.length) return toast('Add a movement first.');
  const wrong = $('#screen [aria-invalid="true"]'); if (wrong) { wrong.focus(); wrong.scrollIntoView({ block: 'center' }); return toast(wrong.name === 'scheme' ? 'Write the reps like 21-15-9.' : wrong.name === 'cap' ? 'Enter a time limit from 0.5 to 180 minutes.' : 'Check the number in red.'); }
  if (d._vest) d.vest = 0;
  const w = clean(d), old = wod(d.id), n = old ? S.history.filter(h => h.wod?.id === old.id).length : 0; let copy = !old;
  if (n && differs(old, w)) {
    const same = old.kind === w.kind && (w.kind === 'time' || old.cap === w.cap);
    const a = await sheet('This changes the workout', html`<p>${plural(n, 'score')} came from the old version, so ${n === 1 ? 'it' : 'they'} can’t be compared fairly with new ones.</p><button class="btn fill wide" data-do="a" data-v="new">Save as a new workout</button>${same ? html`<button class="btn line wide" data-do="a" data-v="same">Change it and keep the ${n === 1 ? 'score' : 'scores'}</button>` : ''}`, { a: (b, c) => c(b.dataset.v) });
    if (!a) return; copy = a === 'new';
  }
  if (w.vest) S.lastGear.vest = w.vest;
  if (copy) { w.id = `w-${Date.now()}`; if (old && w.name === old.name) w.name = `${old.name.slice(0, 36)} 2`; toFront(w); if (!d.id && !d._from) S.wodDraft = null; } else S.wods = S.wods.map(x => x.id === w.id ? w : x);
  const ok = save(); if (copy) replace('wod', { id: w.id }); else { d._was = JSON.stringify(clean(d)); back(); }
  toast(ok ? 'Workout saved' : FULL);
}

// one workout: stopwatch, what to do, high scores
let tapped = 0;
/** True for the second tap of a double tap, which would hit the button that replaced the first one. */
const twice = () => { const t = performance.now(), quick = t - tapped < 450; tapped = t; return quick; };
const main = () => $('#screen .foot .fill, #screen .foot .sand')?.focus({ preventScroll: true });
function watch(w, c, top1) {
  target = top1?.secs ?? 0; const f = face(w, c), cap = capOf(w), over = c && cap && elapsed(c, cap) >= cap * 1000, long = c?.on && !cap && elapsed(c) > 3 * 36e5, count = c && (cap || roundsOf(w) > 1);
  const say = !c ? cap ? 'Time limit' : 'Stopwatch' : over ? 'Time’s up' : c.on ? cap ? 'Time left' : 'Running' : cap ? 'Stopped, time left' : 'Stopped';
  const sub = long ? `Running since ${relDay(dayStr(new Date(c.began))).toLowerCase()}, ${timeOfDay(hhmm(new Date(c.began)))}. If you forgot to stop it, stop it now and type the right time.` : c && !c.on ? over ? 'Post your rounds, plus any reps after the last full round.' : 'Go on, or post it. You can change it first.' : cap ? top1 ? `Your best: ${scoreText(top1)}` : 'The clock counts down and beeps at the end.' : top1 ? `The sand runs out at your best, ${scoreText(top1)}.` : 'It keeps the right time if your phone locks.';
  return html`<section class="today watch ${f.time.length > 5 ? 'long' : ''}"><div class="row"><div class="grow"><p class="kick">${say}</p><div class="num time" role="timer" aria-label="${cap ? 'Time left' : 'Time'}"><span data-clock>${f.time}</span>${c ? html`<span class="part" data-part aria-hidden="true">${f.part}</span>` : ''}</div></div>${glass(c ? f.k : cap ? 0 : .04, { cls: `side ${c?.on ? 'run' : ''}` })}</div><p class="small">${sub}</p>
    ${count ? html`<div class="row between"><span class="strong">${cap ? plural(c.rounds, 'round') : `${c.rounds} of ${plural(roundsOf(w), 'round')}`} done</span><span class="row gap8"><button class="icon" data-do="lap" data-v="-1" aria-label="One round less" ${c.rounds ? '' : 'disabled'}>${icon('minus')}</button><button class="btn ghost" data-do="lap" data-v="1" ${!cap && c.rounds >= roundsOf(w) ? 'disabled' : ''}>${icon('plus')}Round</button></span></div>` : ''}
    ${c && !c.on ? html`<div class="row acts">${cap ? html`<span></span>` : html`<button class="btn text" data-do="post" data-v="edit">${icon('edit')}Change the time</button>`}<button class="btn text" data-do="reset">${icon('repeat')}Reset</button></div>` : ''}</section>`;
}
const vsBest = (v, h) => h.wod.kind === 'time' ? `${timeText(v.by)} ${v.is === 'best' ? 'faster than your old best of' : 'slower than your best of'} ${scoreText(v.old.wod)}.` : `Your ${v.is === 'best' ? 'old ' : ''}best was ${scoreText(v.old.wod)}.`;
function posted(h, list) {
  const v = verdict(h, list), score = scoreText(h.wod);
  const t = v.is === 'first' ? ['First score posted', `${score}. That’s the one to beat.`] : v.is === 'best' ? ['New best!', `${score}. ${vsBest(v, h)}`] : v.is === 'tie' ? ['You matched your best', `${score}, the same as before.`] : [`Posted: number ${v.place} of ${list.length}`, `${score}. ${vsBest(v, h)}`];
  return html`<section class="${v.is === 'off' ? 'card' : 'note'} row" role="status">${v.is === 'off' ? '' : glass(1, { cls: 'mid pour' })}<div class="grow"><h2>${t[0]}</h2><p>${t[1]}</p></div></section>`;
}
screens.wod = {
  view(p) {
    const w = wod(p.id); if (!w) return html`${bar('Workout')}<div class="col"><p>This workout was deleted.</p></div>`;
    const u = units(), c = S.clock?.wod === w.id ? S.clock : null, list = ranking(S.history, w), just = p.just && S.history.find(h => h.id === p.just), over = c && capOf(w) && elapsed(c, w.cap) >= w.cap * 1000, shown = p.all ? list : list.slice(0, 10);
    return html`${bar(w.name, c ? '' : html`<button class="icon" data-do="edit" aria-label="Edit this workout">${icon('edit')}</button>`)}<div class="scroll"><div class="col">
      ${just ? posted(just, list) : ''}${watch(w, c, list[0]?.h.wod)}
      <h2>${headline(w)}</h2><div class="card list">${w.items.map(i => html`<div class="li rest"><span class="grow"><span class="strong">${amountText(w, i)}</span> ${i.name}</span>${i.kg ? html`<span class="right">${loadText(i.kg, u)}</span>` : ''}</div>`)}${w.vest ? html`<div class="li rest"><span class="grow">Weighted vest</span><span class="right">${loadText(w.vest, u)}</span></div>` : ''}</div>${w.note ? html`<p class="small muted">${w.note}</p>` : ''}${c ? '' : shareRow(w)}
      <div class="row between base"><h2>High scores</h2><button class="btn text sm" data-do="hand">${icon('plus')}Add by hand</button></div>
      ${list.length ? html`<div class="card list">${shown.map(({ h, place }) => { const day = h.day === dayStr() ? 'Today' : fmtDay(h.day, { day: 'numeric', month: 'short', year: 'numeric' }), score = scoreText(h.wod); return html`<button class="li" data-do="score" data-id="${h.id}" aria-label="Number ${place}: ${score}, ${day}${h.note ? `, ${h.note}` : ''}. Change it"><span class="place ${place === 1 ? 'first' : ''}">${place}</span><span class="grow"><span class="num score">${score}</span>${place === 1 ? html` <span class="tagged ok">best</span>` : ''}<br><span class="small muted clip">${[day, h.note].filter(Boolean).join(' · ')}</span></span><span class="muted" style="display:grid">${icon('edit')}</span></button>`; })}</div>${list.length > shown.length ? html`<button class="btn text" data-do="all">Show all ${list.length}</button>` : ''}` : html`<p class="card muted">No scores yet. They stay on this device unless you send them with your log.</p>`}</div></div>
      <div class="foot">${!c ? html`<button class="btn sand big wide" data-do="start">${icon('play')}Start</button>` : c.on ? html`<button class="btn fill big wide" data-do="stop">Stop</button>` : html`${over ? '' : html`<button class="btn line big grow" data-do="start">Go on</button>`}<button class="btn fill big grow" data-do="post">Post score</button>`}</div>`;
  },
  ready(_, { id }) { if (S.clock?.wod === id && S.clock.on) run(); },
  leave(p) { p.just = 0; if (S.clock?.wod === p.id && S.clock.on) toast('The stopwatch keeps running'); },
  do: {
    share: (_, { id }) => shareWorkout(wod(id)), edit: (_, { id }) => go('wodedit', { d: { ...newWod(), ...structuredClone(wod(id)) } }), all(_, p) { p.all = true; refresh(); },
    async start(_, p) {
      if (twice()) return; const w = wod(p.id), other = clockNow(), mine = other?.w === w && other.c;
      if (other && !mine) {
        const a = await sheet(`${other.w.name} is on the stopwatch`, html`<p>${other.c.on ? 'It’s still running.' : 'You stopped it, but didn’t post the score.'}</p><button class="btn fill wide" data-do="a" data-v="go">Go to ${other.w.name}</button><button class="btn danger wide" data-do="a" data-v="new">Clear it and start ${w.name}</button>`, { a: (b, c) => c(b.dataset.v) });
        if (a === 'go') return go('wod', { id: other.w.id }); if (a !== 'new') return;
      }
      S.clock = mine ? goOn(mine) : startClock(w.id); p.just = 0; if (capOf(w)) sound.unlock();
      if (!save()) toast(FULL); awake(true); refresh(); $('#screen .scroll').scrollTop = 0; main();
    },
    stop(_, { id }) { if (twice()) return; const w = wod(id); S.clock = stopClock(S.clock, capOf(w)); save(); awake(false); refresh(); $('#screen .scroll').scrollTop = 0; main(); },
    lap(b, { id }) { const up = Number(b.dataset.v); if (up > 0 && twice()) return; S.clock.rounds = Math.max(0, S.clock.rounds + up); save(); refresh(); $(`[data-do=lap][data-v="${up}"]:not(:disabled)`)?.focus({ preventScroll: true }); },
    reset(_, p) { const c = S.clock; S.clock = null; save(); refresh(); main(); toast('Stopwatch reset', 'Undo', () => { if (S.clock) return; S.clock = c; save(); if (top().p === p) refresh(); }); },
    async post(b, p) { if (twice()) return; const w = wod(p.id), c = S.clock, r = await scoreSheet(w, { c, edit: !!b.dataset.v }); if (r && S.clock === c) postScore(w, r, p, c); },
    async hand(_, p) { const w = wod(p.id), r = await scoreSheet(w, {}); if (r) postScore(w, r, p); },
    async score(b) { await editScore(S.history.find(h => h.id === Number(b.dataset.id))); },
  },
};

// posting and changing scores
/** Asks for the score. c is the stopwatch it comes from, h a posted score to change. Resolves with the values, 'del', or nothing. */
function scoreSheet(w, { c, h, edit }) {
  const time = w.kind === 'time', cap = capOf(w), secs = h ? h.wod.secs : c ? Math.floor(elapsed(c, cap) / 1000) : 0, s = h?.wod, today = dayStr(); let eff = s?.eff ?? 2;
  const cell = (name, label, v) => html`<label class="f">${label}<input class="in huge" name="${name}" inputmode="numeric" maxlength="8" autocomplete="off" value="${v}" placeholder="0"></label>`;
  return sheet(h ? 'Change this score' : 'Post your score', html`<form class="stack">
    <div class="row top">${time ? html`${cell('min', 'Minutes', secs ? Math.floor(secs / 60) : '')}${cell('sec', 'Seconds', secs ? String(secs % 60).padStart(2, '0') : '')}` : html`${cell('rounds', 'Full rounds', s?.rounds ?? (c?.rounds || ''))}${cell('reps', 'Extra reps', s?.reps || '')}`}</div>
    ${c && time ? html`<p class="small muted">The stopwatch says ${hms(secs)}. Change it if you started late or forgot to stop.</p>` : !time && c && secs < cap ? html`<p class="small muted">You stopped after ${timeText(secs)} of ${timeText(cap)}.</p>` : ''}<p class="small hot" id="err" role="alert"></p>
    <label class="f">Day<input class="in" type="date" name="day" value="${h?.day ?? (c ? dayStr(new Date(c.began)) : today)}" max="${today}"></label>
    <div class="f">Effort, for the calories burned<div class="seg">${EFFORT.map((l, i) => html`<button type="button" data-do="eff" data-v="${i}" aria-pressed="${i === eff}">${l}</button>`)}</div></div>
    <label class="f">Note (optional)<input class="in" name="note" maxlength="200" value="${h?.note ?? ''}" placeholder="e.g. used a lighter bar" autocomplete="off"></label>
    <button class="btn fill wide">${h ? 'Save' : 'Post to my high scores'}</button>${h ? html`<button type="button" class="btn danger wide" data-do="del">${icon('trash')}Delete this score</button>` : html`<p class="small muted">It also goes in your log as a workout. Posting doesn’t send it to anyone.</p>`}</form>`, {
    eff: (b, _, d) => { eff = Number(b.dataset.v); d.querySelectorAll('[data-do=eff]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }, del: (_, close) => close('del'),
    submit(f, close, d) {
      const e = f.elements, r = time ? readTime(e.min.value, e.sec.value) : readRounds(e.rounds.value, e.reps.value, w), day = e.day.value;
      for (const x of f.querySelectorAll('.huge')) x.setAttribute('aria-invalid', String(x.name === r.at)); $('#err', d).textContent = r.err ?? '';
      if (r.err) return e[r.at].focus();
      if (!day || day > today) { $('#err', d).textContent = 'Pick today or an earlier day.'; return e.day.focus(); }
      close({ ...r, secs: time ? r.secs : h || c ? secs : cap, eff, day, note: e.note.value.trim() });
    },
  }, d => { if (edit || !c && !h) $('.huge', d).focus({ preventScroll: true }); });
}
const insert = h => { S.history = [...S.history.filter(x => x.id !== h.id), h].sort((a, b) => a.id - b.id); };
function postScore(w, r, p, c = null) {
  const was = S.wods, h = entryFor(w, { ...r, time: hhmm(c ? new Date(c.began) : undefined) }, kgOn(r.day), null, Math.max(Date.now(), (S.history.at(-1)?.id ?? 0) + 1));
  insert(h); toFront(w); if (c) S.clock = null; p.just = h.id; const ok = save(); refresh(); $('#screen .scroll').scrollTop = 0;
  if (!ok) return toast(FULL);
  toast('Score posted', 'Undo', () => { S.history = S.history.filter(x => x.id !== h.id); S.wods = was; if (c && !S.clock) S.clock = c; p.just = 0; save(); refresh(); });
}
/** Changes or deletes a posted score, here or from the log. Resolves with 'del' if it's gone. */
export async function editScore(h) {
  const w = wodOf(h), r = await scoreSheet(w, { h }); if (!r) return;
  const undo = () => { insert(h); save(); refresh(); };
  if (r === 'del') { S.history = S.history.filter(x => x.id !== h.id); save(); refresh(); toast('Score deleted, here and in your log', 'Undo', undo); return r; }
  insert(entryFor(w, { ...r, time: h.time }, kgOn(r.day), h)); const ok = save(); refresh(); if (ok) toast('Score changed', 'Undo', undo); else toast(FULL);
}
