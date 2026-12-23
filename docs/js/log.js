// Logging workouts: activity picker, editor, past workouts and the + menu.
import { S, save, kgOn, units, workout } from './store.js';
import { CATS, EFFORT, GEAR, move, allMoves, searchMoves, burn, totals, volume, wornKg, isWorn, gearName, gearText, entryText, setsText, timeText, paceText, loadText, toLoad, fromLoad, toDist, fromDist, distUnit, autoName } from './moves.js';
import { dayStr, relDay, fmtDay, clock, hhmm } from './dates.js';
import { screens, go, back, refresh, replace, bar, tab, top, useAdd } from './nav.js';
import { $, html, icon, fig, sheet, toast, int, num, clamp, plural, share, animate } from './ui.js';
import { EX } from './exercises.js';
import { weightSheet } from './progress.js';
import { foodFrom } from './food.js';
import { startAgain } from './workouts.js';
import { shareWorkout } from './share.js';
import { openTimed, scoreCard, editScore, hasWod } from './wod.js';
import { scoreText, wodOf } from './timed.js';

const POPULAR = ['walk', 'run', 'bike', 'weights', 'squat', 'pushup', 'yoga', 'swim'];
const FEEL = { easy: 'Too easy', right: 'Just right', hard: 'Too hard' };
export const tile = m => m?.ex ? html`<span class="tile" aria-hidden="true">${fig(m.ex, true)}</span>` : html`<span class="tile" aria-hidden="true">${m?.icon || '🏅'}</span>`;
export const kcalText = h => h.kcal ? `${h.own ? '' : '~'}${int(h.kcal)} kcal` : '';

// drafts
const blank = () => ({ id: 0, day: dayStr(), time: hhmm(), name: '', note: '', items: [], total: 0, own: 0, open: 0 });
const entry = m => ({ id: m.id, name: m.name, sets: m.t === 's' ? [{}, {}, {}] : [], secs: 0, m: 0, eff: 1, gear: [], note: '', ...(m.mine ? { met: m.met } : {}) });
/** Fills in what a saved entry leaves out, so it can be edited. */
const reopen = e => ({ secs: 0, m: 0, eff: 1, gear: [], note: '', ...structuredClone(e), sets: e.sets?.length ? structuredClone(e.sets) : move(e.id)?.t === 's' ? [{}, {}, {}] : [] });
const copyItems = items => (items ?? []).map(e => ({ ...reopen(e), own: 0 }));
const keep = d => { if (!d.id) S.draft = d; save(); };

/** The unfinished workout, or a new one. Asks first if the unfinished one is from another day. */
async function current() {
  toast(''); const d = S.draft;
  if (!d?.items.length) return S.draft = blank();
  if (d.day === dayStr()) return d;
  const a = await sheet('You have an unfinished workout', html`<p>${autoName(d.items)}, from ${relDay(d.day).toLowerCase()}.</p><button class="btn fill wide" data-do="a" data-v="old">Go on with it</button><button class="btn line wide" data-do="a" data-v="new">Start a new one</button>`, { a: (b, c) => c(b.dataset.v) });
  return a === 'old' ? d : a === 'new' ? S.draft = blank() : null;
}
/** Opens the log, with an activity already added if one is given. */
export async function startLog(id) {
  const d = await current(); if (!d) return;
  if (id && move(id)) { d.open = d.items.push(entry(move(id))) - 1; keep(d); }
  if (d.items.length) go('log', { d }); else go('pick', { d, first: true });
}
export async function logAgain(h) {
  const d = await current(); if (!d) return;
  if (!d.items.length) d.name = h.named ? h.name : '';
  d.open = d.items.length; d.items.push(...copyItems(h.items)); if (d.items.length > d.open + 1) d.open = -1;
  keep(d); go('log', { d });
}
/** Activities to offer first: favorites, then what was logged lately, then common ones. */
export function usuals(max) {
  const ids = [...S.favs]; for (const h of [...S.history].reverse().slice(0, 60)) for (const e of h.items ?? []) ids.push(e.id);
  return [...new Set([...ids, ...POPULAR])].map(move).filter(Boolean).slice(0, max);
}
/** The last few different workouts that were logged. */
export const recentLogs = max => { const seen = new Set(); return [...S.history].filter(h => h.log && !h.wod).sort((a, b) => a.day + a.time < b.day + b.time ? 1 : -1).filter(h => { const k = h.items.map(e => e.id).join(); return !seen.has(k) && seen.add(k); }).slice(0, max); };
const lastTime = (id, not) => { for (const h of [...S.history].reverse()) if (h.id !== not) for (const e of h.items ?? []) if (e.id === id && (e.sets?.length || e.secs || e.m)) return e; };

// picking an activity
let q = '', cat = '';
const catsNow = () => ({ '': 'Popular', ...(S.myMoves.length ? { mine: 'Mine' } : {}), ...CATS });
function row(m, d) {
  const kg = kgOn(d.day), on = d.items.some(e => e.id === m.id), sub = m.ex && m.t === 's' ? [EX[m.ex].muscles.split(' · ')[0], ''] : [m.mine ? 'Yours' : CATS[m.cat], m.t === 's' ? '' : `~${int(m.met[1] * kg / 2)} kcal / 30 min`];
  return html`<div class="li"><button class="row grow" data-do="pick" data-id="${m.id}">${tile(m)}<span class="grow"><span class="strong">${m.name}</span><br><span class="small muted">${sub.filter(Boolean).join(' · ')}</span></span></button>${m.mine ? html`<button class="icon" data-do="edit" data-id="${m.id}" aria-label="Edit ${m.name}">${icon('edit')}</button>` : ''}<button class="icon ${on ? 'on' : 'ringed'}" data-do="plus" data-id="${m.id}" aria-label="${on ? 'Added' : `Add ${m.name} and keep looking`}">${icon(on ? 'check' : 'plus')}</button></div>`;
}
function found(d) {
  if (q.trim()) {
    const r = searchMoves(q);
    return html`${r.length ? html`<div class="card list">${r.map(m => row(m, d))}</div>` : html`<p class="muted">Nothing called “${q.trim()}” yet.</p>`}<button class="btn line wide" data-do="own">${icon('plus')}<span class="clip">Add “${q.trim().slice(0, 40)}” as my own</span></button>`;
  }
  const recent = d.items.length || d.add ? [] : recentLogs(3), favs = d.first ? d.first.map(move) : usuals(8), u = units();
  const list = cat === 'mine' ? S.myMoves : cat ? allMoves().filter(m => m.cat === cat && !m.mine) : favs;
  return html`${recent.length ? html`<h2>Do it again</h2><div class="card list">${recent.map(h => html`<button class="li" data-do="again" data-id="${h.id}">${tile(move(h.items[0]?.id))}<span class="grow"><span class="strong">${h.name}</span><br><span class="small muted clip">${h.items.map(e => entryText(e, u) || e.name).join(', ')}</span></span>${icon('repeat')}</button>`)}</div>` : ''}
    <div class="chips slide">${Object.entries(catsNow()).map(([k, l]) => html`<button class="chip" data-do="cat" data-v="${k}" aria-pressed="${k === cat}">${k || d.first ? l : S.history.some(h => h.log) || S.favs.length ? 'Yours & popular' : l}</button>`)}</div>
    <div class="card list">${list.map(m => row(m, d))}</div><button class="btn line wide" data-do="own">${icon('plus')}Make your own activity</button>`;
}
const show = d => { const b = $('#res'); if (b) { b.innerHTML = found(d); animate(b); } };
// d.add: something other than the log is asking for an activity
const added = (d, m) => { if (d.add) return d.add(m); d.open = d.items.push(entry(m)) - 1; keep(d); };
const finishPick = ({ d, first }) => { if (first) replace('log', { d }); else back(); };
screens.pick = {
  view({ d }) {
    q = ''; if (cat === 'mine' && !S.myMoves.length) cat = '';
    return html`${bar(d.title ?? (d.items.length ? 'Add to workout' : 'What did you do?'))}<div class="scroll"><div class="col"><form class="find">${icon('search')}<input class="in" type="search" name="q" placeholder="${d.add ? 'Search thrusters, rowing, burpees…' : 'Search walking, squats, tennis…'}" aria-label="Search activities and exercises" autocomplete="off" autocorrect="off" enterkeyhint="search"></form><div id="res" class="stack">${found(d)}</div></div></div><div class="foot" id="more" ${d.items.length ? '' : 'hidden'}><button class="btn fill wide" data-do="done">Done · ${plural(d.items.length, 'activity', 'activities')}</button></div>`;
  },
  leave: () => { q = ''; },
  on: { 'input:q': (el, { d }) => { q = el.value.slice(0, 60); show(d); } },
  do: {
    submit: () => document.activeElement?.blur(), done: (_, p) => finishPick(p),
    cat(b, { d }) { cat = b.dataset.v; const x = $('.chips.slide')?.scrollLeft; show(d); const c = $('.chips.slide'); if (c) c.scrollLeft = x; },
    pick(b, p) { added(p.d, move(b.dataset.id)); finishPick(p); },
    plus(b, { d }) {
      const m = move(b.dataset.id); added(d, m); b.innerHTML = icon('check'); b.className = 'icon on';
      const f = $('#more'); f.hidden = false; $('button', f).textContent = `Done · ${plural(d.items.length, 'activity', 'activities')}`; toast(`${m.name} added`);
    },
    again(b, p) { const h = S.history.find(x => x.id === Number(b.dataset.id)); p.d.items.push(...copyItems(h.items)); p.d.name = h.named ? h.name : ''; p.d.open = p.d.items.length === 1 ? 0 : -1; keep(p.d); finishPick(p); },
    async own(_, p) { const m = await ownSheet(null, q.trim()); if (m) { added(p.d, m); finishPick(p); } },
    async edit(b, { d }) { if (await ownSheet(move(b.dataset.id))) show(d); else if (!S.myMoves.length) { cat = ''; show(d); } else show(d); },
  },
};

// own activities
const ICONS = ['🏅', '💪', '🏋️', '🏃', '🚴', '🏊', '🧘', '🤸', '💃', '🥊', '⚽', '🎾', '🧗', '⛷️', '🛹', '🐕', '🌱', '🔥'];
const HOW = [[3, 'Light', 'Easy to talk'], [5, 'Moderate', 'Breathing harder'], [7.5, 'Hard', 'Short sentences only'], [10, 'Very hard', 'Can’t talk']];
/** Makes or edits an activity. Resolves with it, or nothing if cancelled or deleted. */
async function ownSheet(old, name = '') {
  let ic = old?.icon ?? ICONS[0], t = old?.t ?? 't', met = old?.met[1] ?? 5;
  const press = (d, sel, b) => d.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  const r = await sheet(old ? 'Edit activity' : 'Your own activity', html`<form class="stack"><label class="f">Name<input class="in" name="name" maxlength="40" value="${old?.name ?? name}" placeholder="e.g. Stairs at work" autocomplete="off" required ${name || old ? '' : 'autofocus'}></label>
    <div class="f">Icon<div class="chips slide icons">${ICONS.map(x => html`<button type="button" data-do="ic" data-v="${x}" aria-pressed="${x === ic}" aria-label="Icon ${x}">${x}</button>`)}</div></div>
    <div class="f">What do you want to note?<div class="seg">${[['t', 'Time'], ['d', 'Time & distance'], ['s', 'Sets & reps']].map(([k, l]) => html`<button type="button" data-do="t" data-v="${k}" aria-pressed="${k === t}">${l}</button>`)}</div></div>
    <div class="f">How hard is it usually?<div class="two">${HOW.map(([v, l, s]) => html`<button type="button" class="pick" data-do="met" data-v="${v}" aria-pressed="${v === met}"><span><span class="strong">${l}</span><br><span class="small muted">${s}</span></span></button>`)}</div></div>
    <p class="small hot" id="err" role="alert"></p><button class="btn fill wide">${old ? 'Save' : 'Add it'}</button>${old ? html`<button type="button" class="btn danger wide" data-do="del">${icon('trash')}Delete</button><p class="small muted">Workouts you already logged with it stay as they are.</p>` : ''}</form>`, {
    ic: (b, _, d) => { ic = b.dataset.v; press(d, '[data-do=ic]', b); }, t: (b, _, d) => { t = b.dataset.v; press(d, '[data-do=t]', b); }, met: (b, _, d) => { met = Number(b.dataset.v); press(d, '[data-do=met]', b); },
    del: (_, c) => c('del'), submit: (f, c, d) => { const n = f.elements.name.value.trim(); if (!n) { $('#err', d).textContent = 'Give it a name.'; return; } c(n); },
  });
  if (r === 'del' && old) { const was = [S.myMoves, S.favs]; S.myMoves = S.myMoves.filter(m => m.id !== old.id); S.favs = S.favs.filter(x => x !== old.id); save(); toast(`${old.name} deleted`, 'Undo', () => { [S.myMoves, S.favs] = was; save(); refresh(); }); return; }
  if (!r) return;
  const m = { id: old?.id ?? `my-${Date.now()}`, name: r.charAt(0).toUpperCase() + r.slice(1), icon: ic, t, met: [met * .8, met, met * 1.25].map(v => Math.round(v * 10) / 10), cat: 'mine', mine: true };
  S.myMoves = [m, ...S.myMoves.filter(x => x.id !== m.id)]; save(); return m;
}

// gear
/** Lets people pick a piece of gear. Resolves with { g, kg } or nothing. */
async function pickGear(used = []) {
  const u = units(), usual = g => S.lastGear[g] ?? (GEAR[g].none ? 0 : fromLoad(GEAR[g][u.load], u));
  const a = await sheet('Extra gear', html`<p class="small muted">Weight you wear counts like body weight. Weight you hold is noted, but doesn’t change the calories.</p><div class="two">${Object.entries(GEAR).filter(([k]) => !used.includes(k)).map(([k, g]) => html`<button class="pick" data-do="a" data-v="${k}"><span><span class="strong">${g.name}</span><br><span class="small muted">${g.worn ? 'worn' : 'held'}${g.hint ? `, ${g.hint}` : ''}</span></span></button>`)}</div><button class="btn line wide" data-do="a" data-v="other">Something else</button>`, { a: (b, c) => c(b.dataset.v) });
  if (!a) return;
  if (a !== 'other') return { g: a, kg: usual(a) };
  let worn = true;
  return sheet('Something else', html`<form class="stack"><label class="f">What is it?<input class="in" name="n" maxlength="30" placeholder="e.g. Weight belt" autocomplete="off" required autofocus></label><button type="button" class="toggle" role="switch" aria-checked="true" data-do="worn"><span class="grow">I wear it<br><span class="small muted">Then it counts towards calories</span></span><i></i></button><button class="btn fill wide">Add</button></form>`, {
    worn: b => { worn = !worn; b.setAttribute('aria-checked', String(worn)); }, submit: (f, c) => { const n = f.elements.n.value.trim(); if (n) c({ g: 'other', name: n, worn, kg: 0 }); },
  });
}
/** Typed calories, for example from a watch. Resolves with a number, 0 for the estimate, or nothing. */
const askKcal = (now, auto, what) => sheet('Your own number', html`<form class="stack"><p class="muted">If a watch or machine gave you a number for ${what}, use that instead.</p><label class="f">Calories (kcal)<input class="in" name="k" inputmode="numeric" value="${now || ''}" placeholder="${auto || ''}" autocomplete="off" autofocus></label><p class="small hot" id="err" role="alert"></p><button class="btn fill wide">Use this number</button>${now ? html`<button type="button" class="btn text wide" data-do="auto">Go back to the estimate${auto ? ` (~${int(auto)})` : ''}</button>` : ''}</form>`, {
  auto: (_, c) => c(0), submit: (f, c, d) => { const v = num(f.elements.k.value); if (!(v > 0 && v <= 9999)) { $('#err', d).textContent = 'Enter a number between 1 and 9,999.'; return; } c(Math.round(v)); },
});

// the editor
export const box = (label, f, v, k, o = {}) => html`<div class="f">${label}<span class="inbox ${o.unit ? 'has' : ''}"><input class="in" name="v" data-f="${f}" data-k="${k}" data-i="${o.i ?? ''}" inputmode="${o.mode ?? 'decimal'}" value="${v || ''}" placeholder="${o.ph ?? ''}" maxlength="7" autocomplete="off" aria-label="${o.say ?? label}${o.unit ? `, ${o.unit}` : ''}">${o.unit ? o.flip ? html`<button type="button" class="unit" data-do="unit" aria-label="${o.unit === 'lb' ? 'Pounds. Change to kilograms' : 'Kilograms. Change to pounds'}">${o.unit}${icon('swap')}</button>` : html`<span class="unit">${o.unit}</span>` : ''}</span></div>`;
const hms = (secs, k, f = '') => html`<div class="three">${box('Hours', f + 'h', Math.floor(secs / 3600), k, { mode: 'numeric', ph: '0' })}${box('Minutes', f + 'min', Math.floor(secs % 3600 / 60), k, { mode: 'numeric', ph: '0' })}${box('Seconds', f + 'sec', Math.round(secs % 60), k, { mode: 'numeric', ph: '0' })}</div>`;
const uniform = e => e.sets.every(s => s.r === e.sets[0].r && s.kg === e.sets[0].kg && s.s === e.sets[0].s);

function setFields(e, k, m, u) {
  const hold = m?.hold, L = u.load, w = s => s.kg ? toLoad(s.kg, u) : '';
  if (e._vary || !uniform(e)) return html`<div class="sets"><div class="sethead"><span></span><span>${hold ? 'Seconds' : 'Reps'}</span><span>Weight</span><span></span></div>${e.sets.map((s, i) => html`<div class="setrow"><b>${i + 1}</b>${box('', hold ? 's' : 'r', hold ? s.s : s.r, k, { i, mode: 'numeric', say: `Set ${i + 1}, ${hold ? 'seconds' : 'reps'}` })}${box('', 'kg', w(s), k, { i, unit: L, flip: true, say: `Set ${i + 1}, weight` })}<button class="icon" data-do="setx" data-k="${k}" data-i="${i}" aria-label="Remove set ${i + 1}" ${e.sets.length < 2 ? 'disabled' : ''}>${icon('close')}</button></div>`)}</div>
    <div class="row between"><button class="btn soft sm" data-do="sets" data-k="${k}" data-v="1">${icon('plus')}Add set</button><button class="btn text sm" data-do="vary" data-k="${k}">Make all the same</button></div>`;
  const s = e.sets[0] ?? {};
  return html`<div class="three srw"><div class="f">Sets<span class="step"><button class="icon" data-do="sets" data-k="${k}" data-v="-1" aria-label="One set less">${icon('minus')}</button><output>${e.sets.length}</output><button class="icon" data-do="sets" data-k="${k}" data-v="1" aria-label="One set more">${icon('plus')}</button></span></div>${box(hold ? 'Seconds' : 'Reps', hold ? 's' : 'r', hold ? s.s : s.r, k, { mode: 'numeric' })}${box('Weight', 'kg', w(s), k, { unit: L, flip: true })}</div>
    <button class="btn text sm start" data-do="vary" data-k="${k}">Different for each set</button>`;
}
/** Says in words how an entry's calories were worked out. */
function why(e, b, m, kg) {
  const u = units(), bits = [];
  if (e.own) return `Your number. The estimate was ${b.auto ? int(b.auto) : 'not available'}.`;
  if (!b.secs) return m?.t === 's' ? 'Add reps or a time to see calories.' : m?.v ? 'Add a time or distance to see calories.' : 'Add a time to see calories.';
  bits.push(`${b.guess ? `About ${timeText(Math.max(30, Math.round(b.secs / 30) * 30))}, worked out from your ${e.m ? 'distance' : 'sets, with rests'}` : timeText(b.secs)}, ${b.bySpeed ? 'at your pace' : `${EFFORT[e.eff ?? 1].toLowerCase()} effort`}, ${loadText(kg, u)} body weight${b.load ? ` + ${loadText(b.load, u)} worn` : ''}.`);
  if (b.odd) bits.push('That speed looks off, so the effort is used instead. Check the time and distance.');
  if (m?.seat && wornKg(e.gear)) bits.push('Worn weight isn’t counted here, because something else holds you up.');
  return bits.join(' ');
}
const heavy = (e, kg) => wornKg(e.gear) > kg * .2 ? 'That’s over 20% of your body weight. Build up to it slowly, and stop if your back or knees hurt.' : '';

function card(e, k, d, b) {
  const m = move(e.id), u = units(), kg = kgOn(d.day), text = entryText(e, u);
  if (d.open !== k) return html`<section class="card ent"><button class="row wide" data-do="open" data-k="${k}" aria-expanded="false">${tile(m)}<span class="grow"><span class="strong">${e.name}</span><br><span class="small muted">${text || 'Tap to add details'}</span></span><span class="strong">${b.kcal ? `${e.own ? '' : '~'}${int(b.kcal)}` : ''}</span>${icon('down')}</button></section>`;
  const t = m?.t ?? 't', sets = t === 's' || e.sets.length, time = t !== 's' || e.secs || e._time, dist = t === 'd' || e.m || e._dist, unit = distUnit(m, u), last = lastTime(e.id, d.id), can = last && !text && entryText(last, u), pace = paceText(e, m, u);
  return html`<section class="card ent open"><div class="row"><button class="row grow" data-do="open" data-k="${k}" aria-expanded="true">${tile(m)}<h3 class="grow">${e.name}</h3></button><button class="icon ${S.favs.includes(e.id) ? 'fav' : ''}" data-do="fav" data-id="${e.id}" aria-pressed="${S.favs.includes(e.id)}" aria-label="Favorite">${icon('star')}</button><button class="icon" data-do="drop" data-k="${k}" aria-label="Remove ${e.name}">${icon('trash')}</button></div>
    ${can ? html`<button class="chip" data-do="last" data-k="${k}">${icon('repeat')}<span class="clip">Same as last time: ${can}</span></button>` : ''}
    ${sets ? setFields(e, k, m, u) : ''}
    ${time ? html`${hms(e.secs, k)}<div class="chips slide">${[10, 15, 20, 30, 45, 60, 90].map(x => html`<button class="chip" data-do="mins" data-k="${k}" data-v="${x}" aria-pressed="${e.secs === x * 60}">${x} min</button>`)}</div>` : ''}
    ${dist ? html`<div class="row end">${box('Distance', 'm', e.m ? toDist(e.m, unit) : '', k, { unit })}<span class="small muted grow" id="p${k}" style="padding-bottom:15px">${pace}</span></div>` : ''}
    <div class="f">Effort<div class="seg">${EFFORT.map((l, i) => html`<button data-do="eff" data-k="${k}" data-v="${i}" aria-pressed="${(e.eff ?? 1) === i}">${l}</button>`)}</div></div>
    ${e.gear.length ? html`<div class="gear">${e.gear.map((g, i) => html`<div class="row"><span class="grow"><span class="strong">${gearName(g)}</span><br><span class="small muted">${isWorn(g) ? 'worn' : 'held'}${GEAR[g.g]?.hint ? `, ${GEAR[g.g].hint}` : ''}</span></span>${GEAR[g.g]?.none ? '' : box('', 'g', g.kg ? toLoad(g.kg, u) : '', k, { i, unit: u.load, flip: true, say: `${gearName(g)} weight` })}<button class="icon" data-do="gearx" data-k="${k}" data-i="${i}" aria-label="Remove ${gearName(g)}">${icon('close')}</button></div>`)}<p class="small hot" id="hv${k}">${heavy(e, kg)}</p>${d.items.length > 1 ? html`<button class="btn text sm start" data-do="gearall" data-k="${k}">Use this gear for every activity</button>` : ''}</div>` : ''}
    ${e._note || e.note ? html`<label class="f">Note<textarea class="in" name="v" data-f="note" data-k="${k}" maxlength="300" placeholder="e.g. last set was tough">${e.note}</textarea></label>` : ''}
    <div class="chips">${e.gear.some(g => g.g === 'vest') ? '' : html`<button class="chip add" data-do="gear" data-k="${k}" data-v="vest">${icon('plus')}Weighted vest</button>`}<button class="chip add" data-do="gear" data-k="${k}">${icon('plus')}Other gear</button>${time ? '' : html`<button class="chip add" data-do="more" data-k="${k}" data-v="_time">${icon('plus')}Time</button>`}${dist ? '' : html`<button class="chip add" data-do="more" data-k="${k}" data-v="_dist">${icon('plus')}Distance</button>`}${sets ? '' : html`<button class="chip add" data-do="more" data-k="${k}" data-v="sets">${icon('plus')}Sets</button>`}${e._note || e.note ? '' : html`<button class="chip add" data-do="more" data-k="${k}" data-v="_note">${icon('plus')}Note</button>`}</div>
    <div class="burn"><div class="row between"><span><span class="num" id="k${k}">${kcalNum(e, b)}</span> kcal</span><button class="btn text sm" data-do="own" data-k="${k}">${e.own ? 'Change' : 'Use my own number'}</button></div><p class="small" id="w${k}">${why(e, b, m, kg)}</p></div></section>`;
}
const kcalNum = (e, b) => b.kcal ? `${e.own ? '' : '~'}${int(b.kcal)}` : '–';
const footText = (d, t) => html`<span class="strong">${t.kcal ? `${d.own ? '' : '~'}${int(t.kcal)} kcal` : 'No calories yet'}</span><br><span class="small muted">${t.secs ? `${t.guess ? 'about ' : ''}${timeText(t.guess ? Math.max(60, Math.round(t.secs / 60) * 60) : t.secs)}` : plural(d.items.length, 'activity', 'activities')}</span>`;

screens.log = {
  view({ d }) {
    if (!d) return html`${bar('Log a workout')}`;
    const t = totals(d, kgOn(d.day)), more = d._more || d.name || d.note || d.total || d.own;
    return html`${bar(d.id ? 'Edit workout' : 'Log a workout')}<div class="scroll"><div class="col">
      ${d.items.map((e, k) => card(e, k, d, t.parts[k]))}
      <button class="btn ${d.items.length ? 'line' : 'fill'} wide" data-do="add">${icon('plus')}${d.items.length ? 'Add another activity' : 'Add an activity'}</button>
      ${d.items.length ? html`<section class="card stack"><div class="row"><label class="f">Day<input class="in" type="date" name="day" value="${d.day}" max="${dayStr()}"></label><label class="f">Time<input class="in" type="time" name="time" value="${d.time}"></label></div>
        ${more ? html`<label class="f">Name (optional)<input class="in" name="name" maxlength="50" value="${d.name}" placeholder="${autoName(d.items)}" autocomplete="off"></label>
          <div class="f"><span>Time for the whole workout (optional)</span><span class="small">Leave it empty to add up the activities. If it’s longer, the rest counts as breaks.</span></div>${hms(d.total, 'all', 't')}
          <label class="f">Notes (optional)<textarea class="in" name="note" maxlength="500">${d.note}</textarea></label>
          <button class="btn text sm start" data-do="ownall">${icon('flame')}${d.own ? `Your number: ${int(d.own)} kcal for all of it` : 'Use my own calories for all of it'}</button>` : html`<button class="btn text sm start" data-do="details">${icon('plus')}Name, total time and notes</button>`}</section>
        <p class="small muted">Calories burned are estimates from effort, time and weight. They can be 20% off or more, and they aren’t added to your food target.</p>` : ''}</div></div>
      ${d.items.length ? html`<div class="foot"><div class="grow" id="sum" aria-live="off">${footText(d, t)}</div><button class="btn fill big" data-do="save">Save</button></div>` : ''}`;
  },
  ready(el, { d }, kept) { if (!d) return tab('home'); if (!kept) d._was ??= d.id ? JSON.stringify(bare(d)) : ''; },
  hold({ d }) { if (!d?.id || JSON.stringify(bare(d)) === d._was) return false; askLeave(d); return true; },
  on: {
    'input:v'(el, { d }) {
      const { f, k } = el.dataset, i = Number(el.dataset.i), e = d.items[k], u = units(), raw = el.value.trim();
      if (f === 'note') { e.note = el.value; return keep(d); }
      const v = raw ? num(raw) : 0, limit = { r: 5000, s: 86400, kg: 2000, g: 700, m: 1e6, h: 24, min: 1440, sec: 3600, th: 24, tmin: 1440, tsec: 3600 }[f], bad = Number.isNaN(v) || v > limit;
      el.setAttribute('aria-invalid', String(bad)); if (bad) return;
      const val = n => { const x = num($(`[data-k="${k}"][data-f="${n}"]`).value); return x > 0 ? x : 0; };
      if (f === 'r' || f === 's' || f === 'kg') { const x = f === 'kg' ? fromLoad(v, u) : Math.round(v); (e._vary || !uniform(e) ? [e.sets[i]] : e.sets).forEach(s => { s[f] = x; }); }
      else if (f === 'g') e.gear[i].kg = fromLoad(v, u);
      else if (f === 'm') e.m = fromDist(v, distUnit(move(e.id), u));
      else if (k === 'all') d.total = Math.round(val('th') * 3600 + val('tmin') * 60 + val('tsec'));
      else { e.secs = Math.round(val('h') * 3600 + val('min') * 60 + val('sec')); el.closest('.card').querySelectorAll('[data-do=mins]').forEach(c => c.setAttribute('aria-pressed', String(e.secs === c.dataset.v * 60))); }
      keep(d); live(d);
    },
    'input:name': (el, { d }) => { d.name = el.value; keep(d); }, 'input:note': (el, { d }) => { d.note = el.value; keep(d); },
    'change:day': (el, { d }) => { if (el.value && el.value <= dayStr()) d.day = el.value; else el.value = d.day; keep(d); live(d); }, 'change:time': (el, { d }) => { if (el.value) d.time = el.value; keep(d); },
  },
  do: {
    add: (_, { d }) => go('pick', { d }),
    open(b, { d }) { const k = Number(b.dataset.k); d.open = d.open === k ? -1 : k; keep(d); refresh(); if (d.open >= 0) $('.ent.open')?.scrollIntoView({ block: 'nearest' }); },
    fav(b) { const id = b.dataset.id, on = S.favs.includes(id); S.favs = on ? S.favs.filter(x => x !== id) : [...S.favs, id]; save(); refresh(); toast(on ? 'Removed from favorites' : 'Added to your favorites'); },
    drop(b, { d }) { const k = Number(b.dataset.k), [e] = d.items.splice(k, 1); d.open = -1; keep(d); refresh(); toast(`${e.name} removed`, 'Undo', () => { d.items.splice(k, 0, e); d.open = k; keep(d); if (top().p.d === d) refresh(); }); },
    last(b, { d }) { const e = d.items[b.dataset.k], [c] = copyItems([lastTime(e.id, d.id)]); Object.assign(e, { sets: c.sets, secs: c.secs, m: c.m, eff: c.eff, gear: c.gear }); keep(d); refresh(); },
    sets(b, { d }) { const e = d.items[b.dataset.k], up = Number(b.dataset.v) > 0; if (up && e.sets.length < 30) e.sets.push({ ...(e.sets.at(-1) ?? {}) }); else if (!up && e.sets.length > 1) e.sets.pop(); keep(d); refresh(); },
    setx(b, { d }) { const e = d.items[b.dataset.k]; e._vary = true; e.sets.splice(Number(b.dataset.i), 1); keep(d); refresh(); },
    vary(b, { d }) { const e = d.items[b.dataset.k]; if (e._vary || !uniform(e)) { e._vary = false; e.sets = e.sets.map(() => ({ ...e.sets[0] })); } else e._vary = true; keep(d); refresh(); },
    mins(b, { d }) { const e = d.items[b.dataset.k], s = b.dataset.v * 60; e.secs = e.secs === s ? 0 : s; keep(d); refresh(); },
    eff(b, { d }) { d.items[b.dataset.k].eff = Number(b.dataset.v); keep(d); refresh(); },
    unit() { S.settings.load = units().load === 'lb' ? 'kg' : 'lb'; save(); refresh(); },
    async gear(b, { d }) {
      const e = d.items[b.dataset.k], vest = b.dataset.v === 'vest', u = units();
      const g = vest ? { g: 'vest', kg: S.lastGear.vest ?? fromLoad(GEAR.vest[u.load], u) } : await pickGear(e.gear.map(x => x.g).filter(x => x !== 'other'));
      if (!g) return; e.gear.push(g); keep(d); refresh();
      const at = [...document.querySelectorAll(`[data-f=g][data-k="${b.dataset.k}"]`)].at(-1); if (at && !GEAR[g.g]?.none) { at.focus({ preventScroll: true }); at.select(); at.scrollIntoView({ block: 'center' }); }
    },
    gearx(b, { d }) { d.items[b.dataset.k].gear.splice(Number(b.dataset.i), 1); keep(d); refresh(); },
    gearall(b, { d }) { const g = d.items[b.dataset.k].gear; d.items.forEach(e => { e.gear = structuredClone(g); }); keep(d); refresh(); toast('Added to every activity'); },
    more(b, { d }) { const e = d.items[b.dataset.k], v = b.dataset.v; if (v === 'sets') e.sets = [{}, {}, {}]; else e[v] = true; keep(d); refresh(); },
    details(_, { d }) { d._more = true; refresh(); },
    async own(b, { d }) { const e = d.items[b.dataset.k], v = await askKcal(e.own, burn(e, kgOn(d.day)).auto, 'this activity'); if (v != null) { e.own = v; keep(d); refresh(); } },
    async ownall(_, { d }) { const v = await askKcal(d.own, totals(d, kgOn(d.day)).auto, 'the whole workout'); if (v != null) { d.own = v; keep(d); refresh(); } },
    save(_, { d }) { store(d); },
  },
};
/** Updates the numbers without redrawing, so typing isn't interrupted. */
function live(d) {
  const kg = kgOn(d.day), t = totals(d, kg), k = d.open, e = d.items[k], b = t.parts[k];
  $('#sum').innerHTML = footText(d, t); if (!e) return;
  const m = move(e.id), p = $(`#p${k}`), h = $(`#hv${k}`);
  $(`#k${k}`).textContent = kcalNum(e, b); $(`#w${k}`).textContent = why(e, b, m, kg);
  if (p) p.textContent = paceText(e, m, units()); if (h) h.textContent = heavy(e, kg);
}
const tidy = e => { const o = Object.fromEntries(Object.entries(e).filter(([k]) => k[0] !== '_')); o.sets = e.sets.filter(s => s.r || s.s || s.kg).map(s => ({ ...(s.r ? { r: s.r } : {}), ...(s.s ? { s: s.s } : {}), ...(s.kg ? { kg: s.kg } : {}) })); o.note = (e.note ?? '').trim(); return o; };
const bare = d => [d.day, d.time, d.name, d.note, d.total, d.own, d.items.map(tidy)];
async function askLeave(d) {
  const a = await sheet('Keep your changes?', html`<button class="btn fill wide" data-do="a" data-v="save">Save changes</button><button class="btn danger wide" data-do="a" data-v="no">Throw them away</button>`, { a: (b, c) => c(b.dataset.v) });
  if (a === 'save') store(d); if (a === 'no') { d._was = JSON.stringify(bare(d)); back(); }
}
/** Saves a draft to the history. */
function store(d) {
  if (!d.items.length) return toast('Add an activity first.');
  const kg = kgOn(d.day), t = totals(d, kg), items = d.items.map((e, k) => ({ ...tidy(e), kcal: t.parts[k].kcal })), old = S.history.find(h => h.id === d.id), name = d.name.trim();
  const h = { id: d.id || Date.now(), day: d.day, time: d.time, workout: '', name: name || autoName(items), named: !!name, secs: t.secs, n: items.length, completed: true, kcal: t.kcal, level: 1, diff: '', swapFor: '', feel: '', log: true, note: d.note.trim(), items, total: d.total, own: d.own };
  S.history = [...S.history.filter(x => x.id !== h.id), h].sort((a, b) => a.id - b.id);
  for (const e of items) for (const g of e.gear) if (g.g !== 'other' && g.kg) S.lastGear[g.g] = g.kg;
  if (!d.id) S.draft = null;
  const ok = save();
  if (d.id) { d._was = JSON.stringify(bare(d)); back(); }
  else tab('home');
  if (!ok) return toast('This device is out of space for the app. Delete some old photos or make a backup.');
  toast(`${old ? 'Changes saved' : 'Saved'}${h.day === dayStr() ? '' : ` to ${relDay(h.day).toLowerCase() === 'yesterday' ? 'yesterday' : fmtDay(h.day)}`}${h.kcal ? ` · ${kcalText(h)}` : ''}`, 'Undo', () => {
    S.history = S.history.filter(x => x !== h); if (old) S.history = [...S.history, old].sort((a, b) => a.id - b.id); else if (!S.draft?.items.length) S.draft = d; save(); refresh();
  });
}

// a past workout
screens.past = {
  view({ id }) {
    const h = S.history.find(x => x.id === id); if (!h) return html`${bar('Workout')}<div class="col"><p>This workout was removed.</p></div>`;
    const u = units(), v = volume(h.items), again = h.log || workout(h.workout);
    return html`${bar(h.name, html`<button class="icon" data-do="share" aria-label="Share">${icon('share')}</button>`)}<div class="scroll"><div class="col"><p class="muted">${fmtDay(h.day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${clock(h.time)}${h.completed ? '' : ' · ended early'}</p>
      <section class="card row stats"><div class="stat"><span class="num">${h.secs ? Math.max(1, Math.round(h.secs / 60)) : '–'}</span><span class="small">minutes</span></div><div class="stat"><span class="num burnt">${h.kcal ? kcalText(h).replace(' kcal', '') : '–'}</span><span class="small">kcal${h.own ? ', your number' : ', estimate'}</span></div>${v ? html`<div class="stat"><span class="num">${int(toLoad(v, u))}</span><span class="small">${u.load} lifted</span></div>` : html`<div class="stat"><span class="num">${h.n}</span><span class="small">${h.log ? h.n === 1 ? 'activity' : 'activities' : h.n === 1 ? 'exercise' : 'exercises'}</span></div>`}</section>
      ${h.wod ? scoreCard(h) : ''}${h.items?.length ? html`<div class="card list">${h.items.map(e => { const m = move(e.id), pace = paceText(e, m, u); return html`<div class="li">${tile(m)}<span class="grow"><span class="strong">${e.name}</span><br><span class="small muted">${[entryText(e, u, m), pace, e.eff != null && EFFORT[e.eff] ? `${EFFORT[e.eff].toLowerCase()} effort` : ''].filter(Boolean).join(' · ')}</span>${e.note ? html`<br><span class="small">“${e.note}”</span>` : ''}</span><span>${e.kcal ? `${e.own ? '' : '~'}${int(e.kcal)}` : ''}</span></div>`; })}</div>` : ''}
      ${h.gear?.length ? html`<p>With ${gearText(h.gear, u)}.</p>` : ''}${h.feel ? html`<p>It felt ${FEEL[h.feel].toLowerCase()}.</p>` : ''}${h.note ? html`<p class="card">${h.note}</p>` : ''}
      ${again ? html`<button class="btn fill wide" data-do="again">${icon('repeat')}Do it again</button>` : ''}
      ${again ? html`<button class="btn line wide" data-do="code">${icon('qr')}Share your workout</button>` : ''}
      ${h.log ? html`<button class="btn line wide" data-do="edit">${icon('edit')}${h.wod ? 'Change the score' : 'Edit'}</button>` : ''}${h.log && !h.wod ? '' : html`<div class="row gap8 wrap"><button class="btn line sm grow" data-do="gear">${icon('plus')}${h.gear?.length ? 'Change gear' : 'I wore extra weight'}</button><button class="btn line sm grow" data-do="own">${icon('flame')}My own calories</button></div>`}
      <button class="btn danger wide" data-do="del">${icon('trash')}Delete</button></div></div>`;
  },
  do: {
    again(_, { id }) { const h = S.history.find(x => x.id === id); if (hasWod(h)) go('wod', { id: h.wod.id }); else if (h.log) logAgain(h); else startAgain(h.workout); },
    share(_, { id }) { share({ text: `${shareText(S.history.find(x => x.id === id))} 💪` }); },
    code(_, { id }) { const h = S.history.find(x => x.id === id); shareWorkout(h.wod ? wodOf(h) : h.log ? { kind: 'log', name: h.named ? h.name : '', items: h.items } : workout(h.workout)); },
    async edit(_, { id }) { const h = S.history.find(x => x.id === id); if (h.wod) { if (await editScore(h) === 'del') back(); return; } go('log', { d: { ...blank(), ...structuredClone(h), name: h.named ? h.name : '', note: h.note ?? '', items: h.items.map(reopen), total: h.total ?? 0, own: h.own ?? 0, open: h.items.length === 1 ? 0 : -1 } }); },
    async gear(_, { id }) { const h = S.history.find(x => x.id === id); if (await wearing(h)) refresh(); },
    async own(_, { id }) { const h = S.history.find(x => x.id === id), v = await askKcal(h.own, h.auto ?? h.kcal, 'this workout'); if (v == null) return; h.auto ??= h.kcal; h.own = v; h.kcal = v || worked(h); save(); refresh(); },
    del(_, { id }) { const h = S.history.find(x => x.id === id), old = S.history; S.history = old.filter(x => x !== h); save(); back(); toast('Workout deleted', 'Undo', () => { S.history = [...S.history, h].sort((a, b) => a.id - b.id); save(); refresh(); }); },
  },
};
const worked = h => { const kg = kgOn(h.day) || 1; return Math.round((h.auto ?? h.kcal) * (kg + wornKg(h.gear)) / kg); };
/** Adds worn weight to a guided workout and works its calories out again. */
export async function wearing(h) {
  const u = units(), worn = Object.entries(GEAR).filter(([, g]) => g.worn), at = k => h.gear?.find(g => g.g === k)?.kg;
  const r = await sheet('Extra weight you wore', html`<form class="stack">${worn.map(([k, g]) => html`<div class="row"><span class="grow"><span class="strong">${g.name}</span>${g.hint ? html`<br><span class="small muted">${g.hint}</span>` : ''}</span><span class="inbox has"><input class="in" name="${k}" inputmode="decimal" maxlength="5" autocomplete="off" aria-label="${g.name}, ${u.load}" value="${at(k) ? toLoad(at(k), u) : ''}" placeholder="0"><span class="unit">${u.load}</span></span></div>`)}<p class="small hot" id="err" role="alert"></p><button class="btn fill wide">Save</button></form>`, {
    submit: (f, c, d) => { const out = []; for (const [k] of worn) { const t = f.elements[k].value.trim(), v = t ? num(t) : 0; if (!(v >= 0 && v <= 700)) { $('#err', d).textContent = 'Enter the weight as a number.'; return; } if (v) out.push({ g: k, kg: fromLoad(v, u) }); } c(out); },
  });
  if (!r) return false;
  h.auto ??= h.kcal; h.gear = r; if (!h.own) h.kcal = worked(h);
  for (const g of r) S.lastGear[g.g] = g.kg;
  save(); return true;
}
export const shareText = h => { const u = units(); return `${h.name}${h.wod ? `: ${scoreText(h.wod)}` : h.secs ? `, ${timeText(Math.max(60, Math.round(h.secs / 60) * 60))}` : ''}${h.items?.length > 1 ? `: ${h.items.map(e => `${e.name}${setsText(e.sets, u) ? ` ${setsText(e.sets, u)}` : ''}`).join(', ')}` : ''}`; };

// the + menu
useAdd(async () => {
  const d = S.draft?.items.length ? S.draft : null, act = (v, ic, t, s = '') => html`<button class="pick" data-do="a" data-v="${v}">${icon(ic)}<span class="grow"><span class="strong">${t}</span>${s ? html`<br><span class="small muted">${s}</span>` : ''}</span></button>`;
  const a = await sheet('Add to your log', html`<button class="btn sand big wide" data-do="a" data-v="log">${icon('move')}${d ? 'Go on with your workout' : 'Log a workout'}</button>${act('wod', 'clock', 'Timed workout', 'Stopwatch and high scores')}
    <div class="chips slide">${usuals(6).map(m => html`<button class="chip" data-do="a" data-v="quick" data-id="${m.id}">${m.icon ? `${m.icon} ` : ''}${m.name}</button>`)}</div>
    ${act('code', 'qr', 'Scan a workout', 'From the code on a friend’s phone')}
    <div class="two"><label class="pick" style="cursor:pointer">${icon('camera')}<span class="strong">Food photo</span><input class="sr" type="file" accept="image/*" capture="environment" name="photo"></label>${act('search', 'search', 'Search food')}${act('scan', 'barcode', 'Barcode')}${act('type', 'edit', 'Type food')}${act('weight', 'scale', 'Weight')}${act('water', 'drop', 'Glass of water', plural(S.water[dayStr()] ?? 0, 'today', 'today'))}</div>`, {
    a: (b, c) => c({ do: b.dataset.v, id: b.dataset.id }), 'change:photo': (el, c) => { const f = el.files?.[0]; if (f) c({ do: 'photo', f }); },
  });
  if (!a) return;
  if (a.do === 'log') startLog(); else if (a.do === 'wod') openTimed(); else if (a.do === 'quick') startLog(a.id); else if (a.do === 'code') go('scancode'); else if (a.do === 'weight') weightSheet();
  else if (a.do === 'water') { const t = dayStr(), n = clamp((S.water[t] ?? 0) + 1, 0, 30); S.water[t] = n; save(); refresh(); toast(`${plural(n, 'glass', 'glasses')} of water today`, 'Undo', () => { S.water[t] = n - 1; save(); refresh(); }); }
  else foodFrom(a.do, a.f);
});
