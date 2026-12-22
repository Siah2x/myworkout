// Workout player. One clock drives the figure, counters, voice and beeps.
import { S, APP, save, usual, setLevel, workout, kgOn } from './store.js';
import { EX } from './exercises.js';
import { draw, poseAt, phase, repsPerCycle } from './rig.js';
import { planSteps, stepSecs, tempoOf, targetText, paceOf } from './planner.js';
import { dayStr, hhmm } from './dates.js';
import { screens, refresh, tab } from './nav.js';
import { $, html, icon, glass, figColors, sheet, share, toast, plural } from './ui.js';
import { level } from './glass.js';
import { tempoSliders, tempoHandlers } from './workouts.js';
import { wearing } from './log.js';

// sound
let ac;
export const sound = {
  unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch { /* older iOS */ }
    try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { /* no audio */ }
    if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } // iOS needs the first one inside a tap
  },
  beep(freq, ms, vol = .25) {
    if (!S.settings.beeps || !ac || ac.state !== 'running') return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.setValueAtTime(vol, t + ms / 1000 - .03); g.gain.linearRampToValueAtTime(0, t + ms / 1000);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + ms / 1000);
  },
  say(text) { if (!S.settings.voice || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 1.05; speechSynthesis.speak(u); },
  hush() { window.speechSynthesis?.cancel(); },
};

// keep the screen on
let lock = null;
const wake = async on => { try { if (on) lock ??= await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { lock = null; } };

const fmt = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let E = null;

export function startWorkout(id, { level = usual(id), diff = '', swapFor = '' } = {}) {
  const w = workout(id); if (!w) return;
  sound.unlock();
  const steps = planSteps(w, level, S.settings.prepSecs);
  E = { w, level, diff, swapFor, steps, work: steps.flatMap((s, i) => s.ex ? [i] : []), i: 0, t: 0, extra: 0, playing: true, done: false, active: 0, met: 0, finished: new Set(), at: new Date(), saved: null, last: 0 };
  reset(); wake(true);
}
const tempo = id => tempoOf(id, S.settings.tempo);
const secs = (i = E.i) => stepSecs(E.steps[i], S.settings.tempo) + (i === E.i ? E.extra : 0);
const nextWork = (from = E.i) => E.steps[E.work.find(k => k > from)];
const reset = () => { E.t = 0; E.extra = 0; E.told = false; E.rep = -1; E.sec = -1; E.half = false; };
const mostDone = () => E.finished.size >= E.work.length * .6;

function announce() {
  E.told = true; const s = E.steps[E.i];
  if (s.ex) { sound.beep(880, 320); sound.say(`${EX[s.ex].name}. ${targetText(s, true)}`); }
  else { const n = nextWork(); if (n) sound.say(`${E.i === 0 ? 'Get ready. First up' : `${s.label}. Next`}: ${EX[n.ex].name}, ${targetText(n, true)}`); }
}
function jump(i) { if (i >= E.steps.length) return finish(); E.i = Math.max(0, i); reset(); shown = -1; }
function tick(dt) {
  if (!E.told) announce();
  E.t += dt; E.active += dt;
  const s = E.steps[E.i], d = secs(), left = Math.ceil(d - E.t);
  E.met += dt * (s.ex ? EX[s.ex].meta.met : 2.5);
  if ((s.rest != null || s.secs) && left >= 1 && left <= 3 && left !== E.sec) { E.sec = left; sound.beep(660, 110); }
  if (s.ex && s.secs >= (EX[s.ex].sides ? 15 : 30) && !E.half && E.t >= d / 2) { E.half = true; sound.say(EX[s.ex].sides ? 'Switch sides' : 'Halfway'); }
  if (s.ex && s.reps) {
    const ph = phase(EX[s.ex], tempo(s.ex), E.t);
    if (ph.reps !== E.rep) {
      if (E.rep >= 0 && ph.reps > E.rep && ph.reps <= s.reps) { sound.beep(520, 55, .14); if (ph.reps === s.reps) sound.say('Done'); else if (EX[s.ex].sides && ph.reps === Math.round(s.reps / 2)) sound.say('Switch sides'); else if (S.settings.countReps && ph.cycle / repsPerCycle(EX[s.ex]) >= 1.2) sound.say(String(ph.reps)); }
      E.rep = ph.reps;
    }
  }
  if (E.t >= d) { if (s.ex) E.finished.add(E.i); jump(E.i + 1); }
}
function record(full) {
  if (E.saved) return;
  E.saved = { id: E.at.getTime(), day: dayStr(E.at), time: hhmm(E.at), workout: E.w.id, name: E.w.name, secs: Math.round(E.active), n: E.finished.size, completed: full, kcal: Math.round(E.met / 3600 * kgOn(dayStr(E.at))), level: E.level, diff: E.diff, swapFor: E.swapFor, feel: '' };
  S.history.push(E.saved); if (full) delete S.skips[E.saved.day]; save();
}
function finish() {
  if (!E.finished.size) { E = null; wake(false); sound.hush(); toast('Nothing finished, so nothing was saved.'); return tab('home'); }
  E.done = true; E.playing = false; wake(false); [523, 659, 784].forEach((f, k) => setTimeout(() => sound.beep(f, 220), k * 170)); sound.say(mostDone() ? 'Workout complete. Great job.' : 'Workout ended.'); record(mostDone()); refresh(); }
const play = on => { E.playing = on; if (on) { sound.unlock(); E.last = 0; } else sound.hush(); wake(on); };

async function leave() {
  if (E.done) return tab('home');
  play(false); paintLive();
  const n = E.finished.size, yes = await sheet('End this workout?', html`<p>${n ? `The ${plural(n, 'exercise')} you finished will be saved to your history.` : 'Nothing is finished yet, so nothing will be saved.'}</p><button class="btn fill wide" data-do="stay">Keep going</button><button class="btn danger wide" data-do="end">End workout</button>`, { stay: (_, c) => c(false), end: (_, c) => c(true) });
  if (yes) { if (n) record(false); E = null; tab('home'); } else { play(true); paintLive(); }
}

// Drawing: rebuilt per step, numbers updated per frame
let shown = -1, els = {}, raf = 0;
function frame() {
  const s = E.steps[E.i], rest = !s.ex, x = rest ? nextWork() : s, ex = EX[x.ex];
  return html`<div class="player ${rest ? 'rest' : ''}">
    <header class="bar" style="padding-top:6px"><button class="icon" data-do="close" aria-label="End workout">${icon('close')}</button>
      <div class="grow"><div class="strong">${E.i === 0 ? E.w.name : `Exercise ${x.number} of ${E.work.length}`}</div><div class="small muted">${x.block}${x.rounds > 1 ? ` · round ${x.round} of ${x.rounds}` : ''}</div></div>
      <div class="strong num" style="font-size:20px;padding-right:12px"><span id="left"></span> left</div></header>
    <div class="meter"><i id="all"></i></div>
    <div class="stage fig-box"><canvas id="fig" role="img" aria-label="${ex.name}"></canvas>${rest ? html`<span class="tag">Next up</span>` : ''}</div>
    ${rest ? html`<div class="read"><div class="resting">${glass(0, { cls: 'run' })}<div><h3>${s.label}</h3><div class="num big" id="big"></div></div></div><h2>${ex.name} · ${targetText(x)}</h2>
        <div class="row gap8"><button class="btn line sm" data-do="more">+20 s</button><button class="btn soft sm" data-do="next">Skip rest</button></div></div>`
      : html`<div class="read"><h1>${ex.name}</h1><div class="small muted">${ex.muscles}</div><div><span class="num big" id="big"></span>${s.reps ? html`<span class="num of"> / ${s.reps}</span>` : ''}</div>
        <div class="cue" id="cue"></div><div class="meter" style="width:220px;margin:4px 0 0"><i id="seg"></i></div>
        <button class="btn text sm" data-do="tempo">${icon('speed')}${ex.fast || s.secs ? `Pace: ${paceOf(ex.id, tempo(ex.id))} a minute` : ex.knobs.map(k => `${k.label} ${tempo(ex.id)[k.key]} s`).join(' · ')}</button></div>`}
    <div class="ctrl"><button class="icon" data-do="prev" aria-label="Previous exercise">${icon('prev')}</button><button class="icon play" data-do="toggle" id="pp"></button><button class="icon" data-do="next" aria-label="Next">${icon('skip')}</button></div></div>`;
}
function paintLive() {
  if (!E || E.done) return;
  const el = $('#screen');
  if (shown !== E.i) { shown = E.i; el.innerHTML = frame(); els = Object.fromEntries(['left', 'all', 'fig', 'big', 'cue', 'seg', 'pp'].map(k => [k, $('#' + k, el)])); els.play = null; E.span = E.steps.map((_, k) => secs(k)); }
  const s = E.steps[E.i], rest = !s.ex, x = rest ? nextWork() : s, ex = EX[x.ex], tp = tempo(x.ex), d = secs();
  E.span[E.i] = d; const before = E.span.slice(0, E.i).reduce((a, b) => a + b, 0), total = E.span.reduce((a, b) => a + b, 0), set = (k, v) => { if (els[k] && els[k].textContent !== v) els[k].textContent = v; };
  set('left', fmt(total - before - E.t)); els.all.style.width = `${Math.min(100, (before + E.t) / total * 100)}%`;
  E.idle = (E.idle ?? 0) + 1 / 60;
  draw(els.fig, ex, poseAt(ex, tp, rest ? E.idle : E.t), figColors(els.fig));
  if (rest) { set('big', fmt(d - E.t)); els.sand ??= $('.resting .glass', el); els.sand.style.setProperty('--k', level(E.t / d).toFixed(3)); }
  else {
    const ph = phase(ex, tp, E.t), seg = ex.seg[ph.seg], hold = seg.k === 'hold', cue = seg.cue || ex.cue;
    set('big', s.secs ? fmt(d - E.t) : String(Math.min(s.reps, ph.reps + 1)));
    const txt = cue + (!ex.fast && ph.left > .05 ? `|${ph.left.toFixed(1)} s` : ''); if (els.cue.dataset.t !== txt) { els.cue.dataset.t = txt; const [a, b] = txt.split('|'); els.cue.innerHTML = html`${a}${b ? html` <span>${b}</span>` : ''}`; els.cue.classList.toggle('hold', hold); }
    els.seg.style.width = `${(ex.fast ? E.t / d : ph.u) * 100}%`;
  }
  if (els.play !== E.playing) { els.play = E.playing; els.pp.innerHTML = icon(E.playing ? 'pause' : 'play'); els.pp.setAttribute('aria-label', E.playing ? 'Pause' : 'Play'); }
}
function loop(now) {
  if (!E || E.done || !$('.player')) { raf = 0; return; }
  if (E.playing) { if (E.last) tick(Math.min(.1, (now - E.last) / 1000)); E.last = now; }
  if (E && !E.done) { paintLive(); raf = requestAnimationFrame(loop); } else raf = 0;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && E?.playing) { play(false); paintLive(); } });

const FEEL = [['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']];
function doneView() {
  const h = E.saved, pct = Math.round(usual(E.w.id) * 100);
  const said = !h.feel ? '' : h.diff && h.diff !== 'usual' ? `Saved. Today was a one-off difficulty, so ${h.name} stays where it was.` : h.feel === 'right' ? 'Great. The targets stay where they are.' : `Got it. Next time ${h.name} will be a bit ${h.feel === 'easy' ? 'harder' : 'easier'} (${pct}% of the starting plan).`;
  return html`<div class="scroll"><div class="col center finish">${glass(h.completed ? 1 : .6, { cls: 'pour' })}
    <div><h3 class="accent">${h.completed ? 'Workout complete' : 'Workout ended early'}</h3><h1>${h.name}</h1></div>
    <div class="row"><div class="stat"><span class="num">${fmt(h.secs)}</span><span class="small">time</span></div><div class="stat"><span class="num">${h.n}</span><span class="small">exercises</span></div>${h.kcal ? html`<div class="stat"><span class="num burnt">~${h.kcal}</span><span class="small">kcal, estimate</span></div>` : ''}</div>
    ${h.feel ? html`<p>${said}</p>` : html`<div class="stack"><p class="strong">How did that feel?</p><div class="row gap8">${FEEL.map(([k, l]) => html`<button class="btn soft sm grow" data-do="feel" data-v="${k}" style="padding:6px">${l}</button>`)}</div></div>`}
    <button class="btn text" data-do="gear">${icon(h.gear?.length ? 'check' : 'plus')}${h.gear?.length ? 'Extra weight added' : 'I wore a weighted vest or other weight'}</button>
    <div class="stack"><button class="btn fill wide" data-do="finish">Finish</button><button class="btn text wide" data-do="share">${icon('share')}Share</button></div></div></div>`;
}

screens.player = {
  view: () => E?.done ? doneView() : html``,
  ready() { if (!E) return tab('home'); if (!E.done) { shown = -1; paintLive(); if (!raf) { E.last = 0; raf = requestAnimationFrame(loop); } } },
  leave() { sound.hush(); if (E && !E.done) { play(false); if (E.finished.size) record(false); } wake(false); },
  hold() { if (!E || E.done) return false; leave(); return true; },
  do: {
    close: leave, toggle() { play(!E.playing); },
    more() { E.extra += 20; },
    next() { const s = E.steps[E.i]; if (s.ex && E.t >= secs() * .3) E.finished.add(E.i); jump(E.i + 1); },
    prev() { if (E.steps[E.i].ex && E.t > 2) return reset(); jump(E.work.filter(k => k < E.i).at(-1) ?? E.work[0]); },
    async tempo() {
      const was = E.playing, s = E.steps[E.i]; play(false);
      await sheet(`${EX[s.ex].name} pace`, tempoSliders(s.ex), tempoHandlers(s.ex, () => {}, (a, b) => { if (s.reps) E.t *= b / a; }));
      shown = -1; if (was) play(true);
    },
    feel(b) {
      const h = E.saved; h.feel = b.dataset.v;
      if (!h.diff || h.diff === 'usual') { if (h.feel === 'easy') setLevel(h.workout, usual(h.workout) + .1); if (h.feel === 'hard') setLevel(h.workout, usual(h.workout) - .1); }
      save(); refresh();
    },
    async gear() { if (await wearing(E.saved)) refresh(); }, finish() { E = null; tab('home'); },
    share() { share({ text: `${E.saved.name}: ${plural(E.saved.n, 'exercise')} in ${fmt(E.saved.secs)} with ${APP} 💪` }); },
  },
};
export const playing = () => !!E && !E.done;
