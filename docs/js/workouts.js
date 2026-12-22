// Today and Workouts tabs, previews, exercise library and plan builder.
import { S, save, planned, planDone, levelOn, usual, setLevel, workout, allWorkouts, guided, doneDays, streak, onDay, dayBurn, dayTotal, weekStats, weekGoal, kgOn, units, newPlan, newExtras, suggested } from './store.js';
import { EX, EXERCISES } from './exercises.js';
import { minutesOf, planSteps, stepSecs, targetText, tempoOf, paceOf, phaseOf, alternatives, GOALS, LEVELS, FOCUS, LIMITS, EQUIP, GROUPS, GUIDES, guideOf, guidePrefs, needs } from './planner.js';
import { cycle } from './rig.js';
import { words, stem, score } from './search.js';
import { dayStr, addDays, monday, weekday, fmtDay, dayName, relDay, hhmm } from './dates.js';
import { entryText, timeText } from './moves.js';
import { coachNotes, dismiss, nameOf } from './coach.js';
import { screens, go, refresh, replace, bar, tab } from './nav.js';
import { $, html, icon, fig, glass, sheet, toast, int, plural, animate } from './ui.js';
import { startWorkout } from './player.js';
import { weightSheet, backup } from './progress.js';
import { sendLog } from './friends.js';
import { startLog, logAgain, usuals, recentLogs, tile, kcalText } from './log.js';
import { move } from './moves.js';
import { shareWorkout, shareRow, savedMenu, fromFriends } from './share.js';
import { clockCard, timedPart } from './wod.js';
import { scoreText } from './timed.js';

export const mins = (w, lv) => Math.round(minutesOf(w, lv, S.settings.prepSecs, S.settings.tempo));
export const count = w => w.blocks.reduce((a, b) => a + b.rounds * b.items.length, 0);
/** Rounds and rests of a part of a workout, in words. */
export const restText = (b, n = b.rounds) => [n > 1 ? `${n} rounds` : '', b.rest ? `${b.rest} s rest` : b.roundRest ? `${b.roundRest} s after each round` : ''].filter(Boolean).join(' · ');
export const mainEx = w => (w.blocks.find(b => b.rounds > 1) ?? w.blocks[1] ?? w.blocks[0]).items[0].ex;
/** Expected calories for a guided workout, counted the same way as in the player. */
export const expect = (w, lv) => Math.round(planSteps(w, lv, S.settings.prepSecs).reduce((a, s) => a + stepSecs(s, S.settings.tempo) * (s.ex ? EX[s.ex].meta.met : 2.5), 0) / 3600 * kgOn(dayStr()));
const DIFF = [['easy', 'Easier'], ['usual', 'Usual'], ['hard', 'Harder']];
const quick = max => html`<div class="chips slide">${usuals(max).map(m => html`<button class="chip" data-do="quick" data-id="${m.id}">${m.icon ? `${m.icon} ` : ''}${m.name}</button>`)}</div>`;

// today
function hero(day) {
  const p = planned(day), did = planDone(day), all = onDay(day).filter(h => h.completed), secs = all.reduce((a, h) => a + h.secs, 0), kcal = dayBurn(day);
  const facts = [secs ? `${Math.max(1, Math.round(secs / 60))} min` : '', kcal ? `~${int(kcal)} kcal burned` : ''].filter(Boolean).join(' · ');
  if (!S.plan) return html`<section class="today"><div class="row top"><div class="grow stack tight"><h2>${all.length ? 'Nice work today' : 'What did you do today?'}</h2><p>${all.length ? facts || plural(all.length, 'workout') : 'Pick something, or search for anything else.'}</p></div>${glass(all.length ? 1 : .08, { cls: 'side' })}</div>${quick(8)}<button class="btn sand big wide" data-do="log">${icon('plus')}${all.length ? 'Log something else' : 'Log a workout'}</button></section>`;
  if (p && !did) {
    const { w, swap } = p, lv = levelOn(day, w.id), skip = S.skips[day], one = swap && [swap.to !== swap.from ? `instead of ${nameOf(swap.from)}` : '', swap.diff !== 'usual' ? `${swap.diff === 'easy' ? 'easier' : 'harder'} today` : ''].filter(Boolean).join(', ');
    return html`<section class="today"><div class="row top"><div class="grow stack tight"><p class="kick">${skip ? `Skipped${skip.reason ? ` · ${skip.reason}` : ''}` : 'Today’s workout'}</p><h2>${w.name}</h2><p class="small">${w.focus}</p>${one ? html`<p class="small">${one.charAt(0).toUpperCase() + one.slice(1)}</p>` : ''}<p class="strong">${mins(w, lv)} min · ${count(w)} exercises</p></div><div class="fig-box">${fig(mainEx(w))}</div></div>
      <div class="row gap8"><button class="btn sand big grow" data-do="start" data-id="${w.id}">${icon('play')}${skip ? 'Start anyway' : 'Start'}</button><button class="btn ghost" data-do="open" data-id="${w.id}">Preview</button></div>
      <div class="row acts"><button class="btn text" data-do="swap">${icon('swap')}Swap</button><button class="btn text" data-do="mark">${icon('check')}Did it</button><button class="btn text" data-do="skip" data-day="${day}">${icon('skip')}${skip ? 'Edit skip' : 'Skip'}</button></div></section>`;
  }
  if (did) return html`<section class="today"><div class="row top"><div class="grow stack tight"><p class="kick">Today</p><h2>${p ? 'Done for today' : 'Extra credit'}</h2><p>${facts}${p ? '' : ' on a rest day.'}</p></div>${glass(1, { cls: 'side' })}</div><div class="row gap8"><button class="btn ghost grow" data-do="log">${icon('plus')}Log something extra</button></div></section>`;
  const next = !S.history.length && [1, 2, 3, 4, 5, 6].map(i => addDays(day, i)).find(planned);
  if (next) { const { w } = planned(next); return html`<section class="note"><h2>First workout: ${relDay(next) === 'Tomorrow' ? 'tomorrow' : fmtDay(next, { weekday: 'long' })}</h2><p>${w.name}, about ${mins(w, 1)} minutes. Or start now if you feel like it.</p><div class="row wrap gap8"><button class="btn fill sm" data-do="start" data-id="${w.id}">Start it now</button><button class="btn line sm" data-do="log">Log something</button></div></section>`; }
  return html`<section class="note"><h2>${all.length ? 'Extra credit' : 'Rest day'}</h2><p>${all.length ? `${facts} on a rest day. Nice.` : 'Nothing planned. Muscles grow on days like this one. A walk or a stretch is plenty.'}</p><div class="row wrap gap8"><button class="btn fill sm" data-do="log">${icon('plus')}Log an activity</button><button class="btn line sm" data-do="open" data-id="x-stretch">Stretch 10 min</button><button class="btn line sm" data-do="swap">Train anyway</button></div></section>`;
}
function draftCard() {
  const d = S.draft; if (!d?.items.length) return '';
  return html`<section class="card row"><button class="row grow" data-do="log">${tile(move(d.items[0].id))}<span class="grow"><span class="strong">Unfinished workout</span><br><span class="small muted clip">${d.items.map(e => e.name).join(', ')}</span></span><span class="accent strong">Go on</span></button><button class="icon" data-do="toss" aria-label="Throw the unfinished workout away">${icon('trash')}</button></section>`;
}
/** Rows for workouts in the history. */
export const doneRow = (h, sub) => { const u = units(); return html`<button class="li" data-do="past" data-id="${h.id}">${tile(h.log ? move(h.items[0]?.id) ?? { icon: '' } : { icon: '⏱️' })}<span class="grow"><span class="strong">${h.name}</span><br><span class="small muted clip">${h.wod ? `${scoreText(h.wod)} · ` : ''}${sub ?? (h.log ? h.items.length > 1 ? h.items.map(e => e.name).join(', ') : entryText(h.items[0], u) : plural(h.n, 'exercise'))}</span></span><span class="right"><span class="strong">${h.secs ? `${Math.max(1, Math.round(h.secs / 60))} min` : ''}</span>${h.kcal ? html`<br><span class="small muted">${kcalText(h)}</span>` : ''}</span></button>`; };
function todayFacts(day) {
  const h = onDay(day), eaten = dayTotal(day).kcal, m = Math.round(h.reduce((a, x) => a + x.secs, 0) / 60);
  return html`<section class="card row stats"><button class="stat" data-tab="progress"><span class="num">${m}</span><span class="small">active min</span></button><button class="stat" data-tab="progress"><span class="num burnt">${dayBurn(day) ? `~${int(dayBurn(day))}` : 0}</span><span class="small">kcal burned</span></button><button class="stat" data-tab="food"><span class="num">${int(eaten)}</span><span class="small">kcal eaten</span></button></section>${h.length ? html`<div class="card list">${h.map(x => doneRow(x))}</div>` : ''}`;
}
function coachCard() {
  const n = coachNotes()[0]; if (!n) return '';
  return html`<section class="${n.warn ? 'warn' : 'card'} tip"><div class="row top"><div class="grow stack tight"><h3>${n.title}</h3><p>${n.text}</p></div><button class="icon" data-do="hide" data-id="${n.id}" aria-label="Dismiss">${icon('close')}</button></div>${n.act ? html`<button class="btn soft sm" data-do="coach" data-act="${n.act}">${n.label}</button>` : ''}</section>`;
}
function weekCard(day) {
  const m = monday(day), done = doneDays(), w = weekStats(m), goal = weekGoal(m), n = streak(day), got = S.plan ? w.plan : w.days;
  const head = goal ? S.plan ? `${got} of ${plural(goal, 'workout')}` : `${got} of ${plural(goal, 'active day')}` : plural(w.count, 'workout');
  const sub = [w.secs ? timeText(Math.round(w.secs / 60) * 60) : '', w.kcal ? `~${int(w.kcal)} kcal` : '', S.plan && w.extra ? `${w.extra} extra` : ''].filter(Boolean).join(' · ');
  const run = S.plan ? n > 1 ? `${n} workouts in a row` : '' : n > 1 ? `${n} weeks in a row` : '';
  let missed = false;
  const strip = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = addDays(m, i), dn = done.has(d), sk = !dn && S.skips[d], off = S.plan && (!planned(d) || !dn && d < S.plan.made), can = S.plan && !dn && !off && d <= day && d >= S.plan.made; if (can && d < day && !sk) missed = true;
    const inner = html`<span>${dayName(i + 1, 'narrow')}</span><b>${dn ? icon('check') : sk ? '–' : Number(d.slice(8))}</b>`, cls = `${d === day ? 'now' : ''} ${dn ? 'done' : sk ? 'skip' : off || !S.plan ? 'off' : ''}`, say = `${dayName(i + 1)}: ${dn ? 'done' : sk ? 'skipped' : off ? 'nothing planned' : S.plan ? 'planned' : d > day ? 'to come' : 'nothing logged'}`;
    return can ? html`<button class="${cls}" data-do="skip" data-day="${d}" aria-label="${say}. Tap to say why you skipped.">${inner}</button>` : html`<div class="${cls}" role="img" aria-label="${say}">${inner}</div>`;
  });
  return html`<section class="card stack"><div class="row">${glass(goal ? got / goal : w.count ? 1 : 0, { cls: 'mid' })}<div class="grow"><p class="small muted">This week</p><h2>${head}</h2><p class="small muted">${[sub, run].filter(Boolean).join(' · ') || 'The sand runs down as you train.'}</p></div></div><div class="week">${strip}</div>${missed ? html`<p class="small muted">Missed a day? Tap it to note why.</p>` : ''}</section>`;
}
screens.home = {
  view() {
    const day = dayStr();
    return html`<div class="scroll"><div class="col">
      <header class="row"><div class="grow"><p class="small strong accent">${fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${S.you.name ? `Hi ${S.you.name}` : 'Today'}</h1></div><button class="icon" data-do="go" data-to="settings" aria-label="Settings">${icon('gear')}</button></header>
      ${clockCard()}${draftCard()}${hero(day)}${todayFacts(day)}${weekCard(day)}${coachCard()}</div></div>`;
  },
  do: {
    start: b => begin(b.dataset.id, true), open: b => go('preview', { id: b.dataset.id }), swap: () => swapSheet(dayStr()), skip: b => skipSheet(b.dataset.day), mark: () => markDone(dayStr()),
    log: () => startLog(), quick: b => startLog(b.dataset.id), past: b => go('past', { id: Number(b.dataset.id) }),
    toss() { const d = S.draft; S.draft = null; save(); refresh(); toast('Thrown away', 'Undo', () => { S.draft = d; save(); refresh(); }); },
    hide(b) { dismiss(b.dataset.id); refresh(); },
    coach(b) {
      const a = b.dataset.act;
      if (a === 'stretch') go('preview', { id: 'x-stretch' }); else if (a === 'plan') go('plan'); else if (a === 'weigh') weightSheet(); else if (a === 'backup') backup(); else if (a === 'send') sendLog(); else if (a === 'log') startLog();
      else if (a === 'retarget') { const s = suggested(); Object.assign(S.target, { kcal: s.kcal, protein: s.protein, kg: S.you.kg }); save(); refresh(); toast(`Target set to ${int(s.kcal)} kcal`); }
      else { if (a === 'harder') S.prefs.exp = Math.min(3, S.prefs.exp + 1); if (a === 'easier') S.prefs.exp = Math.max(1, S.prefs.exp - 1); newPlan(); go('planready'); }
    },
  },
};
function begin(id, today) {
  const day = dayStr(), p = planned(day), mine = today && p?.w.id === id;
  startWorkout(id, { level: levelOn(day, id), diff: mine && p.swap?.diff !== 'usual' ? p.swap?.diff ?? '' : '', swapFor: mine && p.swap && p.swap.to !== p.swap.from ? p.swap.from ?? '' : '' });
  go('player');
}
export const startAgain = id => go('preview', { id });
/** Records the day's planned workout without playing it. */
function markDone(day) {
  const { w, swap } = planned(day), lv = levelOn(day, w.id), skip = S.skips[day];
  const h = { id: Date.now(), day, time: hhmm(), workout: w.id, name: w.name, secs: mins(w, lv) * 60, n: count(w), completed: true, kcal: expect(w, lv), level: lv, diff: swap && swap.diff !== 'usual' ? swap.diff : '', swapFor: swap && swap.to !== swap.from ? swap.from : '', feel: '' };
  S.history.push(h); delete S.skips[day]; save(); refresh();
  toast(`${w.name} marked as done`, 'Undo', () => { S.history = S.history.filter(x => x !== h); if (skip) S.skips[day] = skip; save(); refresh(); });
}

// workouts tab
export const guideRow = w => html`<button class="li" data-do="go" data-to="preview" data-p="${JSON.stringify({ id: w.id })}"><span class="tile" aria-hidden="true">${fig(mainEx(w), true)}</span><span class="grow"><span class="strong">${w.name}</span><br><span class="small muted clip">${w.focus}</span></span><span class="strong">${mins(w, levelOn(dayStr(), w.id))} min</span></button>`;
screens.train = {
  view() {
    const day = dayStr(), m = monday(day), rec = recentLogs(4), u = units();
    const again = rec.length ? html`<h2>Do it again</h2><div class="card list">${rec.map(h => html`<button class="li" data-do="again" data-id="${h.id}">${tile(move(h.items[0]?.id))}<span class="grow"><span class="strong">${h.name}</span><br><span class="small muted clip">${h.items.map(e => entryText(e, u) || e.name).join(', ')}</span></span>${icon('repeat')}</button>`)}</div>` : '';
    const lib = html`<div class="card list"><button class="li" data-do="go" data-to="library"><span class="tile" aria-hidden="true">${fig('lunge', true)}</span><span class="grow"><span class="strong">Exercise library</span><br><span class="small muted">All ${EXERCISES.length} moves, with form tips and pace</span></span>${icon('next')}</button></div>`;
    const ph = S.plan && phaseOf(S.plan, day);
    return html`<div class="scroll"><div class="col"><header class="stack"><h1>Workouts</h1><div class="row gap8 two"><button class="btn sand sm grow" data-do="log">${icon('plus')}Log a workout</button><button class="btn soft sm grow" data-do="go" data-to="scancode">${icon('qr')}Scan a workout</button></div></header>${clockCard()}
      ${S.plan ? html`<div class="row between base"><h2>Your week</h2><span class="small muted">${ph.t}</span></div>
      <div class="card list">${[1, 2, 3, 4, 5, 6, 7].map(k => {
        const d = addDays(m, k - 1), p = planned(d), now = d === day, w = p?.w;
        if (!p) return html`<div class="li rest"><span class="day ${now ? 'accent strong' : 'muted'}">${dayName(k, 'short')}</span><span class="grow muted">Rest</span></div>`;
        const t = [now ? 'today' : '', p.swap && p.swap.to !== p.swap.from ? 'swapped' : '', planDone(d) ? 'done' : S.skips[d] ? 'skipped' : ''].filter(Boolean).join(', ');
        return html`<button class="li" data-do="go" data-to="preview" data-p="${JSON.stringify({ id: w.id })}"><span class="day ${now ? 'accent strong' : 'muted'}">${dayName(k, 'short')}</span><span class="grow"><span class="strong">${w.name}</span>${t ? html` <span class="tagged ${planDone(d) ? 'ok' : ''}">${t}</span>` : ''}<br><span class="small muted clip">${w.focus}</span></span><span class="strong">${mins(w, levelOn(d, w.id))} min</span></button>`;
      })}</div><button class="btn line wide" data-do="go" data-to="plan">${icon('edit')}Change my plan</button>${again}` : again}${fromFriends()}${timedPart()}
      <div class="row between base"><h2>${S.plan ? 'Short and guided' : 'Follow along'}</h2>${S.plan ? '' : html`<button class="btn text sm" data-do="tune">Adjust</button>`}</div>${S.plan ? '' : html`<p class="muted small">Animated workouts with voice, rep counting and rest timers.</p>`}
      <div class="card list">${guided().map(guideRow)}</div>
      <h2>Workout types</h2><div class="card list">${Object.entries(GROUPS).map(([k, g]) => html`<button class="li" data-do="go" data-to="guides" data-p="${JSON.stringify({ g: k })}"><span class="tile" aria-hidden="true">${fig(g.fig, true)}</span><span class="grow"><span class="strong">${g.name}</span><br><span class="small muted">${g.hint}</span></span>${icon('next')}</button>`)}</div>
      ${lib}
      ${S.plan ? '' : html`<section class="note"><h2>Want a plan instead?</h2><p>Pick your days and minutes, and get a week of guided workouts that adjusts to you. Your log stays.</p><button class="btn fill sm" data-do="go" data-to="plan">Make me a plan</button></section>`}</div></div>`;
  },
  do: { log: () => startLog(), again: b => logAgain(S.history.find(h => h.id === Number(b.dataset.id))), tune: tuneSheet },
};
screens.guides = {
  view({ g }) {
    const have = k => k === 'db' ? S.prefs.db : (S.prefs.gear ?? []).includes(k);
    return html`${bar(GROUPS[g].name)}<div class="scroll"><div class="col"><div class="card list types">${GUIDES.filter(x => x.group === g).map(x => { const w = workout(x.id); return html`<button class="li" data-do="go" data-to="preview" data-p="${JSON.stringify({ id: x.id })}"><span class="tile" aria-hidden="true">${fig(x.fig ?? mainEx(w), true)}</span><span class="grow"><span class="strong">${x.name}</span><br><span class="small muted">${x.hint}</span><br><span class="tagged ${x.need && !x.need.every(have) ? '' : 'ok'}">${needs(x)}</span></span><span class="strong">${mins(w, levelOn(dayStr(), x.id))} min</span></button>`; })}</div>
      <p class="small muted">Made for your level and the limits you set. Tap one to see the moves, swap any of them or make it harder.</p></div></div>`;
  },
};
/** Level and limits for the short guided workouts, for people without a plan. */
async function tuneSheet() {
  const P = structuredClone(S.prefs), body = () => html`<div class="f">Level<div class="seg">${[[1, 'New'], [2, 'Sometimes'], [3, 'A lot']].map(([k, l]) => html`<button data-do="exp" data-v="${k}" aria-pressed="${k === P.exp}">${l}</button>`)}</div></div><div class="f">Go easy on<div class="chips">${Object.entries(LIMITS).map(([k, l]) => html`<button class="chip" data-do="flip" data-k="avoid" data-v="${k}" aria-pressed="${P.avoid.includes(k)}">${l}</button>`)}</div></div><div class="f">Equipment${equipment(P)}</div><button class="btn fill wide" data-do="ok">Save</button>`;
  const again = d => { $('.body', d).innerHTML = body(); }, on = d => prefHandlers(P, () => again(d));
  if (await sheet('Adjust the guided workouts', body(), { exp: (b, _, d) => { P.exp = Number(b.dataset.v); again(d); }, flip: (b, _, d) => on(d).flip(b), db: (b, _, d) => on(d).db(b), ok: (_, c) => c(true) })) { S.prefs = P; newExtras(); refresh(); toast('Guided workouts updated'); }
}

async function swapSheet(day) {
  const p = planned(day), cur = S.swaps[day]; let to = p?.w.id ?? 'x-quick', diff = cur?.diff ?? 'usual';
  const body = () => html`<div class="seg" role="group" aria-label="Difficulty today">${DIFF.map(([k, l]) => html`<button data-do="diff" data-v="${k}" aria-pressed="${k === diff}">${l}</button>`)}</div>
    ${allWorkouts().map(w => html`<button class="pick" data-do="pick" data-id="${w.id}" aria-pressed="${w.id === to}"><span class="grow"><h3>${w.name}</h3><span class="small muted">${w.focus}</span></span><span class="strong">${mins(w, usual(w.id))} min</span></button>`)}
    <button class="btn fill wide" data-do="ok">Use this today</button>${cur ? html`<button class="btn text wide" data-do="undo">Back to the plan</button>` : ''}`;
  const again = d => { $('.body', d).innerHTML = body(); };
  await sheet('Swap today’s workout', body(), {
    diff: (b, _, d) => { diff = b.dataset.v; again(d); }, pick: (b, _, d) => { to = b.dataset.id; again(d); },
    ok: (_, c) => { const from = S.plan.week[weekday(day)] ?? ''; if (to === from && diff === 'usual') delete S.swaps[day]; else S.swaps[day] = { from, to, diff }; save(); c(); }, undo: (_, c) => { delete S.swaps[day]; save(); c(); },
  });
  refresh();
}
async function skipSheet(day) {
  const cur = S.skips[day] ?? {}; let reason = cur.reason ?? '';
  const chips = () => html`${['Sick', 'Sore or hurt', 'Tired', 'Busy', 'Rest day', 'Other'].map(r => html`<button type="button" class="chip" data-do="r" data-v="${r}" aria-pressed="${r === reason}">${r}</button>`)}`;
  await sheet(day === dayStr() ? 'Skip today' : `Skipped ${fmtDay(day, { weekday: 'long' })}`, html`<p class="muted">No guilt. Your coach uses the reason to adjust its advice.</p><div class="chips" id="rs">${chips()}</div><label class="f">Note (optional)<textarea class="in" name="note" maxlength="300">${cur.note}</textarea></label><button class="btn fill wide" data-do="ok">Save</button>${S.skips[day] ? html`<button class="btn text wide" data-do="undo">Not skipped after all</button>` : ''}`, {
    r: (b, _, d) => { reason = reason === b.dataset.v ? '' : b.dataset.v; $('#rs', d).innerHTML = chips(); },
    ok: (_, c, d) => { S.skips[day] = { reason, note: $('[name=note]', d).value.trim(), workout: planned(day)?.w.id ?? '', name: planned(day)?.w.name ?? '' }; save(); c(); }, undo: (_, c) => { delete S.skips[day]; save(); c(); },
  });
  refresh();
}

// preview
export const exRow = (id, target, swap) => html`<div class="card row" style="padding:8px"><button class="row grow" data-do="go" data-to="exercise" data-p="${JSON.stringify({ id })}" style="text-align:left"><span class="thumb">${fig(id, true)}</span><span class="grow"><span class="strong">${EX[id].name}</span><br><span class="small muted">${EX[id].muscles}</span></span>${target ? html`<h3>${target}</h3>` : ''}</button>${swap ? html`<button class="icon" data-do="swapex" data-id="${id}" aria-label="Swap ${EX[id].name} for another exercise">${icon('swap')}</button>` : html`<span style="width:6px"></span>`}</div>`;
screens.preview = {
  view({ id }) {
    const w = workout(id); if (!w) return html`${bar('Workout')}<div class="col"><p>This workout is no longer in your plan.</p></div>`;
    const day = dayStr(), lv = levelOn(day, id), one = S.swaps[day]?.to === id && S.swaps[day].diff !== 'usual', steps = planSteps(w, lv, 0).filter(s => s.ex && s.round === 1), type = guideOf(id), fixed = w.blocks.some(b => b.fixed), ph = S.plan ? phaseOf(S.plan, day) : { m: 1 }, burnt = expect(w, lv);
    return html`${bar(w.name)}<div class="scroll"><div class="col gap8" style="padding-top:4px"><p class="muted">${w.focus}</p>${type ? html`<p class="strong">${needs(type) === 'No equipment' ? 'No equipment needed' : `You need: ${needs(type).toLowerCase()}`}</p>${type.note ? html`<p class="note small">${type.note}</p>` : ''}` : ''}${shareRow(w)}
      <div class="card row"><div class="grow"><div class="strong">Difficulty ${Math.round(usual(id) * 100)}%</div><div class="small muted">${one ? 'Plus today’s one-off change from Swap.' : ph.m !== 1 ? `${ph.t}, so today runs at ${Math.round(lv * 100)}%.` : fixed ? 'Adds or drops rounds. The clock stays the same.' : 'Scales reps and times. Your feedback moves it 10%.'}</div></div><button class="icon" data-do="lv" data-v="-0.1" aria-label="Easier">${icon('minus')}</button><button class="icon" data-do="lv" data-v="0.1" aria-label="Harder">${icon('plus')}</button></div>
      ${w.blocks.map(b => { const l = steps.filter(s => s.block === b.name), n = l[0]?.rounds ?? 1; return html`<div class="row between" style="margin-top:12px"><h2>${b.name}</h2><span class="small muted">${restText(b, n)}</span></div>${l.map(s => exRow(s.ex, targetText(s), true))}`; })}${Object.keys(S.guides?.[id] ?? {}).length ? html`<button class="btn text" data-do="original">Back to the original moves</button>` : ''}</div></div>
      <div class="foot"><button class="btn fill wide" data-do="start" data-id="${id}">${icon('play')}Start · ${mins(w, lv)} min${burnt ? ` · ~${int(burnt)} kcal` : ''}</button></div>`;
  },
  do: {
    start: b => begin(b.dataset.id, true), share: (_, { id }) => shareWorkout(workout(id)), more: (_, { id }) => savedMenu(id),
    lv(b, { id }) { setLevel(id, usual(id) + Number(b.dataset.v)); refresh(); },
    original(_, { id }) { delete S.guides[id]; save(); refresh(); },
    async swapex(b, { id }) {
      const w = workout(id), type = guideOf(id), from = b.dataset.id, used = w.blocks.flatMap(x => x.items.map(i => i.ex)), alts = alternatives(from, type ? guidePrefs(id, S.prefs) : S.prefs, used).slice(0, 8);
      const to = await sheet(`Instead of ${EX[from].name.toLowerCase()}`, alts.length ? html`${alts.map(x => html`<button class="pick" data-do="to" data-id="${x.id}" style="padding:8px"><span class="thumb">${fig(x.id, true)}</span><span class="grow"><span class="strong">${x.name}</span><br><span class="small muted">${x.muscles} · ${['', 'easier', 'medium', 'hard'][x.meta.lv]}</span></span></button>`)}` : html`<p>Nothing similar fits your settings. Change them in “Change my plan”.</p>`, { to: (x, c) => c(x.dataset.id) });
      if (!to) return;
      if (type) { // these are made fresh each time, so only the choice is kept
        const was = w.blocks.flatMap(x => x.items).find(i => i.ex === from).was, before = structuredClone(S.guides ?? {}); S.guides ??= {}; (S.guides[id] ??= {})[was] = to; save(); refresh();
        return toast(`${EX[to].name} it is`, 'Undo', () => { S.guides = before; save(); refresh(); });
      }
      const old = structuredClone(w);
      for (const k of w.blocks) for (const i of k.items) if (i.ex === from) { i.ex = to; if (EX[to].kind === 'time' && i.reps) { delete i.reps; i.secs = EX[to].meta.amt; } else if (EX[to].kind === 'reps' && i.secs && k.name === 'Main circuit') { delete i.secs; i.reps = EX[to].meta.amt; } }
      save(); refresh(); toast(`${EX[to].name} it is`, 'Undo', () => { Object.assign(w, old); save(); refresh(); });
    },
  },
};

// exercises
export const tempoSliders = id => { const t = tempoOf(id, S.settings.tempo); return html`${EX[id].knobs.map(k => html`<label class="f"><span class="row between"><span>${k.label}</span><output class="strong ink">${t[k.key]} s</output></span><input type="range" name="t" data-k="${k.key}" min="${k.min}" max="${k.max}" step="${k.step}" value="${t[k.key]}" style="width:100%;height:44px;accent-color:var(--main)"></label>`)}<p class="small muted" data-pace>About ${paceOf(id, t)} a minute. The figure, counter and voice all follow this pace.</p>`; };
export function setTempo(id, el, onCycle) {
  const a = cycle(EX[id], tempoOf(id, S.settings.tempo)), v = Math.round(el.value * 100) / 100;
  (S.settings.tempo[id] ??= {})[el.dataset.k] = v; save();
  const t = tempoOf(id, S.settings.tempo), box = el.closest('.body, .col'); $('output', el.closest('label')).textContent = `${v} s`; $('[data-pace]', box).textContent = `About ${paceOf(id, t)} a minute. The figure, counter and voice all follow this pace.`; onCycle?.(a, cycle(EX[id], t));
}
export const tempoHandlers = (id, _, onCycle) => ({ 'input:t': el => setTempo(id, el, onCycle) });
screens.exercise = {
  view: ({ id }) => html`${bar(EX[id].name)}<div class="scroll"><div class="col"><div class="stage info">${fig(id)}</div><p class="strong accent">${EX[id].muscles}</p><ul class="stack gap8" style="margin:0;padding-left:20px">${EX[id].tips.map(t => html`<li>${t}</li>`)}</ul>
    <div class="row between" style="margin-top:10px"><h2>Pace</h2>${S.settings.tempo[id] ? html`<button class="btn text" data-do="reset">Reset</button>` : ''}</div>${tempoSliders(id)}</div></div><div class="foot"><button class="btn line wide" data-do="log">${icon('plus')}Log this exercise</button></div>`,
  on: { 'input:t': (el, { id }) => setTempo(id, el) }, do: { log: (_, { id }) => startLog(id), reset(_, { id }) { delete S.settings.tempo[id]; save(); refresh(); } },
};
let area = '', kit = '', find = '';
const gearIs = (...l) => x => x.meta.gear.some(g => l.includes(g));
const KITS = {
  none: ['No equipment', x => !x.meta.gear.length && x.meta.pat !== 'stretch'], calm: ['Stretch & yoga', x => x.meta.pat === 'stretch'], db: ['Dumbbells', gearIs('db')], kb: ['Kettlebell', gearIs('kb')], bb: ['Barbell', gearIs('bb')], band: ['Bands', gearIs('band')],
  bar: ['Bars & rings', gearIs('pull', 'bars', 'rings', 'climbrope')], gym: ['Machines & cables', gearIs('machine', 'cable')],
};
function libList() {
  const qs = words(find).map(stem), rank = x => score(qs, words(x.name), words(`${x.muscles} ${x.meta.area.join(' ')} ${move(x.id)?.alt ?? ''}`));
  let l = EXERCISES.filter(x => (!area || x.meta.area.includes(area)) && (!kit || KITS[kit][1](x)));
  if (qs.length) l = l.map(x => [rank(x), x]).filter(r => r[0]).sort((a, b) => b[0] - a[0]).map(r => r[1]);
  return html`<p class="small muted" role="status">${plural(l.length, 'exercise')}</p>${l.map(x => exRow(x.id))}${l.length ? '' : html`<p class="muted">Nothing fits all of that. Try fewer filters.</p>`}`;
}
const chipRow = (what, list, cur, name) => html`<div class="chips slide" role="group" aria-label="${name}">${list.map(([k, l]) => html`<button class="chip" data-do="${what}" data-v="${k}" aria-pressed="${k === cur}">${l}</button>`)}</div>`;
const showLib = () => { const b = $('#lib'); b.innerHTML = libList(); animate(b); }, press = b => { for (const c of b.parentElement.children) c.setAttribute('aria-pressed', c === b); showLib(); };
screens.library = {
  view: () => { find = ''; return html`${bar('Exercises')}<div class="scroll"><div class="col gap8"><form class="find">${icon('search')}<input class="in" type="search" name="find" placeholder="Search exercises" aria-label="Search exercises" autocomplete="off" autocorrect="off" enterkeyhint="search"></form>
    ${chipRow('area', [['', 'Whole body'], ...Object.entries(FOCUS)], area, 'Body area')}${chipRow('kit', [['', 'Any equipment'], ...Object.entries(KITS).map(([k, v]) => [k, v[0]])], kit, 'Equipment')}<div id="lib" class="stack gap8">${libList()}</div></div></div>`; },
  on: { 'input:find': el => { find = el.value; showLib(); } },
  do: { area(b) { area = b.dataset.v; press(b); }, kit(b) { kit = b.dataset.v; press(b); } },
};

// plan builder (also used by onboarding)
export const picks = (obj, cur, name) => html`${Object.entries(obj).map(([k, v]) => html`<button type="button" class="pick" data-do="set" data-k="${name}" data-v="${k}" aria-pressed="${String(cur) === k}"><span class="grow"><span class="strong">${v.name}</span><br><span class="small muted">${v.hint}</span></span>${String(cur) === k ? icon('check') : ''}</button>`)}`;
const multi = (obj, cur, name) => html`<div class="chips">${Object.entries(obj).map(([k, l]) => html`<button type="button" class="chip" data-do="flip" data-k="${name}" data-v="${k}" aria-pressed="${cur.includes(k)}">${l}</button>`)}</div>`;
export const daysAndTime = P => html`<h2>Which days?</h2><div class="week">${[1, 2, 3, 4, 5, 6, 7].map(d => html`<button type="button" class="${P.weekdays.includes(d) ? 'done' : ''}" data-do="day" data-v="${d}" aria-pressed="${P.weekdays.includes(d)}" aria-label="${dayName(d)}"><span>${dayName(d, 'narrow')}</span><b>${P.weekdays.includes(d) ? '✓' : ''}</b></button>`)}</div>
  <h2>How long each time?</h2><div class="chips">${[10, 15, 20, 30, 45].map(m => html`<button type="button" class="chip" data-do="mins" data-v="${m}" aria-pressed="${m === P.mins}">${m} min</button>`)}</div>`;
export const focusAndLimits = P => html`<h2>Anything to focus on?</h2><p class="muted small">Up to two. Leave empty for a balanced week.</p>${multi(FOCUS, P.focus, 'focus')}<h2>Anything to go easy on?</h2><p class="muted small">Moves that load these are left out completely.</p>${multi(LIMITS, P.avoid, 'avoid')}
  <h2>What do you have?</h2><p class="muted small">Moves that need anything else are left out. Filled water bottles work as dumbbells.</p>${equipment(P)}`;
const equipment = P => html`<div class="chips">${Object.entries(EQUIP).map(([k, l]) => k === 'db' ? html`<button type="button" class="chip" data-do="db" aria-pressed="${!!P.db}">${l}</button>` : html`<button type="button" class="chip" data-do="flip" data-k="gear" data-v="${k}" aria-pressed="${(P.gear ?? []).includes(k)}">${l}</button>`)}</div>`;
export const prefHandlers = (P, again) => ({
  flip(b) { const l = P[b.dataset.k] ??= [], v = b.dataset.v, i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else { l.push(v); if (b.dataset.k === 'focus' && l.length > 2) l.shift(); } again(); },
  day(b) { const d = Number(b.dataset.v), i = P.weekdays.indexOf(d); if (i >= 0) { if (P.weekdays.length > 1) P.weekdays.splice(i, 1); else toast('Pick at least one day.'); } else P.weekdays.push(d); P.weekdays.sort(); again(); },
  mins(b) { P.mins = Number(b.dataset.v); again(); }, db() { P.db = !P.db; again(); },
});
let D = null;
screens.plan = {
  view: () => { D ??= { goal: S.goal, prefs: structuredClone(S.prefs) }; return html`${bar(S.plan ? 'Change my plan' : 'Make a plan')}<div class="scroll"><div class="col"><h2>Goal</h2>${picks(GOALS, D.goal, 'goal')}<h2>Level</h2>${picks(LEVELS, D.prefs.exp, 'exp')}${daysAndTime(D.prefs)}${focusAndLimits(D.prefs)}</div></div><div class="foot"><button class="btn fill wide" data-do="make">Make my plan</button></div>`; },
  leave() { D = null; },
  do: {
    set(b) { if (b.dataset.k === 'goal') D.goal = b.dataset.v; else D.prefs.exp = Number(b.dataset.v); refresh(); },
    flip: b => prefHandlers(D.prefs, refresh).flip(b), day: b => prefHandlers(D.prefs, refresh).day(b), mins: b => prefHandlers(D.prefs, refresh).mins(b), db: () => prefHandlers(D.prefs, refresh).db(),
    make() {
      const changed = D.goal !== S.goal; S.goal = D.goal; S.prefs = D.prefs; newPlan();
      if (changed && S.target.by === 'app') { S.target.cut = null; const s = suggested(); if (s) Object.assign(S.target, { kcal: s.kcal, protein: s.protein, kg: S.you.kg }); save(); }
      replace('planready');
    },
  },
};
screens.planready = {
  view: () => html`${bar('Your new plan')}<div class="scroll"><div class="col"><div class="card list">${[1, 2, 3, 4, 5, 6, 7].map(k => { const w = workout(S.plan.week[k]); return w ? html`<button class="li" data-do="go" data-to="preview" data-p="${JSON.stringify({ id: w.id })}"><span class="day strong accent">${dayName(k, 'short')}</span><span class="grow"><h3>${w.name}</h3><span class="small muted">${w.focus}</span></span><span class="strong">${mins(w, 1)} min</span></button>` : html`<div class="li rest muted"><span class="day">${dayName(k, 'short')}</span><span>Rest</span></div>`; })}</div>
    <h2>Why this plan</h2><ul class="stack gap8" style="margin:0;padding-left:20px">${S.plan.why.map(t => html`<li>${t}</li>`)}</ul><button class="btn line wide" data-do="again">${icon('swap')}Shuffle for different moves</button></div></div><div class="foot"><button class="btn fill wide" data-do="ok">Looks good</button></div>`,
  do: { again() { newPlan(); refresh(); toast('Shuffled'); }, ok: () => tab('home') },
};
