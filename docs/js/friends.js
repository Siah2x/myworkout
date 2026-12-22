// Sending a log to someone, and reading the logs people send you.
import { S, APP, ours, save, sum, units } from './store.js';
import { entryText, gearText, loadText, EFFORT } from './moves.js';
import { boardsOf, readBoard, headline, lineText, scoreText } from './timed.js';
import { dayStr, addDays, fmtDay, relDay, clock } from './dates.js';
import { fmtKg } from './body.js';
import { GOALS } from './planner.js';
import { screens, go, refresh, bar } from './nav.js';
import { $, html, icon, sheet, toast, int, plural, share, confirmSheet } from './ui.js';
import { kcalChart, weightChart, chartTips } from './progress.js';

export const MAKER = 'Siah2x';
const KEY = 'myworkout.friends';
const DAYS = 90;
const BEST = 10; // high scores sent for each timed workout
const FEEL = { easy: 'too easy', right: 'just right', hard: 'too hard' };

// Sending

function makeLog(parts) {
  const from = addDays(dayStr(), -DAYS), recent = x => x.day >= from;
  S.who ||= Math.random().toString(36).slice(2, 10);
  const log = { app: APP, kind: 'log', v: 1, who: S.who, name: S.you.name || 'A friend', sent: dayStr(), goal: S.goal };
  if (parts.workouts) {
    const gear = l => (l ?? []).map(({ g, name, worn, kg }) => ({ g, name, worn, kg }));
    log.history = S.history.filter(recent).map(({ day, time, name, secs, n, completed, kcal, feel, own, note, gear: worn, items }) => ({ day, time, name, secs, n, completed, kcal, feel, own: !!own, note, gear: gear(worn),
      items: items?.map(e => ({ id: e.id, name: e.name, sets: e.sets, secs: e.secs, m: e.m, cal: e.cal, eff: e.eff, note: e.note, kcal: e.kcal, own: !!e.own, gear: gear(e.gear) })) }));
    log.skips = Object.entries(S.skips).filter(([day]) => day >= from).map(([day, s]) => ({ day, name: s.name, reason: s.reason, note: s.note }));
  }
  if (parts.food) {
    log.target = S.target.by === 'off' ? 0 : S.target.kcal;
    log.meals = S.meals.filter(recent).map(({ day, time, meal, note, items }) => ({ day, time, meal, note, items: items.map(({ name, g, u, kcal, p, c, f }) => ({ name, u: u ?? `${g} g`, kcal, p, c, f })) }));
  }
  if (parts.weight) log.weights = S.weights.filter(w => w.date >= from);
  if (parts.scores) log.scores = boardsOf(S.wods, S.history, BEST);
  return log;
}

export async function sendLog() {
  const parts = { workouts: true, food: true, weight: true, ...S.settings.sendParts };
  const scored = boardsOf(S.wods, S.history, 1).length > 0;
  if (!scored) delete parts.scores; else parts.scores ??= parts.workouts; // the first time, the same as Workouts
  let weekly = !!S.settings.sendWeekly;
  const row = (k, on, title, sub) => html`<button class="toggle" role="switch" aria-checked="${on}" data-do="flip" data-k="${k}"><span class="grow">${title}<br><span class="small muted">${sub}</span></span><i></i></button>`;
  const sent = await sheet('Send my log', html`<p>This makes a file with your last ${DAYS} days that you can send to ${MAKER}, the friend who made this app. Nothing is sent unless you do it here.</p>
    <div class="card list" style="padding:4px 16px">${row('workouts', parts.workouts, 'Workouts', 'What you did, with sets, weights, gear, calories burned and notes. Also what you skipped and why')}${scored ? row('scores', parts.scores, 'High scores', `Your ${BEST} best for each timed workout, from any time, with the movements, weights, dates and notes`) : ''}${row('food', parts.food, 'Food', 'Meals, notes, calories and your target')}${row('weight', parts.weight, 'Weight', 'Your weigh-ins')}</div>
    <p class="small muted">Your first name and goal are always in the file. Photos, age, height and sex never are. Calories burned depend on your weight, so they hint at it even if Weight is off. Anyone who gets the file can read it.</p>
    ${row('weekly', weekly, 'Remind me every week', 'Shows a note on the Today tab. It never sends by itself.')}
    <button class="btn fill wide" data-do="send">${icon('share')}Choose how to send it</button>`, {
    flip(b) {
      const k = b.dataset.k, on = b.getAttribute('aria-checked') !== 'true';
      if (k === 'weekly') weekly = on; else parts[k] = on;
      b.setAttribute('aria-checked', String(on));
    },
    async send(_, close) {
      S.settings.sendWeekly = weekly; S.settings.sendParts = parts; save();
      if (!parts.workouts && !parts.food && !parts.weight && !parts.scores) return toast('Switch on at least one thing to send.');
      const who = (S.you.name || 'friend').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      close(await share({ files: [new File([JSON.stringify(makeLog(parts))], `hourglass-${who}-${dayStr()}.txt`, { type: 'text/plain' })] }));
    },
  });
  if (sent) { S.sentAt = dayStr(); save(); refresh(); }
}

// Reading

const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
const text = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
const number = v => Number.isFinite(v) ? v : 0;
const time = v => /^\d\d:\d\d$/.test(v) ? v : '12:00';
const rows = (v, f) => Array.isArray(v) ? v.filter(x => x && isDay(x.day ?? x.date)).slice(0, 2000).map(f) : null;

const list = (v, max, f) => Array.isArray(v) ? v.filter(x => x && typeof x === 'object').slice(0, max).map(f) : [];
const readGear = v => list(v, 12, g => ({ g: text(g.g, 10), name: text(g.name, 30), worn: g.worn === true, kg: number(g.kg) }));
const readItem = e => ({ id: text(e.id, 30), name: text(e.name, 40), sets: list(e.sets, 30, s => ({ r: number(s.r), s: number(s.s), kg: number(s.kg) })), secs: number(e.secs), m: number(e.m), cal: number(e.cal), eff: [0, 1, 2].includes(e.eff) ? e.eff : 1, note: text(e.note, 300), kcal: number(e.kcal), own: e.own === true, gear: readGear(e.gear) });

/** Copies known fields only, since the file could be damaged or edited. */
function readLog(raw) {
  let d;
  try { d = JSON.parse(raw); } catch { return null; }
  if (!ours(d?.app) || d.kind !== 'log' || !isDay(d.sent)) return null;
  return {
    who: text(d.who, 20) || text(d.name, 24), name: text(d.name, 24) || 'A friend', sent: d.sent, goal: text(d.goal, 20), target: number(d.target),
    history: rows(d.history, h => ({ day: h.day, time: time(h.time), name: text(h.name, 60), secs: number(h.secs), n: number(h.n), completed: h.completed === true, kcal: number(h.kcal), feel: text(h.feel, 10), own: h.own === true, note: text(h.note, 500), gear: readGear(h.gear), items: list(h.items, 40, readItem) })),
    skips: rows(d.skips, s => ({ day: s.day, name: text(s.name, 60), reason: text(s.reason, 30), note: text(s.note, 300) })),
    meals: rows(d.meals, m => ({ day: m.day, time: time(m.time), meal: text(m.meal, 20), note: text(m.note, 500), items: (Array.isArray(m.items) ? m.items : []).slice(0, 60).map(i => ({ name: text(i?.name, 80), u: text(i?.u, 40), kcal: number(i?.kcal), p: number(i?.p), c: number(i?.c), f: number(i?.f) })) })),
    weights: rows(d.weights, w => ({ date: w.date, kg: number(w.kg) }))?.filter(w => w.kg > 0) ?? null,
    scores: Array.isArray(d.scores) ? d.scores.slice(0, 100).map(readBoard).filter(Boolean) : null,
  };
}

let logs = null;
const load = () => { if (!logs) try { logs = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { logs = {}; } return logs; };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(logs)); } catch { toast('This device is out of space.'); } };
export const clearFriends = () => { logs = {}; localStorage.removeItem(KEY); };

function numbers(f, end = f.sent) {
  const from = addDays(end, -6), week = x => x.day >= from && x.day <= end, by = {};
  for (const m of f.meals ?? []) (by[m.day] ??= []).push(...m.items);
  const full = Object.keys(by).filter(d => d >= from && d <= end).map(d => sum(by[d])), avg = k => full.length ? full.reduce((a, t) => a + t[k], 0) / full.length : 0;
  const done = (f.history ?? []).filter(week);
  return { by, workouts: done.filter(h => h.completed).length, mins: done.reduce((a, h) => a + h.secs, 0) / 60, burnt: done.reduce((a, h) => a + h.kcal, 0), days: full.length, kcal: avg('kcal'), protein: avg('p') };
}

const header = title => S.ready ? bar(title) : html`<header class="bar"><span style="width:12px"></span><h1>${title}</h1></header>`;
screens.friends = {
  view() {
    const all = Object.values(load()).sort((a, b) => a.sent < b.sent ? 1 : -1);
    return html`${header('Friends’ logs')}<div class="scroll"><div class="col">
      <p class="muted">When a friend sends you their log, save the file and open it here. It stays on this device.</p>
      <label class="btn fill wide" style="cursor:pointer">Open a log<input class="sr" type="file" name="logs" accept=".txt,.json,text/plain,application/json" multiple></label>
      ${all.length ? html`<div class="card list">${all.map(f => {
        const n = numbers(f), last = f.weights?.at(-1);
        const facts = [f.history && plural(n.workouts, 'workout'), f.meals && n.days && `${int(n.kcal)} kcal a day`, last && fmtKg(last.kg, S.you.units)].filter(Boolean).join(', ');
        return html`<button class="li" data-do="open" data-who="${f.who}"><span class="grow"><h3>${f.name}</h3><span class="small muted">${facts || 'Nothing logged that week'}</span></span><span class="small muted">${relDay(f.sent) === 'Today' ? 'today' : fmtDay(f.sent, { day: 'numeric', month: 'short' })}</span></button>`;
      })}</div>` : html`<p class="center muted" style="padding:20px 0">No logs yet. Friends send theirs from Settings, under Send my log.</p>`}</div></div>`;
  },
  on: {
    async 'change:logs'(el) {
      const files = [...el.files]; el.value = '';
      let added = 0, bad = 0;
      for (const file of files) {
        const f = file.size < 5e6 ? readLog(await file.text()) : null;
        if (!f) { bad++; continue; }
        if (load()[f.who]?.sent > f.sent) continue;
        logs[f.who] = f; added++;
      }
      if (added) store();
      refresh();
      toast(bad ? `${plural(bad, 'file')} didn’t look like a log from this app.` : added ? `${plural(added, 'log')} opened` : 'You already have a newer log.');
    },
  },
  do: { open: b => go('friend', { who: b.dataset.who }) },
};

function pastRow(h) {
  const u = units(), facts = [fmtDay(h.day), h.skip ? h.reason : h.completed ? '' : 'ended early', FEEL[h.feel], h.gear?.length && gearText(h.gear, u), h.note && `“${h.note}”`].filter(Boolean).join(', ');
  const head = html`<span class="grow"><span class="strong ${h.skip ? 'muted' : ''}">${h.skip ? `Skipped ${h.name}` : h.name}</span><br><span class="small muted">${facts}</span></span>${h.skip ? '' : html`<span class="right"><span class="strong">${h.secs ? `${Math.max(1, Math.round(h.secs / 60))} min` : ''}</span>${h.kcal ? html`<br><span class="small muted">${h.own ? '' : '~'}${int(h.kcal)} kcal</span>` : ''}</span>`}`;
  if (!h.items?.length) return html`<div class="li">${head}</div>`;
  return html`<details class="li block"><summary class="row">${head}</summary>${h.items.map(e => html`<p class="small"><b>${e.name}</b> <span class="muted">${[entryText(e, u), `${EFFORT[e.eff].toLowerCase()} effort`, e.kcal && `${e.own ? '' : '~'}${int(e.kcal)} kcal`].filter(Boolean).join(' · ')}${e.note ? html`<br>“${e.note}”` : ''}</span></p>`)}</details>`;
}
function scoreRow(b) {
  const u = units(), date = s => fmtDay(s.day, { day: 'numeric', month: 'short', year: 'numeric' });
  return html`<details class="li block"><summary class="row"><span class="grow"><span class="strong">${b.name}</span><br><span class="small muted">${headline(b)}</span></span><span class="right"><span class="strong">${scoreText(b.scores[0])}</span><br><span class="small muted">best</span></span></summary>
    <p class="small muted">${[...b.items.map(i => lineText(b, i, u)), b.vest && `Weighted vest · ${loadText(b.vest, u)}`].filter(Boolean).join(', ')}</p>${b.scores.map(s => html`<p class="small"><b>${s.place}. ${scoreText(s)}</b> <span class="muted">${date(s)}${s.note ? html`<br>“${s.note}”` : ''}</span></p>`)}</details>`;
}
screens.friend = {
  view({ who }) {
    const f = load()[who];
    if (!f) return html`${bar('Log')}<div class="col"><p>This log was removed.</p></div>`;
    const n = numbers(f), ws = f.weights ?? [], days = [...new Set((f.meals ?? []).map(m => m.day))].sort().reverse().slice(0, 14);
    const past = [...(f.history ?? []), ...(f.skips ?? []).map(s => ({ ...s, skip: true }))].sort((a, b) => a.day < b.day ? 1 : -1).slice(0, 40);
    return html`${bar(f.name)}<div class="scroll"><div class="col">
      <p class="muted">Sent ${fmtDay(f.sent)}. Goal: ${(GOALS[f.goal]?.name ?? 'not set').toLowerCase()}.${f.history || f.meals ? ' Numbers are for the 7 days before that.' : ''}</p>
      ${f.history || f.meals ? html`<section class="card row stats ${f.history && f.meals ? 'many' : ''}">${f.history ? html`<div class="stat"><span class="num">${n.workouts}</span><span class="small">workouts</span></div><div class="stat"><span class="num">${int(n.mins)}</span><span class="small">minutes</span></div><div class="stat"><span class="num burnt">${int(n.burnt)}</span><span class="small">kcal burned</span></div>` : ''}${f.meals ? html`<div class="stat"><span class="num">${n.days ? int(n.kcal) : '-'}</span><span class="small">kcal eaten a day</span></div><div class="stat"><span class="num">${n.days ? int(n.protein) : '-'}</span><span class="small">g protein</span></div>` : ''}</section>` : ''}
      ${f.weights ? html`<section class="card stack gap8"><h2>Weight</h2>${ws.length > 1 ? html`<p class="small muted" data-cap>${fmtKg(ws[0].kg, S.you.units)} to ${fmtKg(ws.at(-1).kg, S.you.units)} since ${fmtDay(ws[0].date, { day: 'numeric', month: 'short' })}.</p><div data-chart="weight" style="min-height:168px"></div>` : html`<p class="muted">${ws.length ? `${fmtKg(ws[0].kg, S.you.units)} on ${fmtDay(ws[0].date)}.` : 'No weigh-ins.'}</p>`}</section>` : ''}
      ${f.meals ? html`<section class="card stack gap8"><h2>Calories eaten</h2><p class="small muted" data-cap>${f.target ? `Dashed line: their ${int(f.target)} target.` : 'No calorie target set.'}</p><div data-chart="kcal" style="min-height:176px"></div></section>
        <h2>Meals</h2>${days.length ? html`<div class="card list">${days.map(d => html`<details class="li block"><summary class="row between"><span class="strong">${fmtDay(d)}</span><span>${int(sum(n.by[d]).kcal)} kcal</span></summary>${f.meals.filter(m => m.day === d).sort((a, b) => a.time < b.time ? -1 : 1).map(m => html`<p class="small"><b>${m.meal}</b> <span class="muted">${clock(m.time)}</span><br>${m.items.map(i => `${i.name} (${i.u}, ${int(i.kcal)} kcal)`).join(', ') || 'Not described'}${m.note ? html`<br><span class="muted">“${m.note}”</span>` : ''}</p>`)}</details>`)}</div>` : html`<p class="muted">No meals logged.</p>`}` : ''}
      ${f.scores?.length ? html`<h2>High scores</h2><div class="card list">${f.scores.map(scoreRow)}</div>` : ''}
      ${f.history ? html`<h2>Workouts</h2>${past.length ? html`<div class="card list">${past.map(pastRow)}</div>` : html`<p class="muted">No workouts yet.</p>`}` : ''}
      <button class="btn danger wide" data-do="remove">${icon('trash')}Remove this log</button></div></div>`;
  },
  ready(el, { who }) {
    const f = load()[who]; if (!f) return;
    const days = Array.from({ length: 14 }, (_, i) => addDays(f.sent, i - 13)), { by } = numbers(f);
    chartTips(el, c => c.dataset.chart === 'kcal' ? kcalChart(c.clientWidth, days, days.map(d => by[d] ? sum(by[d]).kcal : 0), f.target) : weightChart(c.clientWidth, f.weights.slice(-60)));
  },
  resize(el, p) { screens.friend.ready(el, p); },
  do: {
    async remove(_, { who }) {
      if (!await confirmSheet('Remove this log?', 'It’s deleted from this device. Your friend’s own app isn’t affected.', 'Remove')) return;
      delete load()[who]; store(); history.back();
    },
  },
};
