// Workout tab, previews, exercise library and plan builder.
import { S, save, planned, levelOn, usual, setLevel, workout, allWorkouts, doneDays, setWeight, streak } from './store.js';
import { EX, EXERCISES } from './exercises.js';
import { makePlan, minutesOf, planSteps, targetText, tempoOf, paceOf, phaseOf, alternatives, allowed, GOALS, LEVELS, FOCUS, LIMITS } from './planner.js';
import { cycle } from './rig.js';
import { dayStr, addDays, monday, weekday, fmtDay, dayName, relDay } from './dates.js';
import { suggest } from './body.js';
import { coachNotes, dismiss, nameOf } from './coach.js';
import { screens, go, back, refresh, replace, bar, tab } from './nav.js';
import { $, html, icon, fig, sheet, toast, plural, int, confirmSheet, animate } from './ui.js';
import { startWorkout } from './player.js';
import { weightSheet, backup } from './progress.js';
import { sendLog } from './friends.js';

const mins = (w, lv) => Math.round(minutesOf(w, lv, S.settings.prepSecs, S.settings.tempo));
const count = w => w.blocks.reduce((a, b) => a + b.rounds * b.items.length, 0);
const mainEx = w => (w.blocks.find(b => b.rounds > 1) ?? w.blocks[1] ?? w.blocks[0]).items[0].ex;
const DIFF = [['easy', 'Easier'], ['usual', 'Usual'], ['hard', 'Harder']];

// today
function todayCard(day) {
  const p = planned(day), done = doneDays().has(day), skip = !done && S.skips[day];
  if (!p && !S.history.length) { const next = [1, 2, 3, 4, 5, 6].map(i => addDays(day, i)).find(planned); return html`<section class="note"><h2>First workout: ${relDay(next).toLowerCase() === 'tomorrow' ? 'tomorrow' : fmtDay(next, { weekday: 'long' })}</h2><p>${planned(next).w.name}, about ${mins(planned(next).w, 1)} minutes. Or start now if you feel like it.</p><div class="row wrap" style="margin-top:12px"><button class="btn line sm" data-do="start" data-id="${planned(next).w.id}">Start it now</button><button class="btn line sm" data-do="open" data-id="x-stretch">Stretch 10 min</button></div></section>`; }
  if (!p) return html`<section class="note"><h2>${done ? 'Extra credit' : 'Rest day'}</h2><p>${done ? 'You trained on a rest day. Nice.' : 'Nothing planned. Muscles grow on days like this one. A walk or a stretch is plenty.'}</p><div class="row wrap" style="margin-top:12px"><button class="btn line sm" data-do="open" data-id="x-stretch">Stretch 10 min</button><button class="btn line sm" data-do="swap">Train anyway</button></div></section>`;
  const { w, swap } = p, lv = levelOn(day, w.id);
  return html`<section class="today"><div class="row" style="align-items:flex-start"><div class="grow stack tight"><h2>${w.name}</h2><p class="small">${w.focus}</p><p class="strong" style="margin-top:6px">${mins(w, lv)} min · ${count(w)} exercises</p>
      ${swap ? html`<p class="small">${swap.to === swap.from ? '' : `Instead of ${nameOf(swap.from)}`}${swap.diff !== 'usual' ? `${swap.to === swap.from ? '' : ' · '}${swap.diff === 'easy' ? 'Easier' : 'Harder'} today` : ''}</p>` : ''}
      ${done ? html`<p class="strong">Done today ✓</p>` : skip ? html`<p class="strong">Skipped${skip.reason ? ` · ${skip.reason}` : ''}</p>` : ''}</div><div class="fig-box">${fig(mainEx(w))}</div></div>
    <div class="row gap8" style="margin-top:14px"><button class="btn white" data-do="start" data-id="${w.id}">${done ? 'Go again' : skip ? 'Start anyway' : 'Start'}</button><button class="btn ghost" data-do="open" data-id="${w.id}">Preview</button></div>
    <div class="row between">${done ? '' : html`<button class="btn text" data-do="swap">${icon('swap')}Swap</button><button class="btn text" data-do="skip" data-day="${day}">${icon('skip')}${skip ? 'Edit skip' : 'Skip today'}</button>`}</div></section>`;
}
function coachCard() {
  const n = coachNotes()[0]; if (!n) return '';
  return html`<section class="${n.warn ? 'warn' : 'card'}"><div class="row" style="align-items:flex-start"><div class="grow stack tight"><h3>${n.title}</h3><p>${n.text}</p></div><button class="icon" data-do="hide" data-id="${n.id}" aria-label="Dismiss" style="margin:-8px -8px 0 0">${icon('close')}</button></div>${n.act ? html`<button class="btn soft sm" data-do="coach" data-act="${n.act}" style="margin-top:10px">${n.label}</button>` : ''}</section>`;
}
function weekStrip(day) {
  const m = monday(day), done = doneDays();
  return html`<div class="week">${[0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = addDays(m, i), dn = done.has(d), sk = !dn && S.skips[d], off = !planned(d), can = !dn && !off && d <= day && d >= S.plan.made;
    const inner = html`<span>${dayName(i + 1, 'narrow')}</span><b>${dn ? '✓' : sk ? '–' : Number(d.slice(8))}</b>`, cls = `${d === day ? 'now' : ''} ${dn ? 'done' : sk ? 'skip' : off ? 'off' : ''}`, say = `${dayName(i + 1)}: ${dn ? 'done' : sk ? 'skipped' : off ? 'rest day' : 'planned'}`;
    return can ? html`<button class="${cls}" data-do="skip" data-day="${d}" aria-label="${say}. Tap to say why you skipped.">${inner}</button>` : html`<div class="${cls}" role="img" aria-label="${say}">${inner}</div>`;
  })}</div>`;
}
screens.home = {
  view() {
    const day = dayStr(), m = monday(day), done = doneDays(), ph = phaseOf(S.plan, day), n = streak(day), missed = [0, 1, 2, 3, 4, 5, 6].some(i => { const d = addDays(m, i); return d < day && d >= S.plan.made && planned(d) && !done.has(d) && !S.skips[d]; });
    return html`<div class="scroll"><div class="col">
      <header class="row"><div class="grow"><div class="small strong blue">${fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}${n > 1 ? ` · ${n} in a row` : ''}</div><h1>${S.you.name ? `Hi ${S.you.name}` : 'Today'}</h1></div><button class="icon" data-do="go" data-to="settings" aria-label="Settings">${icon('gear')}</button></header>
      ${todayCard(day)}${coachCard()}${weekStrip(day)}${missed ? html`<p class="small muted">Missed a day? Tap it to note why.</p>` : ''}
      <div class="row between" style="margin-top:8px"><h2>Your week</h2><span class="small muted">${ph.t}</span></div>
      <div class="card list">${[1, 2, 3, 4, 5, 6, 7].filter(k => S.plan.week[k]).map(k => {
        const d = addDays(m, k - 1), { w, swap } = planned(d), lv = levelOn(d, w.id), t = [d === day ? 'today' : '', swap && swap.to !== swap.from ? 'swapped' : '', done.has(d) ? 'done' : S.skips[d] ? 'skipped' : ''].filter(Boolean).join(' · ');
        return html`<button class="li" data-do="open" data-id="${w.id}"><span style="width:86px" class="${d === day ? 'blue strong' : 'muted'}">${dayName(k)}${t ? html`<br><span class="small">${t}</span>` : ''}</span><span class="grow"><h3>${w.name}</h3><span class="small muted">${w.focus}</span></span><span class="strong">${mins(w, lv)} min</span></button>`;
      })}</div>
      <button class="btn line wide" data-do="go" data-to="plan">${icon('edit')}Change my plan</button>
      <button class="btn line wide" data-do="go" data-to="library">All ${EXERCISES.length} exercises</button></div></div>`;
  },
  do: {
    start: b => begin(b.dataset.id, true), open: b => go('preview', { id: b.dataset.id }), swap: () => swapSheet(dayStr()), skip: b => skipSheet(b.dataset.day),
    hide(b) { dismiss(b.dataset.id); refresh(); },
    coach(b) {
      const a = b.dataset.act;
      if (a === 'stretch') go('preview', { id: 'x-stretch' }); else if (a === 'plan') go('plan'); else if (a === 'weigh') weightSheet(); else if (a === 'backup') backup(); else if (a === 'send') sendLog();
      else if (a === 'retarget') { const s = suggest(S.you, S.goal); Object.assign(S.target, { kcal: s.kcal, protein: s.protein, kg: S.you.kg }); save(); refresh(); toast(`Target set to ${int(s.kcal)} kcal`); }
      else { if (a === 'harder') S.prefs.exp = Math.min(3, S.prefs.exp + 1); if (a === 'easier') S.prefs.exp = Math.max(1, S.prefs.exp - 1); newPlan(); go('planready'); }
    },
  },
};
function begin(id, today) {
  const day = dayStr(), p = planned(day), mine = today && p?.w.id === id;
  startWorkout(id, { level: levelOn(day, id), diff: mine && p.swap?.diff !== 'usual' ? p.swap?.diff ?? '' : '', swapFor: mine && p.swap && p.swap.to !== p.swap.from ? p.swap.from ?? '' : '' });
  go('player');
}
export function newPlan() { S.plan = makePlan({ goal: S.goal, prefs: S.prefs }); S.settings.level = {}; const t = dayStr(); for (const d in S.swaps) if (d >= t) delete S.swaps[d]; save(); }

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
const exRow = (id, target, swap) => html`<div class="card row" style="padding:8px"><button class="row grow" data-do="go" data-to="exercise" data-p="${JSON.stringify({ id })}" style="text-align:left"><span class="thumb">${fig(id, true)}</span><span class="grow"><span class="strong">${EX[id].name}</span><br><span class="small muted">${EX[id].muscles}</span></span>${target ? html`<h3>${target}</h3>` : ''}</button>${swap ? html`<button class="icon" data-do="swapex" data-id="${id}" aria-label="Swap ${EX[id].name} for another exercise">${icon('swap')}</button>` : html`<span style="width:6px"></span>`}</div>`;
screens.preview = {
  view({ id }) {
    const w = workout(id); if (!w) return html`${bar('Workout')}<div class="col"><p>This workout is no longer in your plan.</p></div>`;
    const day = dayStr(), lv = levelOn(day, id), one = S.swaps[day]?.to === id && S.swaps[day].diff !== 'usual', steps = planSteps(w, lv, 0).filter(s => s.ex && s.round === 1), ph = phaseOf(S.plan, day);
    return html`${bar(w.name)}<div class="scroll"><div class="col gap8" style="padding-top:4px"><p class="muted">${w.focus}</p>
      <div class="card row"><div class="grow"><div class="strong">Difficulty ${Math.round(usual(id) * 100)}%</div><div class="small muted">${one ? 'Plus today’s one-off change from Swap.' : ph.m !== 1 ? `${ph.t}, so today runs at ${Math.round(lv * 100)}%.` : 'Scales reps and times. Your feedback moves it 10%.'}</div></div><button class="icon" data-do="lv" data-v="-0.1" aria-label="Easier">${icon('minus')}</button><button class="icon" data-do="lv" data-v="0.1" aria-label="Harder">${icon('plus')}</button></div>
      ${w.blocks.map(b => html`<div class="row between" style="margin-top:12px"><h2>${b.name}</h2><span class="small muted">${b.rounds > 1 ? `${b.rounds} rounds · ` : ''}${b.rest} s rest</span></div>${steps.filter(s => s.block === b.name).map(s => exRow(s.ex, targetText(s), true))}`)}</div></div>
      <div class="foot"><button class="btn fill wide" data-do="start" data-id="${id}">Start · ${mins(w, lv)} min</button></div>`;
  },
  do: {
    start: b => begin(b.dataset.id, true),
    lv(b, { id }) { setLevel(id, usual(id) + Number(b.dataset.v)); refresh(); },
    async swapex(b, { id }) {
      const w = workout(id), from = b.dataset.id, used = w.blocks.flatMap(x => x.items.map(i => i.ex)), alts = alternatives(from, S.prefs, used).slice(0, 8);
      const to = await sheet(`Instead of ${EX[from].name.toLowerCase()}`, alts.length ? html`${alts.map(x => html`<button class="pick" data-do="to" data-id="${x.id}" style="padding:8px"><span class="thumb">${fig(x.id, true)}</span><span class="grow"><span class="strong">${x.name}</span><br><span class="small muted">${x.muscles} · ${['', 'easier', 'medium', 'hard'][x.meta.lv]}</span></span></button>`)}` : html`<p>Nothing similar fits your settings. Change them in “Change my plan”.</p>`, { to: (x, c) => c(x.dataset.id) });
      if (!to) return;
      const old = structuredClone(w);
      for (const k of w.blocks) for (const i of k.items) if (i.ex === from) { i.ex = to; if (EX[to].kind === 'time' && i.reps) { delete i.reps; i.secs = EX[to].meta.amt; } else if (EX[to].kind === 'reps' && i.secs && k.name === 'Main circuit') { delete i.secs; i.reps = EX[to].meta.amt; } }
      save(); refresh(); toast(`${EX[to].name} it is`, 'Undo', () => { Object.assign(w, old); save(); refresh(); });
    },
  },
};

// exercises
export const tempoSliders = id => { const t = tempoOf(id, S.settings.tempo); return html`${EX[id].knobs.map(k => html`<label class="f"><span class="row between"><span>${k.label}</span><output class="strong ink">${t[k.key]} s</output></span><input type="range" name="t" data-k="${k.key}" min="${k.min}" max="${k.max}" step="${k.step}" value="${t[k.key]}" style="width:100%;height:32px;accent-color:var(--blue)"></label>`)}<p class="small muted" data-pace>About ${paceOf(id, t)} a minute. The figure, counter and voice all follow this pace.</p>`; };
export function setTempo(id, el, onCycle) {
  const a = cycle(EX[id], tempoOf(id, S.settings.tempo)), v = Math.round(el.value * 100) / 100;
  (S.settings.tempo[id] ??= {})[el.dataset.k] = v; save();
  const t = tempoOf(id, S.settings.tempo), box = el.closest('.body, .col'); $('output', el.closest('label')).textContent = `${v} s`; $('[data-pace]', box).textContent = `About ${paceOf(id, t)} a minute. The figure, counter and voice all follow this pace.`; onCycle?.(a, cycle(EX[id], t));
}
export const tempoHandlers = (id, _, onCycle) => ({ 'input:t': el => setTempo(id, el, onCycle) });
screens.exercise = {
  view: ({ id }) => html`${bar(EX[id].name)}<div class="scroll"><div class="col"><div class="stage info">${fig(id)}</div><p class="strong blue">${EX[id].muscles}</p><ul class="stack gap8" style="margin:0;padding-left:20px">${EX[id].tips.map(t => html`<li>${t}</li>`)}</ul>
    <div class="row between" style="margin-top:10px"><h2>Pace</h2>${S.settings.tempo[id] ? html`<button class="btn text" data-do="reset">Reset</button>` : ''}</div>${tempoSliders(id)}</div></div>`,
  on: { 'input:t': (el, { id }) => setTempo(id, el) }, do: { reset(_, { id }) { delete S.settings.tempo[id]; save(); refresh(); } },
};
let area = '';
screens.library = {
  view: () => html`${bar('Exercises')}<div class="scroll"><div class="col gap8"><div class="chips slide">${[['', 'All'], ...Object.entries(FOCUS), ['db', 'Dumbbells']].map(([k, l]) => html`<button class="chip" data-do="area" data-v="${k}" aria-pressed="${k === area}">${l}</button>`)}</div>${EXERCISES.filter(x => !area || (area === 'db' ? x.meta.db : x.meta.area.includes(area))).map(x => exRow(x.id))}</div></div>`,
  do: { area(b) { area = b.dataset.v; refresh(); } },
};

// plan builder (also used by onboarding)
export const picks = (obj, cur, name) => html`${Object.entries(obj).map(([k, v]) => html`<button type="button" class="pick" data-do="set" data-k="${name}" data-v="${k}" aria-pressed="${String(cur) === k}"><span class="grow"><span class="strong">${v.name}</span><br><span class="small muted">${v.hint}</span></span>${String(cur) === k ? icon('check') : ''}</button>`)}`;
const multi = (obj, cur, name) => html`<div class="chips">${Object.entries(obj).map(([k, l]) => html`<button type="button" class="chip" data-do="flip" data-k="${name}" data-v="${k}" aria-pressed="${cur.includes(k)}">${l}</button>`)}</div>`;
export const daysAndTime = P => html`<h2>Which days?</h2><div class="week">${[1, 2, 3, 4, 5, 6, 7].map(d => html`<button type="button" class="${P.weekdays.includes(d) ? 'done' : ''}" data-do="day" data-v="${d}" aria-pressed="${P.weekdays.includes(d)}" aria-label="${dayName(d)}"><span>${dayName(d, 'narrow')}</span><b>${P.weekdays.includes(d) ? '✓' : ''}</b></button>`)}</div>
  <h2>How long each time?</h2><div class="chips">${[10, 15, 20, 30, 45].map(m => html`<button type="button" class="chip" data-do="mins" data-v="${m}" aria-pressed="${m === P.mins}">${m} min</button>`)}</div>`;
export const focusAndLimits = P => html`<h2>Anything to focus on?</h2><p class="muted small">Up to two. Leave empty for a balanced week.</p>${multi(FOCUS, P.focus, 'focus')}<h2>Anything to go easy on?</h2><p class="muted small">Moves that load these are left out completely.</p>${multi(LIMITS, P.avoid, 'avoid')}
  <h2>Equipment</h2><button type="button" class="toggle card" style="padding:12px 16px" role="switch" aria-checked="${P.db}" data-do="db"><span class="grow"><span class="strong">I have dumbbells</span><br><span class="small muted">Or filled water bottles. Adds curls, rows and presses.</span></span><i></i></button>`;
export const prefHandlers = (P, again) => ({
  flip(b) { const l = P[b.dataset.k], v = b.dataset.v, i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else { l.push(v); if (b.dataset.k === 'focus' && l.length > 2) l.shift(); } again(); },
  day(b) { const d = Number(b.dataset.v), i = P.weekdays.indexOf(d); if (i >= 0) { if (P.weekdays.length > 1) P.weekdays.splice(i, 1); else toast('Pick at least one day.'); } else P.weekdays.push(d); P.weekdays.sort(); again(); },
  mins(b) { P.mins = Number(b.dataset.v); again(); }, db() { P.db = !P.db; again(); },
});
let D = null;
screens.plan = {
  view: () => { D ??= { goal: S.goal, prefs: structuredClone(S.prefs) }; return html`${bar('Change my plan')}<div class="scroll"><div class="col"><h2>Goal</h2>${picks(GOALS, D.goal, 'goal')}<h2>Level</h2>${picks(LEVELS, D.prefs.exp, 'exp')}${daysAndTime(D.prefs)}${focusAndLimits(D.prefs)}</div></div><div class="foot"><button class="btn fill wide" data-do="make">Make my plan</button></div>`; },
  leave() { D = null; },
  do: {
    set(b) { if (b.dataset.k === 'goal') D.goal = b.dataset.v; else D.prefs.exp = Number(b.dataset.v); refresh(); },
    flip: b => prefHandlers(D.prefs, refresh).flip(b), day: b => prefHandlers(D.prefs, refresh).day(b), mins: b => prefHandlers(D.prefs, refresh).mins(b), db: () => prefHandlers(D.prefs, refresh).db(),
    make() {
      const changed = D.goal !== S.goal; S.goal = D.goal; S.prefs = D.prefs; newPlan();
      if (changed && S.target.by === 'app') { const s = suggest(S.you, S.goal); if (s) Object.assign(S.target, { kcal: s.kcal, protein: s.protein, kg: S.you.kg }); save(); }
      replace('planready');
    },
  },
};
screens.planready = {
  view: () => html`${bar('Your new plan')}<div class="scroll"><div class="col"><div class="card list">${[1, 2, 3, 4, 5, 6, 7].map(k => { const w = workout(S.plan.week[k]); return w ? html`<button class="li" data-do="go" data-to="preview" data-p="${JSON.stringify({ id: w.id })}"><span style="width:44px" class="strong blue">${dayName(k, 'short')}</span><span class="grow"><h3>${w.name}</h3><span class="small muted">${w.focus}</span></span><span class="strong">${mins(w, 1)} min</span></button>` : html`<div class="li muted"><span style="width:44px">${dayName(k, 'short')}</span><span>Rest</span></div>`; })}</div>
    <h2>Why this plan</h2><ul class="stack gap8" style="margin:0;padding-left:20px">${S.plan.why.map(t => html`<li>${t}</li>`)}</ul><button class="btn line wide" data-do="again">${icon('swap')}Shuffle for different moves</button></div></div><div class="foot"><button class="btn fill wide" data-do="ok">Looks good</button></div>`,
  do: { again() { newPlan(); refresh(); toast('Shuffled'); }, ok: () => tab('home') },
};
