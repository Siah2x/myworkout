// Progress tab and backups.
import { S, APP, save, doneDays, streak, setWeight, dayTotal, dayBurn, mealsOn, replaceAll, checkBackup } from './store.js';
import { dayStr, addDays, monday, fmtDay, dayName, daysBetween, clock } from './dates.js';
import { doneRow } from './workouts.js';
import { startLog } from './log.js';
import { weightTrend, fmtKg, kgToLb, lbToKg } from './body.js';
import { screens, go, refresh, tab } from './nav.js';
import { $, html, icon, sheet, toast, int, num, plural, confirmSheet, share } from './ui.js';
import { getPhoto, putPhoto, clearPhotos } from './photos.js';
import { stopClock } from './timed.js';

const us = () => S.you.units === 'us', wv = kg => us() ? kgToLb(kg) : kg, wu = () => us() ? 'lb' : 'kg';
const nice = (span, n) => { const r = span / n, m = 10 ** Math.floor(Math.log10(r)); return [1, 2, 2.5, 5, 10].map(k => k * m).find(k => k >= r); };
let more = 10;

/** Calories a day, last 14 days, with the target as a dashed line. burnt draws calories burned instead. */
export function kcalChart(w, days, v, T, burnt = false) {
  const today = dayStr();
  const h = 176, l = 40, b = 22, t = 14, top = Math.max(...v, T, burnt ? 200 : 1000) * 1.08, st = nice(top, 3), y = k => h - b - k / top * (h - b - t), bw = (w - l) / 14, x = i => l + i * bw;
  const ticks = []; for (let k = 0; k <= top; k += st) ticks.push(k);
  return html`<svg class="chart" viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Calories ${burnt ? 'burned' : 'eaten'} per day for the last 14 days">${ticks.map(k => html`<line class="grid" x1="${l}" x2="${w}" y1="${y(k)}" y2="${y(k)}"/><text x="${l - 6}" y="${y(k) + 4}" text-anchor="end">${int(k)}</text>`)}
    ${v.map((k, i) => { const wd = Math.min(20, bw - 4), x0 = x(i) + (bw - wd) / 2, y0 = y(k), r = Math.min(4, h - b - y0); return html`${k ? html`<path class="bar1 ${burnt ? 'hotbar' : ''} ${days[i] === today ? 'part' : ''}" d="M${x0},${h - b}V${y0 + r}q0,${-r} ${r},${-r}h${wd - 2 * r}q${r},0 ${r},${r}V${h - b}z"/>` : ''}${i % 2 ? html`<text x="${x(i) + bw / 2}" y="${h - 6}" text-anchor="middle">${Number(days[i].slice(8))}</text>` : ''}<rect class="hit" data-tip="${`${fmtDay(days[i])}: ${k ? `${burnt ? '~' : ''}${int(k)} kcal` : burnt ? 'no workout' : 'nothing logged'}`}" x="${x(i)}" y="0" width="${bw}" height="${h}"/>`; })}
    ${T ? html`<line class="goal" x1="${l}" x2="${w}" y1="${y(T)}" y2="${y(T)}"/>` : ''}</svg>`;
}
/** Weigh-ins as a line; the axis is cropped to the range. */
export function weightChart(w, ws) {
  const h = 168, l = 40, r = 44, b = 22, t = 12, vs = ws.map(p => wv(p.kg)), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = Math.max(1, (hi0 - lo0) * .15), st = nice(hi0 - lo0 + 2 * pad, 3), lo = Math.floor((lo0 - pad) / st) * st, hi = Math.ceil((hi0 + pad) / st) * st;
  const span = Math.max(1, daysBetween(ws[0].date, ws.at(-1).date)), x = p => l + 8 + daysBetween(ws[0].date, p.date) / span * (w - l - r - 8), y = v => t + (hi - v) / (hi - lo) * (h - b - t), ticks = []; for (let k = lo; k <= hi + 1e-9; k += st) ticks.push(k);
  return html`<svg class="chart" viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Weight over time">${ticks.map(k => html`<line class="grid" x1="${l}" x2="${w - r + 6}" y1="${y(k)}" y2="${y(k)}"/><text x="${l - 6}" y="${y(k) + 4}" text-anchor="end">${+k.toFixed(1)}</text>`)}
    <polyline class="ln" points="${ws.map(p => `${x(p)},${y(wv(p.kg))}`).join(' ')}"/>${ws.length <= 24 ? ws.map(p => html`<circle class="pt" cx="${x(p)}" cy="${y(wv(p.kg))}" r="4.5"/>`) : html`<circle class="pt" cx="${x(ws.at(-1))}" cy="${y(vs.at(-1))}" r="5"/>`}
    <text x="${x(ws.at(-1)) + 9}" y="${y(vs.at(-1)) + 4}" style="fill:var(--ink);font-weight:600">${+vs.at(-1).toFixed(1)}</text><text x="${l + 8}" y="${h - 5}">${fmtDay(ws[0].date, { day: 'numeric', month: 'short' })}</text><text x="${w - r}" y="${h - 5}" text-anchor="end">${fmtDay(ws.at(-1).date, { day: 'numeric', month: 'short' })}</text>
    ${ws.map((p, i) => { const a = i ? (x(ws[i - 1]) + x(p)) / 2 : 0, z = i < ws.length - 1 ? (x(ws[i + 1]) + x(p)) / 2 : w; return html`<rect class="hit" data-tip="${fmtDay(p.date)}: ${fmtKg(p.kg, S.you.units)}" x="${a}" y="0" width="${Math.max(1, z - a)}" height="${h}"/>`; })}</svg>`;
}
/** Draws the charts under root; touching one shows the value in its caption. */
export function chartTips(root, make) {
  for (const c of root.querySelectorAll('[data-chart]')) {
    c.innerHTML = make(c);
    const cap = $('[data-cap]', c.parentNode), base = cap.textContent, on = e => { const t = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.tip; if (t) { cap.textContent = t; cap.style.color = 'var(--ink)'; } }, off = () => { cap.textContent = base; cap.style.color = ''; };
    c.onpointerdown = c.onpointermove = on; c.onpointerleave = e => { if (e.pointerType === 'mouse') off(); };
  }
}
const FEEL = { easy: 'too easy', right: 'just right', hard: 'too hard' };
const table = (head, rows) => html`<details class="small"><summary class="muted" style="padding:13px 0;cursor:pointer">Show the numbers</summary><table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums"><tr>${head.map((t, i) => html`<th style="text-align:${i ? 'right' : 'left'}">${t}</th>`)}</tr>${rows.map(r => html`<tr>${r.map((t, i) => html`<td style="text-align:${i ? 'right' : 'left'};padding:3px 0">${t}</td>`)}</tr>`)}</table></details>`;
screens.progress = {
  view() {
    const today = dayStr(), done = doneDays(), from = addDays(today, -6), wk = S.history.filter(h => h.day >= from), st = addDays(monday(today), -28), ws = S.weights.slice(-60), slope = weightTrend(S.weights.filter(w => w.date >= addDays(today, -42)));
    const logged = Array.from({ length: 14 }, (_, i) => addDays(today, -1 - i)).filter(d => mealsOn(d).length >= 2), avg = logged.length ? logged.reduce((a, d) => a + dayTotal(d).kcal, 0) / logged.length : 0, hist = [...S.history.map((h, i) => ({ ...h, i })), ...Object.entries(S.skips).filter(([d]) => !done.has(d)).map(([d, s]) => ({ skip: true, day: d, time: '12:00', ...s }))].sort((a, b) => a.day + a.time < b.day + b.time ? 1 : -1);
    const n = streak(), wkBurn = wk.reduce((a, h) => a + (h.kcal || 0), 0), burnDays = Array.from({ length: 14 }, (_, i) => addDays(today, -i)).filter(dayBurn);
    return html`<div class="scroll"><div class="col"><header class="row"><h1 class="grow">Progress</h1><button class="btn soft sm" data-do="weigh">${icon('scale')}Add weight</button></header>
      <section class="card row stats"><div class="stat"><span class="num">${n}</span><span class="small">${S.plan ? 'in a row' : n === 1 ? 'week in a row' : 'weeks in a row'}</span></div><div class="stat"><span class="num">${int(wk.reduce((a, h) => a + h.secs, 0) / 60)}</span><span class="small">min in 7 days</span></div><div class="stat"><span class="num">${S.history.filter(h => h.completed).length}</span><span class="small">workouts</span></div></section>
      <section class="card"><div class="cal" role="img" aria-label="${plural([...done].filter(d => d >= st).length, 'workout day')} in the last five weeks">${[1, 2, 3, 4, 5, 6, 7].map(i => html`<i class="h">${dayName(i, 'narrow')}</i>`)}${Array.from({ length: 35 }, (_, i) => addDays(st, i)).map(d => html`<i class="${d > today ? 'ft' : done.has(d) ? 'on' : S.skips[d] ? 'sk' : ''} ${d === today ? 'td' : ''}">${Number(d.slice(8))}</i>`)}</div><p class="small muted key"><span><i class="on"></i>Worked out</span>${Object.keys(S.skips).some(d => d >= st) ? html`<span><i class="sk"></i>Skipped with a reason</span>` : ''}</p></section>
      <section class="card stack gap8"><h2>Calories burned</h2>${burnDays.length ? html`<p class="small muted" data-cap>About ${int(wkBurn)} kcal from workouts in the last 7 days. An estimate.</p><div data-chart="burn" style="min-height:176px"></div>${table(['Day', 'min', 'kcal'], burnDays.map(d => [fmtDay(d), int(S.history.filter(h => h.day === d).reduce((a, h) => a + h.secs, 0) / 60), `~${int(dayBurn(d))}`]))}` : html`<p class="muted">Finish or log a workout and it shows up here.</p>`}</section>
      <section class="card stack gap8"><h2>Weight</h2>${ws.length >= 2 ? html`<p class="small muted" data-cap>${slope == null ? 'Tap the chart for exact values.' : Math.abs(slope) < .05 ? 'Trend: steady over the last six weeks.' : `Trend: ${slope < 0 ? 'down' : 'up'} about ${fmtKg(Math.abs(slope), S.you.units)} a week.`}</p><div data-chart="weight" style="min-height:168px"></div>${table(['Day', wu()], [...ws].reverse().slice(0, 14).map(p => [fmtDay(p.date), +wv(p.kg).toFixed(1)]))}` : html`<p class="muted">${ws.length ? `${fmtKg(ws[0].kg, S.you.units)} on ${fmtDay(ws[0].date)}. One more weigh-in draws the line.` : 'Add your weight about once a week to see the trend.'}</p>`}</section>
      <section class="card stack gap8"><h2>Calories eaten</h2>${S.meals.length ? html`<p class="small muted" data-cap>${avg ? `Average ${int(avg)} kcal on ${plural(logged.length, 'logged day')}.` : 'Log two or more meals a day to see an average.'}${S.target.by !== 'off' && S.target.kcal ? ` Dashed line: your ${int(S.target.kcal)} target.` : ''}</p><div data-chart="kcal" style="min-height:176px"></div>${table(['Day', 'kcal', 'Protein'], Array.from({ length: 14 }, (_, i) => addDays(today, -i)).filter(d => mealsOn(d).length).map(d => { const t = dayTotal(d); return [fmtDay(d), int(t.kcal), `${int(t.p)} g`]; }))}` : html`<p class="muted">Log a meal on the Food tab and your days show up here.</p>`}</section>
      <h2>Past workouts</h2>${hist.length ? html`<div class="card list">${hist.slice(0, more).map(h => h.skip ? html`<div class="li"><span class="tile" aria-hidden="true">–</span><span class="grow"><span class="strong muted">Skipped${h.name ? ` · ${h.name}` : ''}</span><br><span class="small muted">${fmtDay(h.day)}${h.reason ? ` · ${h.reason}` : ''}${h.note ? ` · “${h.note}”` : ''}</span></span></div>` : doneRow(h, `${fmtDay(h.day)} · ${clock(h.time)}${h.completed ? '' : ' · ended early'}${h.feel ? ` · ${FEEL[h.feel]}` : ''}`))}</div>${hist.length > more ? html`<button class="btn text" data-do="more">Show more</button>` : ''}` : html`<div class="card empty"><p class="muted">Finished workouts show up here.</p><button class="btn soft sm" data-do="log">${icon('plus')}Log a workout</button></div>`}</div></div>`;
  },
  ready(el) {
    const today = dayStr(), days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
    chartTips(el, c => c.dataset.chart === 'burn' ? kcalChart(c.clientWidth, days, days.map(dayBurn), 0, true) : c.dataset.chart === 'kcal' ? kcalChart(c.clientWidth, days, days.map(d => mealsOn(d).length ? dayTotal(d).kcal : 0), S.target.by !== 'off' ? S.target.kcal : 0) : weightChart(c.clientWidth, S.weights.slice(-60)));
  },
  resize: el => screens.progress.ready(el),
  do: {
    weigh: () => weightSheet(), more() { more += 30; refresh(); },
    past: b => go('past', { id: Number(b.dataset.id) }), log: () => startLog(),
  },
};
export async function weightSheet() {
  const last = S.weights.at(-1)?.kg ?? S.you.kg, today = dayStr();
  const r = await sheet('Add weight', html`<form class="stack"><div class="row"><label class="f">Weight (${wu()})<input class="in" name="w" inputmode="decimal" autofocus placeholder="${last ? +wv(last).toFixed(1) : ''}"></label><label class="f">Day<input class="in" type="date" name="d" value="${today}" max="${today}"></label></div><p class="small hot" id="err" role="alert"></p><button class="btn fill wide">Save</button></form>`, {
    submit: (f, c, d) => { const v = num(f.elements.w.value), kg = us() ? lbToKg(v) : v, day = f.elements.d.value; if (!(kg >= 25 && kg <= 350)) { $('#err', d).textContent = `Enter your weight in ${us() ? 'pounds' : 'kilograms'}.`; return; } c({ kg: Math.round(kg * 100) / 100, day: day && day <= today ? day : today }); },
  });
  if (r) { setWeight(r.day, r.kg); refresh(); toast('Weight saved'); }
}

// backup
const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export async function backup() {
  const a = await sheet('Save a backup', html`<p>One file with your workouts, plan, meals and weights. Save it to Files or iCloud Drive. Anyone who has the file can read it.</p><button class="btn fill wide" data-do="a" data-v="all">With photos</button><button class="btn line wide" data-do="a" data-v="no">Without photos (small file)</button>`, { a: (b, c) => c(b.dataset.v) });
  if (!a) return;
  const photos = {}; if (a === 'all') { toast('Collecting photos…'); for (const m of S.meals) if (m.photo) { const p = await getPhoto(m.photo).catch(() => null); if (p) photos[m.photo] = { full: b64(p.full), thumb: b64(p.thumb) }; } toast(''); }
  const f = new File([JSON.stringify({ app: APP, saved: new Date().toISOString(), data: S, photos })], `hourglass-${dayStr()}.json`, { type: 'application/json' });
  // iOS only opens the share sheet straight after a tap, so ask for another one
  if (await sheet('Backup ready', html`<p>${f.name}, ${f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.ceil(f.size / 1e3)} KB`}. Choose “Save to Files”.</p><button class="btn fill wide" data-do="go">${icon('share')}Save it</button>`, { go: async (_, c) => c(await share({ files: [f] })) })) { S.backupAt = dayStr(); save(); refresh(); toast('Backup saved'); }
}
export async function restore(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { return toast('That file couldn’t be read.'); }
  const err = checkBackup(d); if (err) return toast(err);
  if (!await confirmSheet('Restore this backup?', `From ${fmtDay(String(d.saved).slice(0, 10))}: ${plural(d.data.history.length, 'workout')} and ${plural(d.data.meals.length, 'meal')}. It replaces everything in the app now.`, 'Replace and restore')) return;
  await clearPhotos().catch(() => {}); let lost = 0;
  for (const [id, p] of Object.entries(d.photos ?? {})) try { await putPhoto(Number(id), { full: un64(p.full), thumb: un64(p.thumb) }); } catch { lost++; }
  if (d.data.clock?.on) d.data.clock = stopClock(d.data.clock, 0, Date.parse(d.saved) || 0); // a stopwatch that was running stops at the time of the backup
  replaceAll(d.data); tab('home'); toast(lost ? `Restored, but ${plural(lost, 'photo')} didn’t fit.` : 'Restored');
}
